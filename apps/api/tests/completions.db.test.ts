import { randomUUID } from 'node:crypto';
import { completionResultSchema, sessionSchema } from '@repo/contracts';
import type { Completion, CompletionResult, Session } from '@repo/contracts';
import {
  completionFixture,
  completionResultFixture,
  globalDailySetFixture,
  untimedSettingCompletionFixture,
} from '@repo/contracts/fixtures';
import { addDays, parseLocalDate } from '@repo/game-rules';
import { runSharedFixtures } from '@repo/quiz-engine/fixtures';
import { Client } from 'pg';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.ts';
import { createDb } from '../src/db/client.ts';
import type { Pool } from '../src/db/pool.ts';
import { createAuth } from '../src/identity/index.ts';
import { silentLogger } from '../src/observability/log.ts';
import { countQueries, inParallel, useTestDatabase, waitingOnLock } from './db/harness.ts';
import { guestOf, problemIn, recordingLogger, streamedRequest, trackedBody } from './support.ts';
import type { Guest } from './support.ts';

// ADR 0121: a session is completed and credited once, however often and however late its
// completion arrives.
const db = useTestDatabase();

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
/** A moment after `completionFixture` ended: the evening of 21 November in Kathmandu. */
const SOON = Date.parse(completionResultFixture.serverTime);
const clock = { ms: SOON };
const logger = recordingLogger();

/** The real app on its own pool, as one machine of the API. */
function api(pool: Pool) {
  const drizzle = createDb(pool);
  const auth = createAuth({ db: drizzle, secret: 'a'.repeat(43), logger: silentLogger });
  return createApp({
    commit: 'abc1234',
    now: () => clock.ms,
    logger,
    identity: { db: drizzle, auth, ready: () => true },
  });
}
let app: ReturnType<typeof api>;

beforeAll(async () => {
  app = api(db.pool);
  await db.staffPool.query(`INSERT INTO staff (handle, role) VALUES ('seed', 'reviewer')`);
  // The fixture's eight questions as the Global Daily of every date the tests play.
  await db.pool.query(`
    INSERT INTO content_items (kind, id)
      SELECT 'daily', day::date::text FROM generate_series('2026-03-01'::date, '2026-12-31', '1 day') day`);
  await db.pool.query(
    `INSERT INTO content_versions (kind, id, version, file, file_hash)
       SELECT kind, id, 1, '{}', id FROM content_items`,
  );
  await db.staffPool.query(
    `INSERT INTO content_publications (kind, id, version, published, reviewer)
       SELECT kind, id, 1, $1::jsonb || jsonb_build_object('date', id), 'seed' FROM content_items`,
    [JSON.stringify(globalDailySetFixture)],
  );
});

beforeEach(() => {
  clock.ms = SOON;
});

const guest = () => guestOf(app);
const key = () => randomUUID();
const iso = (ms: number) => new Date(ms).toISOString();

/** The player's session of a date's daily, made at `createdAt`: its id. */
async function open(
  { playerId }: Guest,
  date = '2026-11-21',
  createdAt = '2026-11-21T12:09:00.000Z',
): Promise<string> {
  const { rows } = await db.pool.query<{ id: string }>(
    `INSERT INTO sessions (player_id, source, mode, local_date, content_version, created_at, expires_at)
       VALUES ($1, 'global_daily', 'standard', $2, $3, $4, $4::timestamptz + interval '2 days') RETURNING id`,
    [playerId, date, globalDailySetFixture.contentVersion, createdAt],
  );
  return rows[0]?.id ?? '';
}

interface Sent {
  readonly body?: unknown;
  readonly key?: string;
  readonly on?: ReturnType<typeof api>;
}

const send = (
  { headers }: Guest,
  sessionId: string,
  { body = completionFixture, key: idempotencyKey = key(), on = app }: Sent = {},
) =>
  Promise.resolve(
    on.request(`/sessions/${sessionId}/complete`, {
      method: 'POST',
      headers: {
        ...headers,
        'Content-Type': 'application/json',
        'Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify(body),
    }),
  );

async function complete(player: Guest, sessionId: string, sent?: Sent): Promise<CompletionResult> {
  const response = await send(player, sessionId, sent);
  expect(response.status).toBe(200);
  return completionResultSchema.parse(await response.json());
}

async function refusal(response: Promise<Response>): Promise<string> {
  return (await problemIn(await response)).code;
}

/** The fixture's completion, ended at this instant by a device whose clock is right. */
const endedAt = (completedAt: string, changes: Partial<Completion> = {}): Completion => ({
  ...completionFixture,
  startedAt: iso(Date.parse(completedAt) - 3 * MINUTE),
  completedAt,
  serverOffsetMs: null,
  ...changes,
});

/** Plays the daily of `date` from start to finish at this instant, and answers the result. */
async function play(
  player: Guest,
  date: string,
  completedAt: string,
  changes: Partial<Completion> = {},
): Promise<CompletionResult> {
  const sessionId = await open(player, date, iso(Date.parse(completedAt) - 4 * MINUTE));
  return complete(player, sessionId, { body: endedAt(completedAt, changes) });
}

/** The fixture's answers with those named replaced. */
const answering = (changes: Record<string, Partial<Completion['answers'][number]>>) =>
  completionFixture.answers.map((entry) => ({ ...entry, ...changes[entry.questionId] }));

/** What the ledgers hold for a player. */
async function ledgers({ playerId }: Guest) {
  const column = async (sql: string) =>
    (await db.pool.query<{ value: unknown }>(sql, [playerId])).rows.map(({ value }) => value);
  return {
    completions: await column(
      'SELECT credited_date::text AS value FROM completions WHERE player_id = $1',
    ),
    xp: await column('SELECT amount AS value FROM xp_events WHERE player_id = $1 ORDER BY id'),
    days: await column(
      'SELECT local_date::text AS value FROM streak_days WHERE player_id = $1 ORDER BY local_date',
    ),
    total: await column('SELECT xp_total AS value FROM player_progress WHERE player_id = $1'),
  };
}
const NOTHING = { completions: [], xp: [], days: [], total: [] };
/** The fixture's six of eight right, credited once: 10 + 2 × 6 XP. */
const ONCE = { completions: ['2026-11-21'], xp: [22], days: ['2026-11-21'], total: [22] };

const signalsOf = async (sessionId: string) =>
  (
    await db.pool.query<{ signals: string[] }>(
      'SELECT signals FROM completions WHERE session_id = $1',
      [sessionId],
    )
  ).rows[0]?.signals;

describe('a completion is credited once (roadmap §7, OFF-03)', () => {
  it('BE-06 done-when: 50 parallel duplicates under one key create one completion, one XP event and one streak day', async () => {
    const player = await guest();
    const sessionId = await open(player);
    const sent = { key: key() };

    const results = await inParallel(50, () => complete(player, sessionId, sent));

    expect(results[0]).toEqual({ ...completionResultFixture, sessionId, percentile: null });
    for (const result of results) expect(result).toEqual(results[0]);
    expect(await ledgers(player)).toEqual(ONCE);
  });

  it('50 parallel completions of one session under 50 keys create one of each, and all 50 answers are the same result', async () => {
    const player = await guest();
    const sessionId = await open(player);

    const results = await inParallel(50, () => complete(player, sessionId));

    for (const result of results) expect(result).toEqual(results[0]);
    expect(await ledgers(player)).toEqual(ONCE);
  });

  it('50 parallel duplicates through two instances on two pools create one of each', async () => {
    const player = await guest();
    const sessionId = await open(player);
    const both = [app, api(db.createPool())];
    const sent = { key: key() };

    const results = await inParallel(50, (i) =>
      complete(player, sessionId, { ...sent, on: both[i % 2] }),
    );

    for (const result of results) expect(result).toEqual(results[0]);
    expect(await ledgers(player)).toEqual(ONCE);
  });

  it('with the player lock bypassed, a completion that loses on the key credits nothing and gets the stored result', async () => {
    const player = await guest();
    const sessionId = await open(player);
    const stored = { ...completionResultFixture, sessionId };
    const winner = new Client({ connectionString: db.appUrl });
    await winner.connect();
    try {
      await winner.query('BEGIN');
      // Takes no player lock, and credits nothing, so any credit found below is the loser's.
      await winner.query(
        `INSERT INTO completions (session_id, player_id, idempotency_key, request_hash, engine_version,
             completed_at, received_at, credited_date, total_points, ranked, signals, answers, result)
           VALUES ($1, $2, 'the-winners-key', 'hash', 1, now(), now(), '2026-11-21', 900, true, '{}', '[]', $3)`,
        [sessionId, player.playerId, JSON.stringify(stored)],
      );
      const losing = complete(player, sessionId);
      await waitingOnLock(db, 'insert into "completions"%');
      await winner.query('COMMIT');

      expect(await losing).toEqual(stored);
      expect(await ledgers(player)).toEqual({ ...NOTHING, completions: ['2026-11-21'] });
    } finally {
      await winner.end();
    }
  });

  it('OFF-03: a retry under the same key and body gets the stored result, serverTime included', async () => {
    const player = await guest();
    const sessionId = await open(player);
    const sent = { key: key() };
    const first = await complete(player, sessionId, sent);
    clock.ms += 3 * HOUR;

    // The keys of the body in another order are the same body.
    const reordered = Object.fromEntries(Object.entries(completionFixture).reverse());
    expect(await complete(player, sessionId, sent)).toEqual(first);
    expect(await complete(player, sessionId, { ...sent, body: reordered })).toEqual(first);
    expect(await ledgers(player)).toEqual(ONCE);
  });

  it('OFF-03: the same key with a different body, or on another session, answers idempotency_key_reused and writes nothing', async () => {
    const player = await guest();
    const sessionId = await open(player);
    const other = await open(player, '2026-11-20');
    const sent = { key: key() };
    await complete(player, sessionId, sent);

    const changed = { ...completionFixture, engineVersion: 2 };
    expect(await refusal(send(player, sessionId, { ...sent, body: changed }))).toBe(
      'idempotency_key_reused',
    );
    expect(await refusal(send(player, other, sent))).toBe('idempotency_key_reused');
    expect(await ledgers(player)).toEqual(ONCE);
  });

  it("OFF-03: a different key on a completed session gets the first completion's result", async () => {
    const player = await guest();
    const sessionId = await open(player);
    const first = await complete(player, sessionId);

    const body = { ...completionFixture, answers: answering({ 'q-symbol-w': { answer: null } }) };
    expect(await complete(player, sessionId, { body })).toEqual(first);
    expect(await ledgers(player)).toEqual(ONCE);
  });

  it('two players may use one key', async () => {
    const [one, other] = [await guest(), await guest()];
    const sent = { key: key() };
    await complete(one, await open(one), sent);
    await complete(other, await open(other), sent);
    expect(await ledgers(other)).toEqual(ONCE);
  });

  it('a completion refused 401 writes nothing, and its replay under the same key and body after a new session is credited once', async () => {
    const player = await guest();
    const sessionId = await open(player);
    const sent = { key: key() };
    const expired = { ...player, headers: { Authorization: 'Bearer expired' } };

    expect(await refusal(send(expired, sessionId, sent))).toBe('unauthenticated');
    expect(await ledgers(player)).toEqual(NOTHING);
    await complete(player, sessionId, sent);
    expect(await ledgers(player)).toEqual(ONCE);
  });

  it('a completion for a player deleted since the session answers not_found and writes nothing', async () => {
    const player = await guest();
    const sessionId = await open(player);
    const owner = new Client({ connectionString: db.ownerUrl });
    await owner.connect();
    try {
      // The deletion holds the player's lock, so the completion has read its session and waits.
      await owner.query('BEGIN');
      await owner.query(
        `SELECT pg_advisory_xact_lock(hashtextextended('player:' || $1::uuid::text, 0))`,
        [player.playerId],
      );
      const waiting = refusal(send(player, sessionId));
      await waitingOnLock(db, '%pg_advisory_xact_lock%');
      await owner.query(
        'DELETE FROM auth_sessions WHERE user_id = (SELECT id FROM auth_users WHERE player_id = $1)',
        [player.playerId],
      );
      for (const table of ['sessions', 'profiles', 'device_credentials', 'auth_users']) {
        await owner.query(`DELETE FROM ${table} WHERE player_id = $1`, [player.playerId]);
      }
      await owner.query('DELETE FROM players WHERE id = $1', [player.playerId]);
      await owner.query('COMMIT');

      expect(await waiting).toBe('not_found');
      expect(await ledgers(player)).toEqual(NOTHING);
    } finally {
      await owner.end();
    }
  });
});

describe('the day a completion credits (STK-03, OFF-04, ADR 0005)', () => {
  it('BE-06 done-when: a completion that arrives two days late is credited to the local date it completed on', async () => {
    const player = await guest();
    const sessionId = await open(player);
    clock.ms = SOON + 48 * HOUR;

    const result = await complete(player, sessionId);

    expect(result.creditedDate).toBe('2026-11-21');
    expect(result.progress).toMatchObject({ asOfDate: '2026-11-23', xp: { total: 22, today: 0 } });
    expect(await ledgers(player)).toEqual(ONCE);
  });

  it("OFF-04: the device's clock is corrected by serverOffsetMs before the date is taken", async () => {
    // 23:30 in Kathmandu by a clock an hour slow: it was 00:30 on the 22nd.
    clock.ms = Date.parse('2026-11-21T18:46:00.000Z');
    const player = await guest();
    const body = endedAt('2026-11-21T17:45:00.000Z', { serverOffsetMs: HOUR });
    expect((await complete(player, await open(player), { body })).creditedDate).toBe('2026-11-22');
  });

  it('a claimed instant before the session existed, or after the arrival, is credited to the arrival date', async () => {
    for (const claimed of ['2026-11-19T12:00:00.000Z', '2027-06-01T12:00:00.000Z']) {
      const player = await guest();
      const sessionId = await open(player);
      const result = await complete(player, sessionId, { body: endedAt(claimed) });
      expect(result.creditedDate, claimed).toBe('2026-11-21');
      expect(await signalsOf(sessionId)).toContain('completed_at_out_of_range');
    }
  });

  it('a clock three minutes fast just before local midnight does not credit tomorrow', async () => {
    // It arrives at 23:58 in Kathmandu and claims 00:01.
    clock.ms = Date.parse('2026-11-21T18:13:00.000Z');
    const player = await guest();
    const body = endedAt('2026-11-21T18:16:00.000Z');
    expect((await complete(player, await open(player), { body })).creditedDate).toBe('2026-11-21');
  });

  it('a daily started before local midnight and finished after it credits the date it finished', async () => {
    // 23:58 to 00:02 in Kathmandu.
    clock.ms = Date.parse('2026-11-21T18:17:30.000Z');
    const player = await guest();
    const result = await play(player, '2026-11-21', '2026-11-21T18:17:00.000Z');
    expect(result.creditedDate).toBe('2026-11-22');
    expect((await ledgers(player)).days).toEqual(['2026-11-22']);
    // It is still ranked among the players of its own date.
    const { rows } = await db.pool.query(
      'SELECT daily_date::text, completed_at FROM completions WHERE player_id = $1',
      [player.playerId],
    );
    expect(rows).toEqual([
      { daily_date: '2026-11-21', completed_at: new Date('2026-11-21T18:17:00.000Z') },
    ]);
  });

  it("BE-06 done-when: a completion from a zone the server doesn't know is credited by its offset", async () => {
    // 12:13Z: thirteen hours east it is already the 22nd.
    const player = await guest();
    const sessionId = await open(player);
    const body = { ...completionFixture, timeZone: 'Mars/Olympus', utcOffsetMinutes: 780 };
    const result = await complete(player, sessionId, { body });
    expect(result).toMatchObject({
      creditedDate: '2026-11-22',
      progress: { streak: { current: 1 } },
    });
    expect(await signalsOf(sessionId)).toEqual(['unknown_zone']);
  });

  it.each([
    { timeZone: '+05:30', known: true },
    { timeZone: 'GMT+05:30', known: false },
  ])(
    'ADR 0005: an Android custom zone, $timeZone, is credited (known to the runtime: $known)',
    async ({ timeZone, known }) => {
      // 12:13Z is the 21st at +05:30, and already the 22nd by the offset sent, thirteen hours east.
      const player = await guest();
      const sessionId = await open(player);
      const body = { ...completionFixture, timeZone, utcOffsetMinutes: 780 };
      const result = await complete(player, sessionId, { body });
      expect(result.creditedDate).toBe(known ? '2026-11-21' : '2026-11-22');
      expect(await signalsOf(sessionId)).toEqual([known ? 'offset_not_of_zone' : 'unknown_zone']);
    },
  );

  it('STK-03: both 01:30s of a November DST change in America/New_York credit one date, and the streak survives the 23-hour day in March', async () => {
    const newYork = (utcOffsetMinutes: number) => ({
      timeZone: 'America/New_York',
      utcOffsetMinutes,
    });
    const autumn = await guest();
    await play(autumn, '2026-10-31', '2026-11-01T05:30:00.000Z', newYork(-240));
    await play(autumn, '2026-11-01', '2026-11-01T06:30:00.000Z', newYork(-300));
    expect((await ledgers(autumn)).days).toEqual(['2026-11-01']);

    const spring = await guest();
    clock.ms = Date.parse('2026-03-10T03:31:00.000Z');
    await play(spring, '2026-03-07', '2026-03-08T04:30:00.000Z', newYork(-300)); // 23:30 on the 7th
    await play(spring, '2026-03-08', '2026-03-09T03:30:00.000Z', newYork(-240)); // 23:30 on the 8th
    const last = await play(spring, '2026-03-09', '2026-03-10T03:30:00.000Z', newYork(-240));
    expect(last.progress.streak).toMatchObject({ current: 3, status: 'lit' });
  });
});

describe('a daily is not completed before its date begins (DLY-02, ADR 0121)', () => {
  /** 05:44 on 22 November in Kathmandu, the date of the daily these tests hold a day ahead. */
  const NEXT_MORNING = '2026-11-21T23:59:00.000Z';
  const NEXT = '2026-11-22';

  it("DLY-02: tomorrow's daily finished today is refused and credits nothing, and completes once its date begins", async () => {
    const player = await guest();
    const sessionId = await open(player, NEXT);

    expect(await refusal(send(player, sessionId))).toBe('invalid_request');
    expect(await ledgers(player)).toEqual(NOTHING);

    clock.ms = Date.parse(NEXT_MORNING) + MINUTE;
    const result = await complete(player, sessionId, { body: endedAt(NEXT_MORNING) });
    expect(result.creditedDate).toBe(NEXT);
  });

  it('OFF-01, OFF-03: a daily held a day ahead, finished offline on its date, is credited two days later', async () => {
    const player = await guest();
    const sessionId = await open(player, NEXT);
    clock.ms = SOON + 72 * HOUR;
    const result = await complete(player, sessionId, { body: endedAt(NEXT_MORNING) });
    expect(result.creditedDate).toBe(NEXT);
  });

  it('OFF-04: a phone clock a day fast does not begin the date, whether or not its offset is known', async () => {
    for (const serverOffsetMs of [-24 * HOUR, null]) {
      const player = await guest();
      const body = endedAt(iso(SOON + 24 * HOUR), { serverOffsetMs });
      expect(await refusal(send(player, await open(player, NEXT), { body }))).toBe(
        'invalid_request',
      );
    }
  });

  it("OFF-04: a phone clock a day slow, or fast, completes the date's own daily", async () => {
    clock.ms = Date.parse(NEXT_MORNING) + MINUTE;
    for (const slowMs of [24 * HOUR, -24 * HOUR]) {
      for (const serverOffsetMs of [slowMs, null]) {
        const player = await guest();
        const body = endedAt(iso(Date.parse(NEXT_MORNING) - slowMs), { serverOffsetMs });
        const result = await complete(player, await open(player, NEXT), { body });
        expect(result.creditedDate).toBe(NEXT);
      }
    }
  });

  it('OFF-04: a clock three minutes fast at local midnight completes the new daily, credited to the date it is', async () => {
    // It arrives at 23:58 in Kathmandu and claims 00:01.
    clock.ms = Date.parse('2026-11-21T18:13:00.000Z');
    const player = await guest();
    const body = endedAt('2026-11-21T18:16:00.000Z');
    const result = await complete(player, await open(player, NEXT), { body });
    expect(result.creditedDate).toBe('2026-11-21');
  });

  it('DLY-02: more than five minutes before local midnight, the new daily is refused', async () => {
    // 23:54 in Kathmandu.
    clock.ms = Date.parse('2026-11-21T18:09:00.000Z');
    const player = await guest();
    const body = endedAt(iso(clock.ms));
    expect(await refusal(send(player, await open(player, NEXT), { body }))).toBe('invalid_request');
  });

  it.each([
    // 12:13Z on the 21st is 01:13 on the 22nd in Auckland.
    { timeZone: 'Pacific/Auckland', utcOffsetMinutes: 780, begun: true },
    { timeZone: 'Mars/Olympus', utcOffsetMinutes: 780, begun: true },
    { timeZone: 'America/Los_Angeles', utcOffsetMinutes: -480, begun: false },
    // A phone that knows of a zone's new rules before the server does.
    { timeZone: 'America/Los_Angeles', utcOffsetMinutes: 780, begun: true },
  ])(
    'ADR 0003: the date begins where the player finishes: in $timeZone at $utcOffsetMinutes, begun is $begun',
    async ({ timeZone, utcOffsetMinutes, begun }) => {
      const player = await guest();
      const sessionId = await open(player, NEXT);
      // Arrives after a flight: the zone is the one the player finished in.
      clock.ms = SOON + 12 * HOUR;
      const body = { ...completionFixture, timeZone, utcOffsetMinutes };
      const response = await send(player, sessionId, { body });
      expect(response.status).toBe(begun ? 200 : 400);
    },
  );

  it('OFF-03: a completed daily answers its stored result to a completion from before its date', async () => {
    clock.ms = Date.parse(NEXT_MORNING) + MINUTE;
    const player = await guest();
    const sessionId = await open(player, NEXT);
    const first = await complete(player, sessionId, { body: endedAt(NEXT_MORNING) });
    expect(await complete(player, sessionId)).toEqual(first);
  });
});

describe('the streak, whatever the order of arrival (STK-01, STK-02)', () => {
  it('STK-01: a second qualifying session on one local date adds XP and no streak day', async () => {
    const player = await guest();
    await play(player, '2026-11-20', '2026-11-21T10:00:00.000Z');
    const second = await play(player, '2026-11-21', '2026-11-21T12:00:00.000Z');
    expect(second.progress).toMatchObject({
      xp: { total: 44, today: 44 },
      streak: { current: 1 },
    });
    expect((await ledgers(player)).days).toEqual(['2026-11-21']);
  });

  it('STK-01: three completions arriving as day 3, day 1, day 2 give a streak of 3', async () => {
    const player = await guest();
    const streaks: number[] = [];
    for (const day of ['21', '19', '20']) {
      const result = await play(player, `2026-11-${day}`, `2026-11-${day}T12:00:00.000Z`);
      streaks.push(result.progress.streak.current);
    }
    expect(streaks).toEqual([1, 1, 3]);
  });

  it('STK-02: the progress in a result equals GET /me/progress at that moment', async () => {
    const player = await guest();
    await play(player, '2026-11-20', '2026-11-20T12:00:00.000Z');
    const { progress } = await play(player, '2026-11-21', '2026-11-21T12:00:00.000Z');
    const response = await app.request(
      '/me/progress?timeZone=Asia/Kathmandu&utcOffsetMinutes=345',
      { headers: player.headers },
    );
    expect(await response.json()).toEqual(progress);
  });

  it('best never falls: days 1 to 7, 9 to 30, 32 and 35 to 37, then day 8 late, leave best at 33', async () => {
    const player = await guest();
    const day = (n: number) => addDays(parseLocalDate('2026-09-30'), n);
    const playDay = async (n: number) =>
      (await play(player, day(n), `${day(n)}T12:00:00.000Z`)).progress.streak;
    const range = (from: number, to: number) =>
      Array.from({ length: to - from + 1 }, (_, i) => from + i);
    clock.ms = Date.parse(`${day(37)}T13:00:00.000Z`);

    let streak;
    for (const n of [...range(1, 7), ...range(9, 30), 32, 35, 36, 37]) streak = await playDay(n);
    expect(streak).toMatchObject({ current: 33, best: 33 });

    // ADR 0004: replayed with day 8, the freezes fall elsewhere and the longest run is 31.
    expect(await playDay(8)).toMatchObject({ current: 3, best: 33 });
  });
});

describe("the server's grade is the authority (SEC-03, XP-01)", () => {
  it('QT-02: the shared engine fixtures pass on the server', () => {
    expect(runSharedFixtures().failures).toEqual([]);
  });

  it('XP-01: a daily with five of eight right earns 20 XP, and a perfect one 36', async () => {
    const five = await guest();
    const oneMoreWrong = answering({ 'q-symbol-w': { answer: null, elapsedMs: 20_000 } });
    expect(
      (
        await complete(five, await open(five), {
          body: { ...completionFixture, answers: oneMoreWrong },
        })
      ).xpEarned,
    ).toBe(20);

    const perfect = await guest();
    const right = untimedSettingCompletionFixture.answers.map((entry) =>
      entry.questionId === 'q-python-len'
        ? { ...entry, answer: { type: 'single_choice', response: { optionId: 'b' } } }
        : entry,
    );
    const result = await complete(perfect, await open(perfect), {
      body: { ...completionFixture, answers: right },
    });
    expect(result.evaluation.score.correctCount).toBe(8);
    expect(result.xpEarned).toBe(36);
  });

  it("SEC-03: the result is the server's grade: a wrong answer the device would call right earns no points or XP", async () => {
    const player = await guest();
    const wrong = answering({
      'q-largest-ocean': { answer: { type: 'single_choice', response: { optionId: 'a' } } },
    });
    const result = await complete(player, await open(player), {
      body: { ...completionFixture, answers: wrong },
    });
    expect(result.evaluation.grades[0]).toEqual({ status: 'incorrect', credit: 0 });
    expect(result.evaluation.score.answers[0]?.total).toBe(0);
    expect(result.xpEarned).toBe(20);
  });

  it('SEC-03: the answers sent in another order, the right ones first, score the same as in the order of the daily', async () => {
    const player = await guest();
    const sessionId = await open(player);
    const { grades } = completionResultFixture.evaluation;
    const isRight = (_: unknown, i: number) => grades[i]?.status === 'correct';
    // Those not right at 0 ms: too fast only if they are held against another answer's grade.
    const inOrder = completionFixture.answers.map((entry, i) =>
      isRight(entry, i) ? entry : { ...entry, elapsedMs: 0 },
    );
    const answers = [
      ...inOrder.filter(isRight),
      ...inOrder.filter((entry, i) => !isRight(entry, i)),
    ];
    expect(answers).not.toEqual(inOrder);

    const result = await complete(player, sessionId, { body: { ...completionFixture, answers } });

    expect(result.evaluation).toEqual(completionResultFixture.evaluation);
    const { rows } = await db.pool.query(
      'SELECT answers, signals FROM completions WHERE session_id = $1',
      [sessionId],
    );
    expect(rows).toEqual([{ answers: inOrder, signals: [] }]);
  });

  it('SEC-03: a body with a score, an unknown question, a missing one or a repeated one answers invalid_request and writes nothing', async () => {
    const player = await guest();
    const sessionId = await open(player);
    const { answers } = completionFixture;
    for (const changes of [
      { score: 9000 },
      { answers: answering({ 'q-symbol-w': { questionId: 'q-unknown' } }) },
      { answers: answers.slice(1) },
      { answers: [...answers, ...answers.slice(0, 1)] },
    ]) {
      const body = { ...completionFixture, ...changes };
      expect(await refusal(send(player, sessionId, { body }))).toBe('invalid_request');
    }
    expect(await ledgers(player)).toEqual(NOTHING);
  });

  it("SEC-03, CS-22: another player's session answers not_found and writes nothing", async () => {
    const [owner, other] = [await guest(), await guest()];
    const sessionId = await open(owner);
    expect(await refusal(send(other, sessionId))).toBe('not_found');
    await complete(owner, sessionId);
    // Completed, it is still nobody else's.
    expect(await refusal(send(other, sessionId))).toBe('not_found');
    expect(await ledgers(other)).toEqual(NOTHING);
  });

  it('a session id that is not a UUID answers not_found', async () => {
    expect(await refusal(send(await guest(), 'session-0001'))).toBe('not_found');
  });

  it('a typed answer Postgres cannot store as it is, is graded and credited', async () => {
    const player = await guest();
    const text = 'nul \0 and half a pair \ud83d';
    const answers = answering({
      'q-solitude-author': { answer: { type: 'type_answer', response: { text } } },
    });
    await complete(player, await open(player), { body: { ...completionFixture, answers } });
    expect(await ledgers(player)).toEqual(ONCE);
  });

  it('SEC-05: no signal refuses: a completion with every signal it can have at once is credited, and logged without the player', async () => {
    const player = await guest();
    const sessionId = await open(player);
    logger.logged.length = 0;
    const body: Completion = {
      ...completionFixture,
      startedAt: '2027-06-02T12:00:00.000Z',
      completedAt: '2027-06-01T12:00:00.000Z',
      timeZone: 'Mars/Olympus',
      answers: answering({ 'q-largest-ocean': { timed: false, elapsedMs: 10 } }),
    };

    const result = await complete(player, sessionId, { body });

    expect(result).toMatchObject({ creditedDate: '2026-11-21', xpEarned: 22 });
    const fired = [
      'timed_mismatch',
      'too_fast',
      'clock_reversed',
      'completed_at_out_of_range',
      'unknown_zone',
    ];
    expect(await signalsOf(sessionId)).toEqual(fired);
    expect(logger.logged.filter(({ msg }) => msg === 'completion signals')).toEqual([
      { level: 'info', msg: 'completion signals', fields: { sessionId, signals: fired.join(' ') } },
    ]);
    // Graded as the mode says: the mistagged answer still gets its speed bonus.
    expect(result.evaluation.score.answers[0]?.speedBonus).toBeGreaterThan(0);
  });

  it('SEC-05, ADR 0024: completedAt before startedAt is recorded and credited', async () => {
    const player = await guest();
    const sessionId = await open(player);
    const body = { ...completionFixture, startedAt: '2026-11-21T12:20:00.000Z' };
    await complete(player, sessionId, { body });
    expect(await signalsOf(sessionId)).toEqual(['clock_reversed']);
    expect(await ledgers(player)).toEqual(ONCE);
  });
});

describe('the percentile of a Global Daily (DLY-06)', () => {
  /** The fixture's answers score 900 points. */
  const CROWD = [...Array<number>(13).fill(500), 900, 900, ...Array<number>(5).fill(1_000)];

  /** Other players' ranked completions of a date, with these points. */
  async function crowd(date: string, points: readonly number[]): Promise<void> {
    await db.pool.query(
      `WITH others AS (
         INSERT INTO players (id) SELECT uuidv7() FROM unnest($2::int[]) RETURNING id),
       numbered AS (SELECT id, row_number() OVER () AS n FROM others),
       made AS (
         INSERT INTO sessions (player_id, source, mode, local_date, content_version, expires_at)
           SELECT id, 'global_daily', 'standard', $1, 'token', now() FROM others
           RETURNING id, player_id)
       INSERT INTO completions (session_id, player_id, idempotency_key, request_hash, engine_version,
           completed_at, received_at, credited_date, daily_date, total_points, ranked, signals, answers, result)
         SELECT made.id, player_id, 'key', 'hash', 1, now(), now(), $1, $1, ($2::int[])[n], true, '{}', '[]', '{}'
           FROM made JOIN numbered ON numbered.id = made.player_id`,
      [date, points],
    );
  }

  /** The player's session of the daily, as Today fetches it. */
  async function today({ headers }: Guest, date: string): Promise<Session> {
    const response = await app.request('/sessions', {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ source: 'global_daily', date }),
    });
    expect(response.status).toBe(200);
    return sessionSchema.parse(await response.json());
  }

  /** Plays the date's daily at its own noon. */
  async function playNoon(player: Guest, date: string, changes?: Partial<Completion>) {
    clock.ms = Date.parse(`${date}T12:01:00.000Z`);
    return play(player, date, `${date}T12:00:00.000Z`, changes);
  }

  it('DLY-06: the percentile is null until 20 others have finished, then floor(100 × lower / others)', async () => {
    const date = '2026-06-01';
    await crowd(date, CROWD.slice(0, -1));
    expect((await playNoon(await guest(), date)).percentile).toBeNull();
    // The player above is the twentieth: 13 of 20 are lower, and three equal.
    expect((await playNoon(await guest(), date)).percentile).toBe(65);
    // 13 of 21 is 61.9.
    expect((await playNoon(await guest(), date)).percentile).toBe(61);
  });

  it("DLY-06: a too_fast completion gets its own percentile and is left out of everyone else's", async () => {
    const date = '2026-06-02';
    await crowd(date, CROWD);
    const fast = await guest();
    const answers = answering({ 'q-largest-ocean': { elapsedMs: 10 } });
    expect((await playNoon(fast, date, { answers })).percentile).toBe(75);
    expect((await today(fast, date)).result?.percentile).toBe(75);
    // 13 of 20, and not 13 of 21.
    expect((await playNoon(await guest(), date)).percentile).toBe(65);
  });

  it('DLY-06: a completed session read again, as on a second device, has the same result with the percentile as it is now', async () => {
    const date = '2026-06-03';
    const player = await guest();
    const result = await playNoon(player, date);
    expect(result.percentile).toBeNull();

    expect(await today(player, date)).toMatchObject({ status: 'completed', result });
    await crowd(date, CROWD);
    expect((await today(player, date)).result).toEqual({ ...result, percentile: 65 });
  });
});

describe('the size of a completion (ADR 0021)', () => {
  /** Better Auth's two reads of the session: what any request of a signed-in player costs. */
  const WHO_IS_CALLING = 2;

  async function sendStream(player: Guest, bytes: number, headers: Record<string, string> = {}) {
    const path = `/sessions/${await open(player)}/complete`;
    const { stream, state } = trackedBody(bytes);
    const request = streamedRequest(path, stream, {
      ...player.headers,
      'Idempotency-Key': key(),
      ...headers,
    });
    const { result, queries } = await countQueries(db, () => Promise.resolve(app.request(request)));
    expect(result.status).toBe(413);
    expect((await problemIn(result)).code).toBe('payload_too_large');
    expect(queries.count).toBe(WHO_IS_CALLING);
    return state;
  }

  it('BE-06 done-when: a completion over the cap answers 413 with no byte read and no query', async () => {
    const state = await sendStream(await guest(), 70_000, { 'Content-Length': '65537' });
    expect(state.pulledBytes).toBe(0);
  });

  it('a chunked completion with no length is cut off at the cap', async () => {
    const state = await sendStream(await guest(), 1024 * 1024);
    expect(state).toEqual({ pulledBytes: 65_536 + 1024, cancelled: true });
  });

  it('the largest valid completion, 50 typed answers of 256 three-byte characters, fits the cap', async () => {
    const player = await guest();
    const body: Completion = {
      ...completionFixture,
      answers: Array.from({ length: 50 }, (_, i) => ({
        questionId: `q-${String(i)}`.padEnd(64, '-'),
        answer: { type: 'type_answer', response: { text: '\u6f22'.repeat(256) } },
        elapsedMs: 604_800_000,
        timed: false,
        pausedMs: 604_800_000,
      })),
    };
    // Read and parsed whole: what is refused is that this daily has no such question.
    const problem = await problemIn(await send(player, await open(player), { body }));
    expect(problem.detail).toBe('The answers do not fit the session: unknown_question.');
  });
});
