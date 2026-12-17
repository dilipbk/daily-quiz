import { and, desc, eq, or, sql } from 'drizzle-orm';
import type { PlayMode } from '@repo/contracts';
import type { QuestionPins } from '../content/index.ts';
import type { Executor } from '../db/client.ts';
import { completions, sessions } from './tables.ts';

const dailyRow = {
  id: sessions.id,
  // Never null for a daily: the table's check holds it.
  date: sql<string>`${sessions.localDate}`,
  contentVersion: sql<string>`${sessions.contentVersion}`,
  createdAt: sessions.createdAt,
  expiresAt: sessions.expiresAt,
};

export type DailySessionRow = NonNullable<Awaited<ReturnType<typeof findDailySession>>>;

/** The player's session of the Global Daily of a date, by its unique key, with its completion. */
export async function findDailySession(executor: Executor, playerId: string, date: string) {
  const [row] = await executor
    .select({
      ...dailyRow,
      completion: {
        result: completions.result,
        totalPoints: completions.totalPoints,
        ranked: completions.ranked,
      },
    })
    .from(sessions)
    .leftJoin(completions, eq(completions.sessionId, sessions.id))
    .where(
      and(
        eq(sessions.playerId, playerId),
        eq(sessions.source, 'global_daily'),
        eq(sessions.localDate, date),
      ),
    );
  return row;
}

/** The new session, or nothing when the player already has one for the date. */
export async function insertDailySession(
  executor: Executor,
  row: { playerId: string; date: string; contentVersion: string; expiresAt: Date },
) {
  const [inserted] = await executor
    .insert(sessions)
    .values({
      playerId: row.playerId,
      source: 'global_daily',
      mode: 'standard',
      localDate: row.date,
      contentVersion: row.contentVersion,
      expiresAt: row.expiresAt,
    })
    .onConflictDoNothing({ target: [sessions.playerId, sessions.source, sessions.localDate] })
    .returning(dailyRow);
  return inserted;
}

const quizRow = {
  id: sessions.id,
  mode: sessions.mode,
  attempt: sessions.attempt,
  // Never null for a quiz: the table's check holds them.
  quizId: sql<string>`${sessions.quizId}`,
  quizVersion: sql<number>`${sessions.quizVersion}`,
  questionPins: sql<QuestionPins>`${sessions.questionPins}`,
  createdAt: sessions.createdAt,
  expiresAt: sessions.expiresAt,
};

export type QuizSessionRow = Awaited<ReturnType<typeof findQuizSessions>>[number];

/**
 * The two of the player's sessions of a quiz that decide what a request gets: the play in Standard
 * or Relaxed, a completed one before any other, and the newest replay in Practice.
 */
export function findQuizSessions(executor: Executor, playerId: string, quizId: string) {
  const isReplay = sql`${sessions.mode} = 'practice'`;
  const isCompletedPlay = sql`${sessions.mode} <> 'practice' AND ${completions.sessionId} IS NOT NULL`;
  return executor
    .selectDistinctOn([isReplay], {
      ...quizRow,
      lastAttempt: sql<number>`max(${sessions.attempt}) OVER ()`,
      completion: { result: completions.result },
    })
    .from(sessions)
    .leftJoin(completions, eq(completions.sessionId, sessions.id))
    .where(and(eq(sessions.playerId, playerId), eq(sessions.quizId, quizId)))
    .orderBy(isReplay, desc(isCompletedPlay), desc(sessions.attempt));
}

/** The new session, or nothing when another request took the attempt. */
export async function insertQuizSession(
  executor: Executor,
  row: {
    playerId: string;
    mode: PlayMode;
    attempt: number;
    quizId: string;
    quizVersion: number;
    questionPins: QuestionPins;
    createdAt: Date;
    expiresAt: Date;
  },
) {
  const [inserted] = await executor
    .insert(sessions)
    .values({ ...row, source: 'quiz' })
    .onConflictDoNothing({
      target: [sessions.playerId, sessions.quizId, sessions.attempt],
      where: sql`quiz_id IS NOT NULL`,
    })
    .returning(quizRow);
  return inserted;
}

const settledRow = {
  sessionId: completions.sessionId,
  idempotencyKey: completions.idempotencyKey,
  requestHash: completions.requestHash,
  result: completions.result,
};

export type SettledRow = Awaited<ReturnType<typeof findSettled>>[number];

/** The player's session by its id, with its completion once it has one. */
export async function findSession(executor: Executor, playerId: string, sessionId: string) {
  const [row] = await executor
    .select({
      id: sessions.id,
      source: sessions.source,
      mode: sessions.mode,
      date: sessions.localDate,
      contentVersion: sessions.contentVersion,
      questionPins: sessions.questionPins,
      createdAt: sessions.createdAt,
      completion: settledRow,
    })
    .from(sessions)
    .leftJoin(completions, eq(completions.sessionId, sessions.id))
    .where(and(eq(sessions.playerId, playerId), eq(sessions.id, sessionId)));
  return row;
}

export type SessionRow = NonNullable<Awaited<ReturnType<typeof findSession>>>;

/** The player's completions that a new one would collide with: of this session, or under this key. */
export function findSettled(
  executor: Executor,
  playerId: string,
  sessionId: string,
  idempotencyKey: string,
) {
  return executor
    .select(settledRow)
    .from(completions)
    .where(
      and(
        eq(completions.playerId, playerId),
        or(eq(completions.sessionId, sessionId), eq(completions.idempotencyKey, idempotencyKey)),
      ),
    );
}

/** False when the session is completed, or the key used, already. */
export async function insertCompletion(
  executor: Executor,
  row: typeof completions.$inferInsert,
): Promise<boolean> {
  const rows = await executor
    .insert(completions)
    .values(row)
    .onConflictDoNothing()
    .returning({ sessionId: completions.sessionId });
  return rows.length > 0;
}

/** The ranked completions of a date's Global Daily: how many, and how many have fewer points. */
export async function countRanked(executor: Executor, date: string, totalPoints: number) {
  const [counts] = await executor
    .select({
      all: sql<number>`count(*)::int`,
      lower: sql<number>`(count(*) FILTER (WHERE ${completions.totalPoints} < ${totalPoints}))::int`,
    })
    .from(completions)
    .where(and(eq(completions.dailyDate, date), completions.ranked));
  if (counts === undefined) throw new Error('A count returned no row.');
  return counts;
}
