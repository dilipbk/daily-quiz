import { randomUUID } from 'node:crypto';
import { completionResultSchema, quizSchema, sessionSchema } from '@repo/contracts';
import type { Completion, CompletionResult, PlayMode, Session } from '@repo/contracts';
import { Client } from 'pg';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.ts';
import { liveQuizSet } from '../src/content/index.ts';
import { createDb } from '../src/db/client.ts';
import type { Pool } from '../src/db/pool.ts';
import { createAuth } from '../src/identity/index.ts';
import { silentLogger } from '../src/observability/log.ts';
import { inParallel, useTestDatabase, waitingOnLock } from './db/harness.ts';
import { publisher } from './publisher.ts';
import { guestOf, NOW, problemIn } from './support.ts';
import type { Guest } from './support.ts';

// BE-13b, ADR 0124: a quiz is played once in Standard or Relaxed, then replayed in Practice.
const db = useTestDatabase();
const { addStaff, question, quiz, retire } = publisher(db);

const DAY = 86_400_000;
const clock = { ms: NOW };

/** The real app on its own pool, as one machine of the API. */
function api(pool: Pool) {
  const drizzle = createDb(pool);
  const auth = createAuth({ db: drizzle, secret: 'a'.repeat(43), logger: silentLogger });
  return createApp({
    commit: 'abc1234',
    now: () => clock.ms,
    identity: { db: drizzle, auth, ready: () => true },
  });
}
let app: ReturnType<typeof api>;

const EIGHT = Array.from({ length: 8 }, (_, i) => `q-${String(i + 1)}`);

beforeAll(async () => {
  app = api(db.pool);
  await addStaff();
  for (const id of EIGHT) await question(id, { difficulty: 'easy' });
  await quiz('eight', { topic: 'physics', questions: EIGHT });
  await quiz('four', { topic: 'physics', questions: EIGHT.slice(0, 4) });
});

beforeEach(() => {
  clock.ms = NOW;
});

const guest = () => guestOf(app);
type QuizSession = Extract<Session, { source: 'quiz' }>;

const ask = ({ headers }: Guest, mode: PlayMode, quizId = 'eight', on = app) =>
  Promise.resolve(
    on.request('/sessions', {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ source: 'quiz', quizId, mode }),
    }),
  );

async function start(
  player: Guest,
  mode: PlayMode,
  quizId?: string,
  on?: ReturnType<typeof api>,
): Promise<QuizSession> {
  const response = await ask(player, mode, quizId, on);
  expect(response.status).toBe(200);
  const session = sessionSchema.parse(await response.json());
  if (session.source !== 'quiz') throw new Error('Expected a quiz session.');
  return session;
}

/** Every question answered right, ten seconds after it opened, ending now. */
const perfect = (session: QuizSession, timed = session.mode !== 'relaxed'): Completion => ({
  engineVersion: 1,
  startedAt: new Date(clock.ms).toISOString(),
  completedAt: new Date(clock.ms).toISOString(),
  serverOffsetMs: 0,
  timeZone: 'Etc/UTC',
  utcOffsetMinutes: 0,
  answers: session.set.questions.map(({ id }) => ({
    questionId: id,
    answer: { type: 'true_false', response: { value: true } },
    elapsedMs: 10_000,
    timed,
    pausedMs: 0,
  })),
});

async function complete(
  { headers }: Guest,
  session: QuizSession,
  body = perfect(session),
): Promise<CompletionResult> {
  const response = await app.request(`/sessions/${session.id}/complete`, {
    method: 'POST',
    headers: {
      ...headers,
      'Content-Type': 'application/json',
      'Idempotency-Key': randomUUID(),
    },
    body: JSON.stringify(body),
  });
  expect(response.status).toBe(200);
  return completionResultSchema.parse(await response.json());
}

/** A player who has completed the quiz once. */
async function finisher(quizId?: string): Promise<Guest> {
  const player = await guest();
  await complete(player, await start(player, 'standard', quizId));
  return player;
}

const refusal = async (response: Promise<Response>) => (await problemIn(await response)).code;

const sessionCount = async ({ playerId }: Guest): Promise<number> =>
  (
    await db.pool.query<{ n: number }>(
      'SELECT count(*)::int AS n FROM sessions WHERE player_id = $1',
      [playerId],
    )
  ).rows[0]?.n ?? 0;

describe('PLAY-02: starting a quiz', () => {
  it('BE-13b done-when: a quiz starts in Standard and in Relaxed, and in Practice once it is completed', async () => {
    for (const mode of ['standard', 'relaxed'] as const) {
      const player = await guest();
      const first = await start(player, mode);
      expect(first).toMatchObject({
        mode,
        status: 'open',
        quizId: 'eight',
        quizVersion: 1,
        createdAt: new Date(NOW).toISOString(),
        expiresAt: new Date(NOW + 30 * DAY).toISOString(),
        result: null,
      });
      expect(first.set.questions.map(({ id }) => id)).toEqual(EIGHT);

      await complete(player, first);
      const replay = await start(player, 'practice');
      expect(replay).toMatchObject({ mode: 'practice', status: 'open', result: null });
      expect(replay.id).not.toBe(first.id);
      expect(replay.set).toEqual(first.set);
    }
  });

  it('Practice of a quiz that is not completed answers quiz_not_completed and makes nothing', async () => {
    const player = await guest();
    expect(await refusal(ask(player, 'practice'))).toBe('quiz_not_completed');
    await start(player, 'standard');
    expect(await refusal(ask(player, 'practice'))).toBe('quiz_not_completed');
    expect(await sessionCount(player)).toBe(1);
  });

  it('asking again returns the open session, its set unchanged, in the mode it began in', async () => {
    const player = await guest();
    const first = await start(player, 'standard');
    expect(await start(player, 'standard')).toEqual(first);
    expect(await start(player, 'relaxed')).toEqual(first);
    expect(await sessionCount(player)).toBe(1);
  });

  it('ADR 0116: Standard or Relaxed on a completed quiz answers the completed session with its result', async () => {
    const player = await guest();
    const first = await start(player, 'relaxed');
    const result = await complete(player, first);
    for (const mode of ['standard', 'relaxed'] as const) {
      expect(await start(player, mode)).toEqual({ ...first, status: 'completed', result });
    }
    expect(await sessionCount(player)).toBe(1);
  });

  it('a replay is returned while it is open, and a new one starts once it is completed', async () => {
    const player = await finisher();
    const replay = await start(player, 'practice');
    expect(await start(player, 'practice')).toEqual(replay);
    await complete(player, replay);
    expect((await start(player, 'practice')).id).not.toBe(replay.id);
  });

  it('an expired first play is replaced, and its late completion still completes the quiz', async () => {
    const player = await guest();
    const left = await start(player, 'standard');
    clock.ms = NOW + 30 * DAY - 1;
    expect((await start(player, 'relaxed')).id).toBe(left.id);
    clock.ms = NOW + 30 * DAY;
    const next = await start(player, 'relaxed');
    expect(next).toMatchObject({ mode: 'relaxed', status: 'open' });
    expect(next.id).not.toBe(left.id);
    expect((await start(player, 'standard')).id).toBe(next.id);

    expect((await complete(player, left)).xpEarned).toBe(36);
    expect(await start(player, 'relaxed')).toMatchObject({ id: left.id, status: 'completed' });
    expect((await start(player, 'practice')).mode).toBe('practice');
  });

  it("another player's sessions are never returned and unlock nothing", async () => {
    const owner = await finisher();
    const held = await start(owner, 'practice');
    const other = await guest();
    expect(await refusal(ask(other, 'practice'))).toBe('quiz_not_completed');
    expect((await start(other, 'standard')).id).not.toBe(held.id);
  });

  it('an unknown quiz answers not_found, and nobody gets a session without signing in', async () => {
    expect(await refusal(ask(await guest(), 'standard', 'no-such-quiz'))).toBe('not_found');
    expect(await refusal(ask({ playerId: '', headers: { Authorization: '' } }, 'standard'))).toBe(
      'unauthenticated',
    );
  });
});

describe('spec §10.3: the time a quiz is said to take', () => {
  it("is the sum of its session's limits, and math in an explanation adds none", async () => {
    const math = { type: 'math', latex: '1 + 1 = 2' };
    await question('q-math', { prompt: [math] });
    await question('q-explained', { explanation: [math] });
    await quiz('mathematical', { topic: 'physics', questions: ['q-math', 'q-explained'] });

    const { set } = await start(await guest(), 'standard', 'mathematical');
    expect(set.questions.map((entry) => entry.standardLimitMs)).toEqual([30_000, 20_000]);
    const card = quizSchema.parse(await (await app.request('/quizzes/mathematical')).json());
    expect(card.estimatedSeconds).toBe(50);
  });
});

describe('get-or-create returns one session (roadmap §7)', () => {
  it.each(['standard', 'practice'] as const)(
    '50 parallel creates in %s through two instances return one session',
    async (mode) => {
      const player = mode === 'practice' ? await finisher() : await guest();
      const before = await sessionCount(player);
      const both = [app, api(db.createPool())];

      const answers = await inParallel(50, (i) => start(player, mode, 'eight', both[i % 2]));

      expect(new Set(answers.map(({ id }) => id)).size).toBe(1);
      expect(await sessionCount(player)).toBe(before + 1);
    },
  );

  it("a create that loses the race waits for the winner to commit, then answers with the winner's session", async () => {
    const player = await guest();
    await start(await guest(), 'standard');
    const winner = new Client({ connectionString: db.appUrl });
    await winner.connect();
    try {
      await winner.query('BEGIN');
      const inserted = await winner.query<{ id: string }>(
        `INSERT INTO sessions (player_id, source, mode, quiz_id, quiz_version, question_pins, expires_at)
           SELECT $1, 'quiz', 'relaxed', 'eight', 1, question_pins, expires_at FROM sessions
            WHERE quiz_id = 'eight' LIMIT 1 RETURNING id`,
        [player.playerId],
      );
      const losing = start(player, 'standard');
      await waitingOnLock(db, 'insert into "sessions"%');
      await winner.query('COMMIT');

      expect(await losing).toMatchObject({ id: inserted.rows[0]?.id, mode: 'relaxed' });
    } finally {
      await winner.end();
    }
  });
});

describe('spec §11.2: a question corrected or retired after the start', () => {
  it('a session keeps the versions it was made with; a new one gets the correction, then nothing', async () => {
    await question('q-wrong', { difficulty: 'easy' });
    await quiz('corrected', { topic: 'physics', questions: ['q-wrong', 'q-1'] });
    const early = await guest();
    const held = await start(early, 'standard', 'corrected');
    const replaying = await finisher('corrected');

    await question(
      'q-wrong',
      { difficulty: 'hard', question: { type: 'true_false', payload: {}, key: { value: false } } },
      2,
    );
    expect(await start(early, 'standard', 'corrected')).toEqual(held);
    const late = await start(await guest(), 'standard', 'corrected');
    expect(late.set.questions[0]).toMatchObject({
      id: 'q-wrong',
      version: 2,
      question: { key: { value: false } },
      difficultyMultiplier: 1.5,
    });

    await retire('question', 'q-wrong');
    expect(await refusal(ask(await guest(), 'standard', 'corrected'))).toBe('not_found');
    expect(await refusal(ask(replaying, 'practice', 'corrected'))).toBe('not_found');
    expect(await start(early, 'standard', 'corrected')).toEqual(held);
    // Graded against version 1, whose key said true.
    expect((await complete(early, held)).evaluation.score.correctCount).toBe(2);
  });

  it('a question retired between the two reads of a start leaves no quiz to play', async () => {
    await question('q-raced');
    await quiz('raced', { topic: 'physics', questions: ['q-raced', 'q-1'] });
    const pool = db.createPool();
    const query = pool.query.bind(pool) as (...args: unknown[]) => Promise<unknown>;
    let reads = 0;
    pool.query = (async (...args: unknown[]) => {
      reads += 1;
      if (reads === 2) await retire('question', 'q-raced');
      return query(...args);
    }) as typeof pool.query;

    expect(await liveQuizSet(createDb(pool), 'raced')).toBeUndefined();
    expect(reads).toBe(2);
  });

  it('a retired quiz keeps its sessions and starts no more', async () => {
    await quiz('retired', { topic: 'physics', questions: ['q-1', 'q-2'] });
    const player = await guest();
    const held = await start(player, 'standard', 'retired');

    await retire('quiz', 'retired');
    expect(await refusal(ask(await guest(), 'standard', 'retired'))).toBe('not_found');
    expect(await start(player, 'standard', 'retired')).toEqual(held);
    expect((await complete(player, held)).evaluation.score.correctCount).toBe(2);
  });
});

describe('completing a quiz (PLAY-02, XP-01, STK-01)', () => {
  /** Plays the quiz to the end with every answer right. */
  const finish = async (player: Guest, mode: PlayMode, quizId = 'eight', timed?: boolean) => {
    const session = await start(player, mode, quizId);
    return complete(player, session, perfect(session, timed));
  };

  // Eight easy questions: 8 x 80 for the answers, 250 for the combo, and 8 x 20 for the speed of
  // an answer at half the 20 s limit (spec §10.5). XP: 10 + 2 x 8 + 10 for a perfect play.
  it('Standard earns a speed bonus and Relaxed none, for the same XP and streak day (D13)', async () => {
    const standard = await finish(await guest(), 'standard');
    expect(standard).toMatchObject({
      evaluation: { score: { totalPoints: 1050, correctCount: 8 } },
      xpEarned: 36,
      percentile: null,
      progress: { streak: { current: 1 } },
    });
    expect(await finish(await guest(), 'relaxed')).toMatchObject({
      evaluation: { score: { totalPoints: 890, correctCount: 8 } },
      xpEarned: 36,
      percentile: null,
      progress: { streak: { current: 1 } },
    });
  });

  it('a Relaxed play sent as timed still earns no speed bonus', async () => {
    const result = await finish(await guest(), 'relaxed', 'eight', true);
    expect(result.evaluation.score.totalPoints).toBe(890);
  });

  it('BE-13b done-when: a Practice replay earns half the XP and no streak day', async () => {
    const player = await finisher();
    // The next day, so a streak day from the replay would make the streak 2.
    clock.ms = NOW + DAY;
    expect(await finish(player, 'practice')).toMatchObject({
      xpEarned: 18,
      percentile: null,
      progress: { streak: { current: 1 } },
    });
  });

  it('ADR 0116: a replay is timed like Standard, whatever the device says', async () => {
    const result = await finish(await finisher(), 'practice', 'eight', false);
    expect(result.evaluation.score.totalPoints).toBe(1050);
  });

  it('STK-01: a quiz of four questions earns XP and no streak day', async () => {
    expect(await finish(await guest(), 'standard', 'four')).toMatchObject({
      xpEarned: 28,
      progress: { streak: { current: 0 } },
    });
  });

  it('a completion sent twice is credited once, and a retry gets the same result', async () => {
    const player = await guest();
    const session = await start(player, 'standard');
    const results = await inParallel(10, () => complete(player, session));
    expect(new Set(results.map((result) => JSON.stringify(result))).size).toBe(1);
    const { rows } = await db.pool.query<{ xp: number }>(
      'SELECT xp_total AS xp FROM player_progress WHERE player_id = $1',
      [player.playerId],
    );
    expect(rows).toEqual([{ xp: 36 }]);
  });
});
