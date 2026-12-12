import { randomBytes } from 'node:crypto';
import Pg from 'pg';
import type { Pool } from 'pg';
import { afterEach, describe, expect, it } from 'vitest';
import { createPostgresStore, SWEEP_GRACE_MS } from '../src/rate-limit/postgres-store.ts';
import { silentLogger } from '../src/observability/log.ts';
import { useTestDatabase } from './db/harness.ts';
import { NOW } from './support.ts';

// BE-23, after the owner's ruling of 2026-12-12: the traffic sweep is the only sweep, and an idle
// compute's scale to zero bounds the rows (ADR 0092 decision 6, ADR 0094). These are the sweep's
// edges that rate-limit-postgres.db.test.ts does not cover: the counter after a sweep, the grace
// boundary, a session in another time zone, an empty table and two sweeps at once.
const db = useTestDatabase();

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const HASH_KEY = Buffer.alloc(32, 0x22);
const OVERFLOW = 'overflow:test';
const pools: Pool[] = [];

afterEach(async () => {
  await Promise.all(pools.splice(0).map((pool) => pool.end()));
  await db.pool.query('DELETE FROM rate_limit_windows');
});

function storeOn(pool: Pool = db.pool) {
  return createPostgresStore({ pool, hashKey: HASH_KEY, logger: silentLogger });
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

describe('the traffic sweep', () => {
  it('deletes the windows that ended, keeps the live ones, and the limiter still counts 1, 2, 3', async () => {
    const now = NOW + 10 * 24 * HOUR;
    const store = storeOn();
    expect((await store.hit('live-caller', HOUR, now, OVERFLOW)).count).toBe(1);
    await insertWindow(now - 2 * HOUR, HOUR);
    await insertWindow(now - 3 * HOUR, HOUR);
    await insertWindow(now - SWEEP_GRACE_MS - MINUTE - 1, MINUTE);
    expect(await windowEnds()).toHaveLength(4);

    expect(await store.sweep(now)).toBe(3);

    expect(await windowEnds()).toEqual([Math.floor(now / HOUR) * HOUR + HOUR]);
    expect((await store.hit('live-caller', HOUR, now, OVERFLOW)).count).toBe(2);
    expect((await store.hit('live-caller', HOUR, now, OVERFLOW)).count).toBe(3);
  });

  it('an empty table: a sweep deletes nothing and fails nothing', async () => {
    expect(await storeOn().sweep(NOW)).toBe(0);
    expect(await windowEnds()).toEqual([]);
  });

  it('the grace boundary: a window that ended exactly a grace ago stays, one a millisecond earlier goes', async () => {
    const now = NOW + 10 * 24 * HOUR;
    // Starts are whole milliseconds, so the ends are `now - grace` and `now - grace - 1`.
    await insertWindow(now - SWEEP_GRACE_MS - MINUTE, MINUTE);
    await insertWindow(now - SWEEP_GRACE_MS - MINUTE - 1, MINUTE);

    expect(await storeOn().sweep(now)).toBe(1);

    expect(await windowEnds()).toEqual([now - SWEEP_GRACE_MS]);
  });

  it("a session in another time zone sweeps the same rows: windows are instants, not a day's wall clock", async () => {
    // 2026-03-29 01:00 UTC: Europe/Oslo's clocks jump forward an hour, and Auckland is a day ahead.
    const dstJump = Date.UTC(2026, 2, 29, 1, 0, 0);
    const now = dstJump + 3 * HOUR;
    for (const zone of ['Pacific/Auckland', 'Europe/Oslo']) {
      await insertWindow(dstJump - HOUR, HOUR); // ended at the jump
      await insertWindow(dstJump, HOUR); // ended an hour after the jump
      await insertWindow(now - 2 * MINUTE, 4 * MINUTE); // still open at `now`
      const pool = new Pg.Pool({ connectionString: db.appUrl, options: `-c TimeZone=${zone}` });
      pools.push(pool);
      expect((await pool.query('SHOW TIME ZONE')).rows).toEqual([{ TimeZone: zone }]);

      expect(await storeOn(pool).sweep(now)).toBe(2);

      expect(await windowEnds()).toEqual([now + 2 * MINUTE]);
      await db.pool.query('DELETE FROM rate_limit_windows');
    }
  });

  it('two sweeps at once, from two pools, delete every ended row exactly once', async () => {
    const now = NOW + 10 * 24 * HOUR;
    for (let n = 0; n < 40; n += 1) await insertWindow(now - 3 * HOUR + n, HOUR);
    await insertWindow(now, HOUR);
    const second = db.createPool();

    const [a, b] = await Promise.all([storeOn().sweep(now), storeOn(second).sweep(now)]);

    expect(a + b).toBe(40);
    expect(await windowEnds()).toEqual([now + HOUR]);
  });

  it('a sweep that is cut short leaves the rest for the next one', async () => {
    const now = NOW + 10 * 24 * HOUR;
    for (let n = 0; n < 6; n += 1) await insertWindow(now - 3 * HOUR + n, HOUR);
    // A process that dies after one batch: the batch is committed, the rest is untouched.
    await db.pool.query(
      'DELETE FROM rate_limit_windows WHERE ctid IN (SELECT ctid FROM rate_limit_windows LIMIT 2)',
    );
    expect(await windowEnds()).toHaveLength(4);

    expect(await storeOn().sweep(now)).toBe(4);

    expect(await windowEnds()).toEqual([]);
  });
});
