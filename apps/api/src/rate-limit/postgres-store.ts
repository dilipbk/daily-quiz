import { createHmac } from 'node:crypto';
import { lt, sql } from 'drizzle-orm';
import { createDb } from '../db/client.ts';
import { dbErrorFields } from '../db/errors.ts';
import type { Pool } from '../db/pool.ts';
import type { Logger } from '../observability/log.ts';
import type { RateLimitStore } from './store.ts';
import { rateLimitWindows } from './tables.ts';

// The limiter's counters in Postgres, shared by every machine (ADR 0094, D7 of BE-02): one
// statement per hit, every key stored as a keyed hash, and a sweep that rides on traffic.

/** How often, at most, one process sweeps ended windows. */
export const SWEEP_EVERY_MS = 60_000;
/** How long a window is kept after it ends, so a hit from a clock a little behind still finds it. */
export const SWEEP_GRACE_MS = 60_000;

export interface PostgresStoreOptions {
  /** The limiter's own pool (`Pools.limiter`): 2 connections, 200 ms to get one or to answer. */
  readonly pool: Pool;
  /** `RATE_LIMIT_HASH_KEY`, the same on every machine. */
  readonly hashKey: Buffer;
  readonly logger: Logger;
}

export interface PostgresStore extends RateLimitStore {
  /** Deletes the windows that ended more than `SWEEP_GRACE_MS` before `nowMs`; the rows deleted. */
  sweep(nowMs: number): Promise<number>;
}

/**
 * A store with no cap, so it never answers `overflow` and the limiter's overflow key goes unused
 * (ADR 0094). A hit's key is hashed with its window's length, so one key in two window lengths
 * is two counters, as in the memory store.
 */
export function createPostgresStore({
  pool,
  hashKey,
  logger,
}: PostgresStoreOptions): PostgresStore {
  const db = createDb(pool);
  /** When the last sweep started, or when the first hit came: a new process waits a minute. */
  let lastSweepAtMs: number | undefined;
  let sweeping = false;

  const sweep = async (nowMs: number): Promise<number> => {
    const deleted = await db
      .delete(rateLimitWindows)
      .where(lt(rateLimitWindows.windowEnd, new Date(nowMs - SWEEP_GRACE_MS)))
      .returning({ hits: rateLimitWindows.hits });
    return deleted.length;
  };

  /** Starts a sweep when one is due, and never waits for it: no hit is held up by one. */
  const sweepIfDue = (nowMs: number): void => {
    if (lastSweepAtMs === undefined) {
      lastSweepAtMs = nowMs;
      return;
    }
    // A clock that stepped back doesn't hold the sweep back until the clock catches up.
    const due = nowMs < lastSweepAtMs || nowMs - lastSweepAtMs >= SWEEP_EVERY_MS;
    if (!due || sweeping) return;
    lastSweepAtMs = nowMs;
    sweeping = true;
    sweep(nowMs)
      .catch((error: unknown) => {
        // Once per failed sweep, so at most once a minute. The message could quote a value
        // (CS-26): the error's name and the server's SQLSTATE only.
        logger.warn('rate limit sweep failed', {
          error: error instanceof Error ? error.name : typeof error,
          sqlstate: dbErrorFields(error)?.sqlstate,
        });
      })
      .finally(() => {
        sweeping = false;
      });
  };

  return {
    sweep,
    async hit(key, windowMs, nowMs) {
      // A clock that isn't a number would make every hit a window of its own, and never limit.
      if (!Number.isSafeInteger(windowMs) || windowMs <= 0 || !Number.isFinite(nowMs)) {
        throw new RangeError('A window needs a positive length and a clock.');
      }
      const windowStart = Math.floor(nowMs / windowMs) * windowMs;
      const resetAtMs = windowStart + windowMs;
      // No key reaches Postgres as it is: an address or a player id becomes 32 bytes that only a
      // holder of the hash key can link back to it.
      const keyHash = createHmac('sha256', hashKey)
        .update(`${String(windowMs)}:${key}`)
        .digest();
      // One statement: the conflict's row lock makes parallel hits from any machine count exactly.
      const rows = await db
        .insert(rateLimitWindows)
        .values({
          keyHash,
          windowStart: new Date(windowStart),
          windowEnd: new Date(resetAtMs),
          hits: 1,
        })
        .onConflictDoUpdate({
          target: [rateLimitWindows.keyHash, rateLimitWindows.windowStart],
          set: { hits: sql`${rateLimitWindows.hits} + 1` },
        })
        .returning({ hits: rateLimitWindows.hits });
      const count = rows[0]?.hits;
      if (count === undefined) throw new Error('The rate limit upsert returned no row.');
      sweepIfDue(nowMs);
      return { count, resetAtMs };
    },
  };
}
