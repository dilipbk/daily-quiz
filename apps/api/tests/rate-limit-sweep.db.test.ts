import { randomBytes } from 'node:crypto';
import type { PgBoss } from 'pg-boss';
import Pg from 'pg';
import type { Pool } from 'pg';
import { afterEach, describe, expect, it } from 'vitest';
import { createBoss } from '../src/jobs/boss.ts';
import {
  RATE_LIMIT_SWEEP_CRON,
  RATE_LIMIT_SWEEP_QUEUE,
  startRateLimitSweep,
} from '../src/jobs/rate-limit-sweep.ts';
import { silentLogger } from '../src/observability/log.ts';
import type { Logger } from '../src/observability/log.ts';
import { createPostgresStore } from '../src/rate-limit/postgres-store.ts';
import { SWEEP_GRACE_MS } from '../src/rate-limit/postgres-store.ts';
import { useTestDatabase } from './db/harness.ts';
import { NOW, recordingLogger } from './support.ts';

// BE-23: the limiter's ended windows are deleted on a schedule, so a key hash outlives its window
// by one sweep interval at most, with or without traffic (ADR 0092 decision 6, PRIV-08). A
// cron tick is simulated by sending a job: the cron itself is checked by its stored schedule.
const db = useTestDatabase();

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const HASH_KEY = Buffer.alloc(32, 0x22);
const bosses: PgBoss[] = [];
const pools: Pool[] = [];

afterEach(async () => {
  errors.length = 0;
  await Promise.all(bosses.splice(0).map((boss) => boss.stop({ graceful: false })));
  await Promise.all(pools.splice(0).map((pool) => pool.end()));
  await db.pool.query('DELETE FROM rate_limit_windows');
});

const errors: unknown[] = [];

/** A boss on the test database, started but not yet working the sweep's queue. */
async function bossOn(pool: Pool = db.pool): Promise<PgBoss> {
  const boss = createBoss(pool);
  bosses.push(boss);
  boss.on('error', (error: unknown) => errors.push(error));
  await boss.start();
  return boss;
}

/** A boss with the sweep wired to `nowMs`, as the API wires it. */
async function startBoss(
  nowMs: () => number,
  options: { pool?: Pool; sweep?: (nowMs: number) => Promise<number>; logger?: Logger } = {},
): Promise<PgBoss> {
  const pool = options.pool ?? db.pool;
  const store = createPostgresStore({ pool, hashKey: HASH_KEY, logger: silentLogger });
  const boss = await bossOn(pool);
  await startRateLimitSweep(boss, {
    sweep: options.sweep ?? ((nowMs) => store.sweep(nowMs)),
    logger: options.logger ?? silentLogger,
    now: nowMs,
    pollSeconds: 0.5,
  });
  return boss;
}

/** A row for a window of `windowMs` that starts at `startMs`, with a hash of its own. */
async function insertWindow(startMs: number, windowMs = MINUTE): Promise<void> {
  await db.pool.query(
    'INSERT INTO rate_limit_windows (key_hash, window_start, window_end, hits) VALUES ($1, $2, $3, 1)',
    [randomBytes(32), new Date(startMs), new Date(startMs + windowMs)],
  );
}

async function windowEnds(): Promise<number[]> {
  const result = await db.pool.query<{ ms: string }>(
    'SELECT (extract(epoch FROM window_end) * 1000)::bigint AS ms FROM rate_limit_windows ORDER BY 1',
  );
  return result.rows.map(({ ms }) => Number(ms));
}

/** Waits until `check` holds; a job runs a moment after it is sent. */
async function until(check: () => Promise<boolean>, what: string): Promise<void> {
  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    if (await check()) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error(`Gave up waiting until ${what}.`);
}

describe('the rate limit sweep job', () => {
  it('one run deletes the windows that ended and keeps the live ones, and the limiter still counts 1, 2, 3', async () => {
    const now = NOW + 10 * 24 * HOUR;
    const store = createPostgresStore({ pool: db.pool, hashKey: HASH_KEY, logger: silentLogger });
    // A live window with one hit in it, then windows that ended an hour ago, and that ended
    // only just before the grace is over.
    expect((await store.hit('live-caller', HOUR, now, 'overflow:test')).count).toBe(1);
    await insertWindow(now - 2 * HOUR, HOUR);
    await insertWindow(now - 3 * HOUR, HOUR);
    await insertWindow(now - SWEEP_GRACE_MS - MINUTE - 1, MINUTE);
    const live = await windowEnds();
    expect(live).toHaveLength(4);
    const boss = await startBoss(() => now);

    await boss.send(RATE_LIMIT_SWEEP_QUEUE);
    await until(async () => (await windowEnds()).length === 1, 'the sweep has run');

    expect(await windowEnds()).toEqual([Math.floor(now / HOUR) * HOUR + HOUR]);
    expect((await store.hit('live-caller', HOUR, now, 'overflow:test')).count).toBe(2);
    expect((await store.hit('live-caller', HOUR, now, 'overflow:test')).count).toBe(3);
  });

  it('the schedule is stored: every minute, in UTC', async () => {
    const boss = await startBoss(() => NOW);

    expect(await boss.getSchedules(RATE_LIMIT_SWEEP_QUEUE)).toMatchObject([
      { name: RATE_LIMIT_SWEEP_QUEUE, cron: RATE_LIMIT_SWEEP_CRON, timezone: 'UTC' },
    ]);
  });

  it('an empty table: a run deletes nothing and fails nothing', async () => {
    const boss = await startBoss(() => NOW);
    const sent = await boss.send(RATE_LIMIT_SWEEP_QUEUE);

    await until(
      async () =>
        (await boss.findJobs(RATE_LIMIT_SWEEP_QUEUE, { id: sent ?? '' }))[0]?.state === 'completed',
      'the run has completed',
    );

    expect(await windowEnds()).toEqual([]);
    expect(errors).toEqual([]);
  });

  it('the grace boundary: a window that ended exactly a grace ago stays, one a millisecond earlier goes', async () => {
    const now = NOW + 10 * 24 * HOUR;
    // Starts are whole milliseconds, so the ends are `now - grace` and `now - grace - 1`.
    await insertWindow(now - SWEEP_GRACE_MS - MINUTE, MINUTE);
    await insertWindow(now - SWEEP_GRACE_MS - MINUTE - 1, MINUTE);
    const boss = await startBoss(() => now);

    await boss.send(RATE_LIMIT_SWEEP_QUEUE);
    await until(async () => (await windowEnds()).length === 1, 'the sweep has run');

    expect(await windowEnds()).toEqual([now - SWEEP_GRACE_MS]);
  });

  it("a session in another time zone sweeps the same rows: windows are instants, not a day's wall clock", async () => {
    // 2026-03-29 01:00 UTC: Europe/Oslo's clocks jump forward an hour, and Auckland is a day ahead.
    const dstJump = Date.UTC(2026, 2, 29, 1, 0, 0);
    const now = dstJump + 3 * HOUR;
    await insertWindow(dstJump - HOUR, HOUR); // ended at the jump: long gone
    await insertWindow(dstJump, HOUR); // ended an hour after the jump: gone
    await insertWindow(now - 2 * MINUTE, 4 * MINUTE); // still open at `now`
    for (const zone of ['Pacific/Auckland', 'Europe/Oslo']) {
      const pool = new Pg.Pool({ connectionString: db.appUrl, options: `-c TimeZone=${zone}` });
      pools.push(pool);
      expect((await pool.query('SHOW TIME ZONE')).rows).toEqual([{ TimeZone: zone }]);
      const boss = await startBoss(() => now, { pool });

      await boss.send(RATE_LIMIT_SWEEP_QUEUE);
      await until(async () => (await windowEnds()).length === 1, `the sweep has run in ${zone}`);

      expect(await windowEnds()).toEqual([now + 2 * MINUTE]);
      await boss.stop({ graceful: false });
      await insertWindow(dstJump - HOUR, HOUR);
      await insertWindow(dstJump, HOUR);
    }
  });

  it('two machines starting at once leave one schedule, and two ticks at once delete every row once', async () => {
    const now = NOW + 10 * 24 * HOUR;
    for (let n = 0; n < 40; n += 1) await insertWindow(now - 3 * HOUR + n, HOUR);
    await insertWindow(now, HOUR);
    const [first, second] = await Promise.all([startBoss(() => now), startBoss(() => now)]);

    await Promise.all([first.send(RATE_LIMIT_SWEEP_QUEUE), second.send(RATE_LIMIT_SWEEP_QUEUE)]);
    await until(async () => (await windowEnds()).length === 1, 'the sweeps have run');

    expect(await windowEnds()).toEqual([now + HOUR]);
    expect(await first.getSchedules(RATE_LIMIT_SWEEP_QUEUE)).toHaveLength(1);
    expect(errors).toEqual([]);
  });

  it('a restart keeps the schedule, and a tick that waited while no one worked runs when a machine starts', async () => {
    const now = NOW + 10 * 24 * HOUR;
    const before = await startBoss(() => now);
    const schedule = await before.getSchedules(RATE_LIMIT_SWEEP_QUEUE);
    await before.stop({ graceful: false });
    // While no machine runs, a tick is sent (the cron's timer is a machine's, so this stands for
    // one that was sent just before the machines went down) and a window ends.
    await insertWindow(now - 3 * HOUR, HOUR);
    const between = await bossOn();
    await between.send(RATE_LIMIT_SWEEP_QUEUE);
    await between.stop({ graceful: false });
    expect(await windowEnds()).toHaveLength(1);

    const after = await startBoss(() => now);
    await until(async () => (await windowEnds()).length === 0, 'the waiting tick has run');

    const restored = await after.getSchedules(RATE_LIMIT_SWEEP_QUEUE);
    expect(restored).toHaveLength(1);
    expect(restored).toMatchObject([{ cron: RATE_LIMIT_SWEEP_CRON, timezone: 'UTC' }]);
    expect(schedule).toHaveLength(1);
  });

  it('a sweep that stops partway fails its job, logs no message, and the next tick finishes it', async () => {
    const now = NOW + 10 * 24 * HOUR;
    const logger = recordingLogger();
    for (let n = 0; n < 6; n += 1) await insertWindow(now - 3 * HOUR + n, HOUR);
    const store = createPostgresStore({ pool: db.pool, hashKey: HASH_KEY, logger: silentLogger });
    let crash = true;
    const sweep = async (nowMs: number): Promise<number> => {
      if (!crash) return store.sweep(nowMs);
      // A machine that dies after one batch: the batch is committed, the rest is not touched.
      await db.pool.query(
        'DELETE FROM rate_limit_windows WHERE ctid IN (SELECT ctid FROM rate_limit_windows LIMIT 2)',
      );
      throw new Error('boom: 10.0.0.1');
    };
    const boss = await startBoss(() => now, { sweep, logger });

    const failed = await boss.send(RATE_LIMIT_SWEEP_QUEUE);
    await until(
      async () =>
        (await boss.findJobs(RATE_LIMIT_SWEEP_QUEUE, { id: failed ?? '' }))[0]?.state === 'failed',
      'the first run has failed',
    );
    expect(await windowEnds()).toHaveLength(4);
    crash = false;
    await boss.send(RATE_LIMIT_SWEEP_QUEUE);
    await until(async () => (await windowEnds()).length === 0, 'the next tick has finished it');

    expect(logger.logged.map(({ msg }) => msg)).toEqual(['rate limit sweep job failed']);
    expect(JSON.stringify(logger.logged)).not.toContain('10.0.0.1');
  });
});
