import { createHash } from 'node:crypto';
import { sessionItemsOf } from '@repo/contracts';
import type {
  Completion,
  CompletionResult,
  CreateSession,
  PlayMode,
  QuestionSet,
  Session,
} from '@repo/contracts';
import {
  dailyExpiresAt,
  isDailyOpen,
  isQualifyingSession,
  localDateOf,
  localDateOrOffset,
  parseLocalDate,
  sessionXp,
} from '@repo/game-rules';
import { evaluateSession, mvpRegistry } from '@repo/quiz-engine';
import { dailyBody, liveDaily, liveQuizSet, pinnedSet, pinsOf } from '../content/index.ts';
import { inTransaction, type Db } from '../db/client.ts';
import { ApiError } from '../http/problem.ts';
import type { Logger } from '../observability/log.ts';
import { lockPlayer } from '../players/index.ts';
import { appendCredit, progressOf } from '../progress/index.ts';
import {
  CLOCK_TOLERANCE_MS,
  creditedInstant,
  isRanked,
  isTimed,
  signalsOf,
} from './plausibility.ts';
import * as queries from './queries.ts';
import { sessionToPlay } from './quiz-attempts.ts';

/**
 * The player's session of a Global Daily or a quiz, made on the first call (ADR 0119, ADR 0124).
 * No transaction and no player lock: each step is one statement, and a unique key decides a race.
 */
export async function createSession(
  db: Db,
  playerId: string,
  input: CreateSession,
  nowMs: number,
): Promise<Session> {
  // shortcut: no Daily 5 yet; BE-18 adds it.
  if (input.source === 'daily_5') throw new ApiError('daily_not_available');
  if (input.source === 'quiz') return createQuizSession(db, playerId, input, nowMs);
  const date = parseLocalDate(input.date);
  // The same answer as for a date with no daily, so a far-off daily can't be probed for.
  if (!isDailyOpen(date, nowMs)) throw new ApiError('daily_not_available');

  const held = await queries.findDailySession(db, playerId, date);
  if (held !== undefined) return sessionOf(db, held, nowMs);
  const contentVersion = await liveDaily(db, date);
  if (contentVersion === undefined) throw new ApiError('daily_not_available');
  const made = await queries.insertDailySession(db, {
    playerId,
    date,
    contentVersion,
    expiresAt: new Date(dailyExpiresAt(date)),
  });
  const row =
    made === undefined
      ? // Another request won. Its row is committed by now, and a new statement sees it.
        await queries.findDailySession(db, playerId, date)
      : { ...made, completion: null };
  if (row === undefined) throw new Error('A session that conflicted could not be read.');
  return sessionOf(db, row, nowMs);
}

const QUIZ_SESSION_LIFE_MS = 30 * 86_400_000;

async function createQuizSession(
  db: Db,
  playerId: string,
  asked: { quizId: string; mode: PlayMode },
  nowMs: number,
): Promise<Session> {
  const { quizId, mode } = asked;
  const found = sessionToPlay(await queries.findQuizSessions(db, playerId, quizId), mode, nowMs);
  if ('refused' in found) throw new ApiError(found.refused);
  if ('held' in found) {
    const { questionPins, completion } = found.held;
    const set = await pinnedSet(db, questionPins);
    return quizSessionOf(found.held, set, completion?.result ?? null, nowMs);
  }
  const live = await liveQuizSet(db, quizId);
  if (live === undefined) throw new ApiError('not_found');
  const made = await queries.insertQuizSession(db, {
    playerId,
    mode,
    attempt: found.attempt,
    quizId,
    quizVersion: live.version,
    questionPins: pinsOf(live.set),
    createdAt: new Date(nowMs),
    expiresAt: new Date(nowMs + QUIZ_SESSION_LIFE_MS),
  });
  // Another request took the attempt. Its row is committed by now, so it decides this one.
  if (made === undefined) return createQuizSession(db, playerId, asked, nowMs);
  return quizSessionOf(made, live.set, null, nowMs);
}

const quizSessionOf = (
  row: Omit<queries.QuizSessionRow, 'lastAttempt' | 'completion'>,
  set: QuestionSet,
  result: CompletionResult | null,
  nowMs: number,
): Session => ({
  id: row.id,
  source: 'quiz',
  mode: row.mode,
  status: result === null ? 'open' : 'completed',
  quizId: row.quizId,
  quizVersion: row.quizVersion,
  set,
  createdAt: row.createdAt.toISOString(),
  expiresAt: row.expiresAt.toISOString(),
  serverTime: new Date(nowMs).toISOString(),
  result,
});

/** The fewest other players a percentile is shown for. */
const MIN_RANKED_OTHERS = 20;

/** The share of the date's other ranked players with fewer points (DLY-06), or null for too few. */
async function percentileOf(
  db: Db,
  date: string,
  totalPoints: number,
  isCounted: boolean,
): Promise<number | null> {
  const { all, lower } = await queries.countRanked(db, date, totalPoints);
  const others = isCounted ? all - 1 : all;
  return others < MIN_RANKED_OTHERS ? null : Math.floor((100 * lower) / others);
}

/** A completed session's percentile is worked out again: the date's players go on finishing. */
async function sessionOf(db: Db, row: queries.DailySessionRow, nowMs: number): Promise<Session> {
  const { completion } = row;
  return {
    id: row.id,
    source: 'global_daily',
    mode: 'standard',
    status: completion === null ? 'open' : 'completed',
    date: row.date,
    contentVersion: row.contentVersion,
    createdAt: row.createdAt.toISOString(),
    expiresAt: row.expiresAt.toISOString(),
    serverTime: new Date(nowMs).toISOString(),
    result: completion && {
      ...completion.result,
      percentile: await percentileOf(db, row.date, completion.totalPoints, completion.ranked),
    },
  };
}

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** A copy that `jsonb` can hold: it refuses a NUL and half a surrogate pair, which can be typed. */
function storable<T>(value: T): T {
  return JSON.parse(JSON.stringify(value), (_key, part: unknown) =>
    typeof part === 'string' ? part.replace(/[\0\p{Cs}]/gu, '\ufffd') : part,
  ) as T;
}

/** The snapshot a session is graded against: a daily's body, or a quiz's pinned questions. */
async function setOf(
  db: Db,
  { date, contentVersion, questionPins }: queries.SessionRow,
): Promise<QuestionSet> {
  if (questionPins !== null) return pinnedSet(db, questionPins);
  const body =
    date === null || contentVersion === null
      ? undefined
      : await dailyBody(db, date, contentVersion);
  if (body === undefined) throw new Error('The body of a session could not be read.');
  return body;
}

export interface CompletionRequest {
  readonly playerId: string;
  readonly sessionId: string;
  readonly idempotencyKey: string;
  readonly completion: Completion;
  readonly nowMs: number;
}

/**
 * Grades a session and credits it once (ADR 0121). Its first completion to commit wins: every
 * other one, under any key and however late, gets that result back.
 */
export async function completeSession(
  db: Db,
  logger: Logger,
  { playerId, sessionId, idempotencyKey, completion, nowMs }: CompletionRequest,
): Promise<CompletionResult> {
  const session = UUID.test(sessionId)
    ? await queries.findSession(db, playerId, sessionId)
    : undefined;
  if (session === undefined) throw new ApiError('not_found');

  const requestHash = createHash('sha256').update(JSON.stringify(completion)).digest('hex');
  /** The stored result, or nothing when the session is open and the key unused. */
  const replayed = (settled: readonly queries.SettledRow[]): CompletionResult | undefined => {
    const own = settled.find((row) => row.sessionId === session.id);
    const reused =
      own === undefined
        ? settled.length > 0
        : own.idempotencyKey === idempotencyKey && own.requestHash !== requestHash;
    if (reused) throw new ApiError('idempotency_key_reused');
    return own?.result;
  };
  const before = session.completion && replayed([session.completion]);
  if (before) return before;

  const { source, mode, date } = session;
  const set = await setOf(db, session);
  const placeOf = ({ questionId }: Completion['answers'][number]) =>
    set.questions.findIndex(({ id }) => id === questionId);
  // Not as sent: the combo pays for right answers in a row, so a client could choose its score.
  const answers = [...completion.answers].sort((a, b) => placeOf(a) - placeOf(b));
  const built = sessionItemsOf(set, {
    answers: answers.map((entry) => ({ ...entry, timed: isTimed(mode) })),
  });
  if (!built.ok) {
    throw new ApiError('invalid_request', {
      detail: `The answers do not fit the session: ${built.reason}.`,
    });
  }
  const { tunables, scoring } = set.rules;
  const evaluation = evaluateSession(mvpRegistry, built.items, tunables, scoring);
  const { correctCount, questionCount, totalPoints } = evaluation.score;

  const { timeZone, utcOffsetMinutes } = completion;
  const { instantMs, inRange } = creditedInstant(completion, session.createdAt.getTime(), nowMs);
  // DLY-02. The tolerance lets a phone a little fast play at its own midnight, and the offset one
  // that knows a zone's new rules before this server does.
  const latestMs = instantMs + CLOCK_TOLERANCE_MS;
  const latestDates = [
    localDateOrOffset(latestMs, timeZone, utcOffsetMinutes),
    localDateOf(latestMs + utcOffsetMinutes * 60_000, 'UTC'),
  ];
  if (date !== null && latestDates.every((latest) => latest < date)) {
    throw new ApiError('invalid_request', { detail: "The daily's date has not begun." });
  }
  const signals = signalsOf({
    mode,
    completion: { ...completion, answers },
    grades: evaluation.grades,
    inRange,
  });
  const credit = {
    sessionId: session.id,
    date: localDateOrOffset(instantMs, timeZone, utcOffsetMinutes),
    xp: sessionXp({ source, mode, correctAnswers: correctCount, totalQuestions: questionCount }),
    qualifies: isQualifyingSession({ source, mode, questionCount }),
  };

  // Only a Global Daily has a date, and a rank (DLY-06).
  const percentile = date === null ? null : await percentileOf(db, date, totalPoints, false);

  return inTransaction(db, async (tx) => {
    if (!(await lockPlayer(tx, playerId))) throw new ApiError('not_found');
    const progress = await progressOf(tx, playerId, { nowMs, timeZone, utcOffsetMinutes }, credit);
    const result: CompletionResult = {
      sessionId: session.id,
      serverTime: new Date(nowMs).toISOString(),
      creditedDate: credit.date,
      evaluation,
      xpEarned: credit.xp,
      percentile,
      progress,
    };
    const won = await queries.insertCompletion(tx, {
      sessionId: session.id,
      playerId,
      idempotencyKey,
      requestHash,
      engineVersion: completion.engineVersion,
      completedAt: new Date(instantMs),
      receivedAt: new Date(nowMs),
      creditedDate: credit.date,
      dailyDate: date,
      totalPoints,
      ranked: isRanked(signals),
      signals,
      answers: storable(answers),
      result,
    });
    if (!won) {
      const winner = replayed(await queries.findSettled(tx, playerId, session.id, idempotencyKey));
      if (winner === undefined) throw new Error('A completion that conflicted could not be read.');
      return winner;
    }
    await appendCredit(tx, playerId, credit, progress);
    if (signals.length > 0) {
      logger.info('completion signals', { sessionId: session.id, signals: signals.join(' ') });
    }
    return result;
  });
}
