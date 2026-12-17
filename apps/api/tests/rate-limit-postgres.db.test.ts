import { createHmac, randomUUID } from 'node:crypto';
import { Client } from 'pg';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.ts';
import { createPools } from '../src/db/pool.ts';
import type { Pools } from '../src/db/pool.ts';
import { silentLogger } from '../src/observability/log.ts';
import type { Logger } from '../src/observability/log.ts';
import {
  SWEEP_BATCH_ROWS,
  SWEEP_EVERY_MS,
  SWEEP_MAX_BATCHES,
  SWEEP_GRACE_MS,
  createPostgresStore,
} from '../src/rate-limit/postgres-store.ts';
import type { PostgresStore } from '../src/rate-limit/postgres-store.ts';
import { countQueries, inParallel, useTestDatabase } from './db/harness.ts';
import { NOW, recordingLogger } from './support.ts';

// The limiter's counters in Postgres (ADR 0094, D7 of BE-02): the memory store's contract on a
// real database, then what only a shared store has to prove: parallel hits from two pools, keys
// that never reach the table as they are, and a sweep that rides on traffic.
const db = useTestDatabase();

const MINUTE = 60_000;
const OVERFLOW = 'overflow:address:default';
const HASH_KEY = Buffer.alloc(32, 0x11);
/** A later day, so windows here are past everything the earlier tests wrote. */
const LATER = NOW + 10 * 24 * 60 * MINUTE;

function storeOn(
  pool = db.pool,
  options: { hashKey?: Buffer; logger?: Logger } = {},
): PostgresStore {
  return createPostgresStore({ pool, hashKey: HASH_KEY, logger: silentLogger, ...options });
}

/** The start of the window `nowMs` falls in. */
function windowStartOf(windowMs: number, nowMs: number): number {
  return Math.floor(nowMs / windowMs) * windowMs;
}

/**
 * The row's key as the store must write it, built here without the store (CS-29): the window's
 * length, its start in milliseconds and the key, so one caller's rows differ between windows.
 */
function expectedHash(
  hashKey: Buffer,
  windowMs: number,
  windowStartMs: number,
  key: string,
): Buffer {
  return createHmac('sha256', hashKey)
    .update(`${String(windowMs)}:${String(windowStartMs)}:${key}`)
    .digest();
}

async function connect(url: string): Promise<Client> {
  const client = new Client({ connectionString: url });
  await client.connect();
  return client;
}

/**
 * The API's own pools, with both of the limiter's connections open: opening one can take longer
 * than the limiter's 200 ms on a busy machine, and these tests are about what happens after.
 */
async function openedPools(): Promise<Pools> {
  const pools = createPools(db.appUrl, silentLogger);
  const { options } = pools.limiter;
  const { connectionTimeoutMillis } = options;
  options.connectionTimeoutMillis = 20_000;
  const clients = await Promise.all([pools.limiter.connect(), pools.limiter.connect()]);
  options.connectionTimeoutMillis = connectionTimeoutMillis;
  for (const client of clients) client.release();
  return pools;
}

async function asOwner(sql: string, params: unknown[] = []): Promise<void> {
  const owner = await connect(db.ownerUrl);
  try {
    await owner.query(sql, params);
  } finally {
    await owner.end();
  }
}

/** `count` windows of one minute starting at `startMs`, written as the owner. */
async function insertWindows(key: string, startMs: number, count: number): Promise<void> {
  // The first row carries the store's hash of `key`; the rest have hashes of their own.
  await asOwner(
    `INSERT INTO rate_limit_windows (key_hash, window_start, window_end, hits)
     SELECT CASE WHEN i = 1 THEN $1::bytea
                 ELSE decode(lpad(to_hex(i), 62, '0') || 'ff', 'hex') END,
            $2, $3, 1
       FROM generate_series(1, $4::int) AS i`,
    [
      expectedHash(HASH_KEY, MINUTE, startMs, key),
      new Date(startMs),
      new Date(startMs + MINUTE),
      count,
    ],
  );
}

async function rowCount(): Promise<number> {
  const result = await db.pool.query<{ n: number }>(
    'SELECT count(*)::int AS n FROM rate_limit_windows',
  );
  return result.rows[0]?.n ?? -1;
}

/** Holds a row lock on the windows that start at `windowStartMs`, until `release`. */
async function lockWindowsStartingAt(windowStartMs: number) {
  const holder = await connect(db.ownerUrl);
  await holder.query('BEGIN');
  await holder.query('SELECT 1 FROM rate_limit_windows WHERE window_start = $1 FOR UPDATE', [
    new Date(windowStartMs),
  ]);
  return {
    release: async () => {
      await holder.query('ROLLBACK');
      await holder.end();
    },
  };
}

/** Waits until a statement deleting from the table is waiting on a lock. */
async function untilASweepIsBlocked(): Promise<void> {
  const admin = await connect(db.adminUrl);
  try {
    await vi.waitFor(
      async () => {
        const result = await admin.query<{ n: number }>(
          `SELECT count(*)::int AS n FROM pg_stat_activity
            WHERE datname = current_database() AND wait_event_type = 'Lock'
              AND query ILIKE 'delete from "rate_limit_windows"%'`,
        );
        expect(result.rows[0]?.n).toBe(1);
      },
      { timeout: 5_000, interval: 20 },
    );
  } finally {
    await admin.end();
  }
}

describe("the Postgres store keeps the memory store's contract", () => {
  it('the first hit counts 1 and resetAtMs is the end of its window', async () => {
    const store = storeOn();

    expect(await store.hit('first', MINUTE, NOW + 20_000, OVERFLOW)).toEqual({
      count: 1,
      resetAtMs: NOW + MINUTE,
    });
    expect(await store.hit('first', MINUTE, NOW + MINUTE - 1, OVERFLOW)).toEqual({
      count: 2,
      resetAtMs: NOW + MINUTE,
    });
  });

  it('a hit in the next window counts 1', async () => {
    const store = storeOn();
    await store.hit('next', MINUTE, NOW, OVERFLOW);
    await store.hit('next', MINUTE, NOW + 1, OVERFLOW);

    expect(await store.hit('next', MINUTE, NOW + MINUTE, OVERFLOW)).toEqual({
      count: 1,
      resetAtMs: NOW + 2 * MINUTE,
    });
  });

  it('two keys never share a count', async () => {
    const store = storeOn();
    await store.hit('key-a', MINUTE, NOW, OVERFLOW);
    await store.hit('key-a', MINUTE, NOW, OVERFLOW);

    expect((await store.hit('key-b', MINUTE, NOW, OVERFLOW)).count).toBe(1);
    expect((await store.hit('key-a', MINUTE, NOW, OVERFLOW)).count).toBe(3);
  });

  it('two window lengths on one key never share a count', async () => {
    const store = storeOn();
    // NOW is on a minute boundary, so both windows start at NOW.
    await store.hit('lengths', MINUTE, NOW, OVERFLOW);

    expect(await store.hit('lengths', 1_000, NOW, OVERFLOW)).toEqual({
      count: 1,
      resetAtMs: NOW + 1_000,
    });
    expect((await store.hit('lengths', MINUTE, NOW, OVERFLOW)).count).toBe(2);
  });

  it('a clock that is not a number rejects with RangeError and writes nothing', async () => {
    const store = storeOn();
    const before = await rowCount();

    await expect(store.hit('k', MINUTE, Number.NaN, OVERFLOW)).rejects.toBeInstanceOf(RangeError);
    await expect(store.hit('k', MINUTE, Number.POSITIVE_INFINITY, OVERFLOW)).rejects.toBeInstanceOf(
      RangeError,
    );
    await expect(store.hit('k', 0, NOW, OVERFLOW)).rejects.toBeInstanceOf(RangeError);
    await expect(store.hit('k', 1.5, NOW, OVERFLOW)).rejects.toBeInstanceOf(RangeError);
    expect(await rowCount()).toBe(before);
  });

  it('overflow is never set: the store has no cap', async () => {
    const store = storeOn();
    const results = await inParallel(20, (i) =>
      store.hit(`uncapped-${String(i)}`, MINUTE, NOW, OVERFLOW),
    );

    expect(results.filter((result) => 'overflow' in result)).toEqual([]);
  });
});

describe('the Postgres store shared by many processes', () => {
  it('parallel duplicates: 50 hits at once on one key, through two pools, count 1 to 50 with none repeated', async () => {
    const one = storeOn(db.pool);
    const two = storeOn(db.createPool());

    const counts = await inParallel(50, (i) =>
      (i % 2 === 0 ? one : two).hit('parallel', MINUTE, NOW, OVERFLOW),
    );

    expect(counts.map(({ count }) => count).sort((a, b) => a - b)).toEqual(
      Array.from({ length: 50 }, (_, i) => i + 1),
    );
  });

  it('no key reaches the table: neither the address nor the player id is in any row', async () => {
    const store = storeOn();
    const address = '203.0.113.7';
    const playerId = randomUUID();
    await store.hit(`default:address:${address}`, MINUTE, NOW, OVERFLOW);
    await store.hit(`default:principal:player:${playerId}`, MINUTE, NOW, OVERFLOW);

    const dump = (
      await db.pool.query<{ row: string }>('SELECT t::text AS row FROM rate_limit_windows t')
    ).rows
      .map(({ row }) => row)
      .join('\n');

    expect(dump).not.toBe('');
    for (const secret of [address, playerId]) {
      expect(dump).not.toContain(secret);
      // Nor as the hex a bytea prints as.
      expect(dump).not.toContain(Buffer.from(secret).toString('hex'));
    }
  });

  it('the same key hashes the same on two stores with one hash key, and differently under another key', async () => {
    const key = 'default:address:198.51.100.23';
    const otherKey = Buffer.alloc(32, 0x22);
    const start = windowStartOf(MINUTE, NOW);

    await storeOn(db.pool).hit(key, MINUTE, NOW, OVERFLOW);
    expect((await storeOn(db.createPool()).hit(key, MINUTE, NOW, OVERFLOW)).count).toBe(2);
    expect(
      (await storeOn(db.pool, { hashKey: otherKey }).hit(key, MINUTE, NOW, OVERFLOW)).count,
    ).toBe(1);

    const rows = await db.pool.query<{ key_hash: Buffer; hits: number }>(
      'SELECT key_hash, hits FROM rate_limit_windows WHERE key_hash = ANY($1) ORDER BY hits',
      [[expectedHash(HASH_KEY, MINUTE, start, key), expectedHash(otherKey, MINUTE, start, key)]],
    );
    expect(rows.rows).toEqual([
      { key_hash: expectedHash(otherKey, MINUTE, start, key), hits: 1 },
      { key_hash: expectedHash(HASH_KEY, MINUTE, start, key), hits: 2 },
    ]);
  });

  it("one key in two windows has two hashes, so a caller's rows cannot be linked without the key", async () => {
    const key = 'default:address:198.51.100.99';
    const first = windowStartOf(MINUTE, NOW);
    const second = first + MINUTE;
    const store = storeOn();

    await store.hit(key, MINUTE, first, OVERFLOW);
    await store.hit(key, MINUTE, second, OVERFLOW);

    const rows = await db.pool.query<{ window_start: Date; key_hash: Buffer }>(
      `SELECT window_start, key_hash FROM rate_limit_windows
        WHERE key_hash = ANY($1) ORDER BY window_start`,
      [[expectedHash(HASH_KEY, MINUTE, first, key), expectedHash(HASH_KEY, MINUTE, second, key)]],
    );
    expect(rows.rows).toEqual([
      { window_start: new Date(first), key_hash: expectedHash(HASH_KEY, MINUTE, first, key) },
      { window_start: new Date(second), key_hash: expectedHash(HASH_KEY, MINUTE, second, key) },
    ]);
    expect(rows.rows[0]?.key_hash.equals(rows.rows[1]?.key_hash ?? Buffer.alloc(0))).toBe(false);
  });

  it('hits within one window count 1, 2, 3 on one row', async () => {
    const key = 'default:principal:player:counted';
    const start = windowStartOf(MINUTE, NOW);
    const store = storeOn();

    const counts = [];
    for (const at of [start, start + 10_000, start + MINUTE - 1]) {
      counts.push((await store.hit(key, MINUTE, at, OVERFLOW)).count);
    }

    expect(counts).toEqual([1, 2, 3]);
    const rows = await db.pool.query<{ hits: number }>(
      'SELECT hits FROM rate_limit_windows WHERE key_hash = $1',
      [expectedHash(HASH_KEY, MINUTE, start, key)],
    );
    expect(rows.rows).toEqual([{ hits: 3 }]);
  });

  it('the sweep deletes windows that ended over a minute ago and keeps the live one', async () => {
    expect(SWEEP_EVERY_MS).toBe(60_000);
    expect(SWEEP_GRACE_MS).toBe(60_000);
    await asOwner('TRUNCATE rate_limit_windows');
    const now = LATER + 150_000;
    // Ended 90 s before `now`: gone. Ended 30 s before it: kept for the grace. The live one: kept.
    await insertWindows('ended-long-ago', LATER, 1);
    await insertWindows('ended-just-now', LATER + MINUTE, 1);
    await insertWindows('live', LATER + 2 * MINUTE, 1);

    expect(await storeOn().sweep(now)).toBe(1);

    const left = await db.pool.query<{ key_hash: Buffer }>(
      'SELECT key_hash FROM rate_limit_windows ORDER BY window_start',
    );
    expect(left.rows.map(({ key_hash }) => key_hash)).toEqual([
      expectedHash(HASH_KEY, MINUTE, LATER + MINUTE, 'ended-just-now'),
      expectedHash(HASH_KEY, MINUTE, LATER + 2 * MINUTE, 'live'),
    ]);
  });

  it('a sweep of more rows than one batch deletes them all, one statement per batch', async () => {
    expect(SWEEP_BATCH_ROWS).toBe(5_000);
    await asOwner('TRUNCATE rate_limit_windows');
    await insertWindows('ended', LATER, SWEEP_BATCH_ROWS + 1);
    await insertWindows('live', LATER + 2 * MINUTE, 1);

    const { result, queries } = await countQueries(db, () => storeOn().sweep(LATER + 150_000));

    expect(result).toBe(SWEEP_BATCH_ROWS + 1);
    expect(await rowCount()).toBe(1);
    // Each batch is its own statement, so hits interleave with a long sweep.
    expect(queries.statements).toHaveLength(2);
    for (const text of queries.statements) {
      expect(text).toMatch(/^delete from "rate_limit_windows" where ctid = ANY \(ARRAY\(/);
      expect(text).not.toMatch(/returning/i);
    }
  });

  it('a sweep stops at its cap of batches, and the next one goes on', async () => {
    expect(SWEEP_MAX_BATCHES).toBe(20);
    const cap = SWEEP_BATCH_ROWS * SWEEP_MAX_BATCHES;
    await asOwner('TRUNCATE rate_limit_windows');
    await insertWindows('ended', LATER, cap + 1);
    const store = storeOn();

    expect(await store.sweep(LATER + 150_000)).toBe(cap);
    expect(await rowCount()).toBe(1);
    expect(await store.sweep(LATER + 150_000)).toBe(1);
    expect(await rowCount()).toBe(0);
  });

  it('the first hit after a process starts is due for a sweep', async () => {
    await asOwner('TRUNCATE rate_limit_windows');
    await insertWindows('ended', LATER, 3);
    const store = storeOn();

    await store.hit('live', MINUTE, LATER + 150_000, OVERFLOW);
    await store.idle();

    expect(await rowCount()).toBe(1);
  });

  it('a sweep starts at most once a minute and never delays a hit', async () => {
    await asOwner('TRUNCATE rate_limit_windows');
    const store = storeOn();
    const late = LATER + 150_000;
    let lock: Awaited<ReturnType<typeof lockWindowsStartingAt>> | undefined;

    const { queries } = await countQueries(db, async () => {
      // The first hit of a process sweeps, here with nothing to delete.
      await store.hit('old', MINUTE, LATER, OVERFLOW);
      await store.idle();
      lock = await lockWindowsStartingAt(LATER);

      // Due again: the sweep starts after this hit has its count, and waits on the lock.
      expect((await store.hit('live', MINUTE, late, OVERFLOW)).count).toBe(1);
      await untilASweepIsBlocked();
      // The slowed sweep holds up no hit, and none starts another while it runs.
      expect((await store.hit('live', MINUTE, late + 1_000, OVERFLOW)).count).toBe(2);
      expect((await store.hit('live', MINUTE, late + SWEEP_EVERY_MS, OVERFLOW)).count).toBe(1);

      await lock.release();
      lock = undefined;
      await store.idle();
      expect(await rowCount()).toBe(2);
      // Less than a minute after the last sweep started: none starts.
      await store.hit('live', MINUTE, late + 30_000, OVERFLOW);
      await store.idle();
    }).finally(() => lock?.release());

    const sweeps = queries.statements.filter((text) =>
      text.startsWith('delete from "rate_limit_windows"'),
    );
    expect(sweeps).toHaveLength(2);
  });

  it('a failing sweep is logged once without a message and the next hit still counts', async () => {
    await asOwner('TRUNCATE rate_limit_windows');
    // The API's own limiter pool: its 200 ms statement timeout ends the blocked sweep.
    const pools = await openedPools();
    const logger = recordingLogger();
    const store = storeOn(pools.limiter, { logger });
    const late = LATER + 150_000;
    try {
      await store.hit('old', MINUTE, LATER, OVERFLOW);
      await store.idle();
      const lock = await lockWindowsStartingAt(LATER);
      try {
        expect((await store.hit('live', MINUTE, late, OVERFLOW)).count).toBe(1);
        await vi.waitFor(() => {
          expect(logger.logged).toHaveLength(1);
        });
        expect((await store.hit('live', MINUTE, late + 1_000, OVERFLOW)).count).toBe(2);
        expect((await store.hit('live', MINUTE, late + 2_000, OVERFLOW)).count).toBe(3);
      } finally {
        await lock.release();
      }
    } finally {
      await pools.end();
    }

    // The statement timeout's SQLSTATE; the error's message could quote a value (CS-26).
    expect(logger.logged).toEqual([
      {
        level: 'warn',
        msg: 'rate limit sweep failed',
        fields: { error: 'Error', sqlstate: '57014' },
      },
    ]);
  });

  it('a logger that throws while a sweep fails leaves no unhandled rejection', async () => {
    await asOwner('TRUNCATE rate_limit_windows');
    const pools = await openedPools();
    const throwing: Logger = {
      info: () => undefined,
      warn: () => {
        throw new Error('the log sink failed');
      },
      error: () => undefined,
    };
    const store = storeOn(pools.limiter, { logger: throwing });
    const unhandled: unknown[] = [];
    const listener = (reason: unknown) => unhandled.push(reason);
    process.on('unhandledRejection', listener);
    try {
      await store.hit('old', MINUTE, LATER, OVERFLOW);
      await store.idle();
      const lock = await lockWindowsStartingAt(LATER);
      try {
        await store.hit('live', MINUTE, LATER + 150_000, OVERFLOW);
        await store.idle();
        await new Promise((resolve) => setTimeout(resolve, 10));
      } finally {
        await lock.release();
      }
    } finally {
      process.off('unhandledRejection', listener);
      await pools.end();
    }

    expect(unhandled).toEqual([]);
  });

  it('counters emptied mid-window start again at 1', async () => {
    const store = storeOn();
    await store.hit('emptied', MINUTE, NOW, OVERFLOW);
    expect((await store.hit('emptied', MINUTE, NOW, OVERFLOW)).count).toBe(2);

    // As a crash or a compute restart empties an unlogged table.
    await asOwner('TRUNCATE rate_limit_windows');

    expect((await store.hit('emptied', MINUTE, NOW + 1_000, OVERFLOW)).count).toBe(1);
  });

  it("a hit that waits past the pool's timeout rejects", async () => {
    const pools = await openedPools();
    const store = storeOn(pools.limiter);
    // Both of the limiter's connections, taken.
    const held = [await pools.limiter.connect(), await pools.limiter.connect()];
    try {
      const started = performance.now();

      await expect(store.hit('held', MINUTE, NOW, OVERFLOW)).rejects.toThrow();
      expect(performance.now() - started).toBeLessThan(1_000);
    } finally {
      for (const client of held) client.release();
      await pools.end();
    }
  });

  it('a flood on the real limiter pool is bounded', async () => {
    // The API's own limiter pool, 2 connections and 200 ms: most of a flood times out waiting.
    const pools = await openedPools();
    try {
      const app = createApp({
        commit: 'abc1234',
        now: () => LATER + 30 * MINUTE,
        rateLimitStore: storeOn(pools.limiter),
      });
      const caller = { incoming: { socket: { remoteAddress: '203.0.113.90' } } };
      // A flood that has taken both connections for longer than a hit waits for one.
      const held = [await pools.limiter.connect(), await pools.limiter.connect()];
      setTimeout(() => {
        for (const client of held) client.release();
      }, 300);

      const statuses = await Promise.all(
        Array.from(
          { length: 1_000 },
          async () => (await app.request('/config', {}, caller)).status,
        ),
      );

      // At most the database's 300 and the fallback's 300: a timed-out hit is counted in memory.
      expect(statuses.filter((status) => status === 200).length).toBeLessThanOrEqual(600);
      expect(statuses.filter((status) => status !== 200 && status !== 429)).toEqual([]);
    } finally {
      await pools.end();
    }
  });
});
