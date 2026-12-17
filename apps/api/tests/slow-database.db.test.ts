import { randomUUID } from 'node:crypto';
import { completionFixture, globalDailySetFixture } from '@repo/contracts/fixtures';
import { Client, type PoolClient } from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp, createApp } from '../src/app.ts';
import { createDb, inTransaction } from '../src/db/client.ts';
import { createPools, type Pool } from '../src/db/pool.ts';
import { createAuth } from '../src/identity/index.ts';
import { useTestDatabase } from './db/harness.ts';
import { guestOf, problemIn, recordingLogger, recordingReporter, testDeps } from './support.ts';
import type { Guest } from './support.ts';

// A database that is too slow is answered as "try again", not as a crash (§19.2, OFF-03, ADR 0121).
const db = useTestDatabase();

const DATE = globalDailySetFixture.date;
const logger = recordingLogger();
const reporter = recordingReporter();

function api(pool: Pool) {
  const drizzle = createDb(pool);
  const auth = createAuth({ db: drizzle, secret: 'a'.repeat(43), logger: recordingLogger() });
  return createApp({
    commit: 'abc1234',
    logger,
    reporter,
    identity: { db: drizzle, auth, ready: () => true },
  });
}

beforeAll(async () => {
  await db.staffPool.query(`INSERT INTO staff (handle, role) VALUES ('seed', 'reviewer')`);
  await db.pool.query(`INSERT INTO content_items (kind, id) VALUES ('daily', $1)`, [DATE]);
  await db.pool.query(
    `INSERT INTO content_versions (kind, id, version, file, file_hash)
       VALUES ('daily', $1, 1, '{}', 'hash')`,
    [DATE],
  );
  await db.staffPool.query(
    `INSERT INTO content_publications (kind, id, version, published, reviewer)
       VALUES ('daily', $1, 1, $2, 'seed')`,
    [DATE, JSON.stringify(globalDailySetFixture)],
  );
});

beforeEach(() => {
  logger.logged.length = 0;
  reporter.reported.length = 0;
});

async function openSession({ playerId }: Guest): Promise<string> {
  const { rows } = await db.pool.query<{ id: string }>(
    `INSERT INTO sessions (player_id, source, mode, local_date, content_version, expires_at)
       VALUES ($1, 'global_daily', 'standard', $2, $3, now() + interval '2 days') RETURNING id`,
    [playerId, DATE, globalDailySetFixture.contentVersion],
  );
  return rows[0]?.id ?? '';
}

/** Sends the fixture's completion to `app`, under one key however often it is called. */
function completion({ headers }: Guest, sessionId: string) {
  const key = randomUUID();
  return (app: ReturnType<typeof api>) =>
    app.request(`/sessions/${sessionId}/complete`, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json', 'Idempotency-Key': key },
      body: JSON.stringify(completionFixture),
    });
}

/** How many rows a completion has written for a player, in each table it writes. */
async function written({ playerId }: Guest) {
  const { rows } = await db.pool.query(
    `SELECT (SELECT count(*)::int FROM completions WHERE player_id = $1) AS completions,
            (SELECT count(*)::int FROM xp_events WHERE player_id = $1) AS xp,
            (SELECT count(*)::int FROM streak_days WHERE player_id = $1) AS days,
            (SELECT count(*)::int FROM player_progress WHERE player_id = $1) AS progress`,
    [playerId],
  );
  return rows[0] as unknown;
}

async function expectTryAgain(response: Response): Promise<void> {
  expect(response.status).toBe(503);
  expect(response.headers.get('retry-after')).toBe('5');
  expect(await problemIn(response)).toMatchObject({
    code: 'service_unavailable',
    retryAfterSeconds: 5,
  });
  expect(reporter.reported).toEqual([]);
}

describe('a completion the database is too slow for (OFF-03)', () => {
  it("BE-24 done-when: one that waits too long for the player's lock answers 503, writes nothing, and its retry is credited once", async () => {
    const app = api(db.pool);
    const player = await guestOf(app);
    const send = completion(player, await openSession(player));

    const holder = new Client({ connectionString: db.appUrl });
    await holder.connect();
    try {
      // The lock `lockPlayer` takes, held until this connection ends.
      await holder.query(`SELECT pg_advisory_lock(hashtextextended('player:' || $1, 0))`, [
        player.playerId,
      ]);
      await expectTryAgain(await send(app));
    } finally {
      await holder.end();
    }
    expect(await written(player)).toEqual({ completions: 0, xp: 0, days: 0, progress: 0 });

    expect((await send(app)).status).toBe(200);
    expect((await send(app)).status).toBe(200);
    expect(await written(player)).toEqual({ completions: 1, xp: 1, days: 1, progress: 1 });
  });

  it('BE-24 done-when: one that gets no pool connection answers 503, writes nothing, and its retry is credited once', async () => {
    const player = await guestOf(api(db.pool));
    const send = completion(player, await openSession(player));
    const pools = createPools(db.appUrl, logger);
    const app = api(pools.main);

    const taken: PoolClient[] = [];
    try {
      while (taken.length < pools.main.options.max) taken.push(await pools.main.connect());
      await expectTryAgain(await send(app));
      expect(await written(player)).toEqual({ completions: 0, xp: 0, days: 0, progress: 0 });

      for (const client of taken.splice(0)) client.release();
      expect((await send(app)).status).toBe(200);
      expect(await written(player)).toEqual({ completions: 1, xp: 1, days: 1, progress: 1 });
    } finally {
      for (const client of taken) client.release();
      await pools.end();
    }
  });
});

/** An app with one route that runs `statement` in a transaction. */
function running(statement: string, setting = 'SELECT 1') {
  const app = buildApp(testDeps({ logger, reporter }), {}, {});
  app.get('/run', async (c) => {
    await inTransaction(createDb(db.pool), async (tx) => {
      await tx.execute(setting);
      await tx.execute(statement);
    });
    return c.body(null, 204);
  });
  return app;
}

describe('which database errors answer "try again"', () => {
  let holder: Client;
  beforeAll(async () => {
    holder = new Client({ connectionString: db.ownerUrl });
    await holder.connect();
    await holder.query('BEGIN; LOCK TABLE sessions');
  });
  afterAll(() => holder.end());

  it.each([
    ['statement_timeout', 'SELECT pg_sleep(60)', `SET LOCAL statement_timeout = '50ms'`],
    ['lock_timeout', 'SELECT 1 FROM sessions', `SET LOCAL lock_timeout = '50ms'`],
  ])('a %s answers 503, and is logged as a warning that names it', async (timeout, ...run) => {
    const response = await running(...run).request('/run');

    await expectTryAgain(response);
    expect(logger.logged).toEqual([
      {
        level: 'warn',
        msg: 'request',
        fields: expect.objectContaining({ status: 503, timeout }) as unknown,
      },
    ]);
  });

  it.each([
    ['a cancel', '57014', 'SELECT pg_cancel_backend(pg_backend_pid()), pg_sleep(60)'],
    ['a lock refused by NOWAIT', '55P03', 'LOCK TABLE sessions IN ACCESS SHARE MODE NOWAIT'],
    ['a constraint', '23505', 'INSERT INTO content_items SELECT * FROM content_items'],
    ['a syntax error', '42601', 'SELEC 1'],
  ])('%s is still 500, reported and logged as an error', async (_, sqlstate, statement) => {
    const response = await running(statement).request('/run');

    expect(response.status).toBe(500);
    expect((await problemIn(response)).code).toBe('internal_error');
    expect(reporter.reported).toHaveLength(1);
    expect(logger.logged).toEqual([
      {
        level: 'error',
        msg: 'request',
        fields: expect.objectContaining({ status: 500, sqlstate }) as unknown,
      },
    ]);
  });
});
