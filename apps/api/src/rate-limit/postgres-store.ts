import { createHmac } from 'node:crypto';
import { lt, sql } from 'drizzle-orm';
import { createDb } from '../db/client.ts';
import { errorLogFields } from '../db/errors.ts';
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
/**
 * The most rows one statement of a sweep deletes. Each batch is a statement of its own under the
 * limiter pool's 200 ms timeout, so a sweep that has fallen behind still makes progress, and hits
 * run between its batches.
 */
export const SWEEP_BATCH_ROWS = 5_000;
/** The most batches one sweep runs; the next sweep goes on where it stopped. */
export const SWEEP_MAX_BATCHES = 20;

export interface PostgresStoreOptions {
  /** The limiter's own pool (`Pools.limiter`): 2 connections, 200 ms to get one or to answer. */
  readonly pool: Pool;
  /** `RATE_LIMIT_HASH_KEY`, the same on every machine. */
  readonly hashKey: Buffer;
  readonly logger: Logger;
}

export interface PostgresStore extends RateLimitStore {
  /**
   * Deletes the windows that ended more than `SWEEP_GRACE_MS` before `nowMs`, in batches of
   * `SWEEP_BATCH_ROWS`, at most `SWEEP_MAX_BATCHES` of them; the rows deleted.
   */
  sweep(nowMs: number): Promise<number>;
  /** Resolves once no sweep that a hit started is running. */
  idle(): Promise<void>;
}

/**
 * A store with no cap, so it never answers `overflow` and the limiter's overflow key goes unused
 * (ADR 0094). A hit's key is hashed with its window's length and start, so one key in two window
 * lengths is two counters, as in the memory store, and one key in two windows is two unlinked
 * rows (ADR 0092 decision 6: the hash is pseudonymised personal data, kept here by exception).
 */
export function createPostgresStore({
  pool,
  hashKey,
  logger,
}: PostgresStoreOptions): PostgresStore {
  const db = createDb(pool);
  /** When the last sweep started; none yet, so a process's first hit sweeps. */
  let lastSweepAtMs: number | undefined;
  /** The sweep a hit started, while it runs. */
  let running: Promise<void> | undefined;

  /** One batch: the ctids of ended windows, at most a batch of them, then those rows. */
  const deleteBatch = async (bound: Date): Promise<number> => {
    const ended = db
      .select({ ctid: sql`ctid` })
      .from(rateLimitWindows)
      .where(lt(rateLimitWindows.windowEnd, bound))
      .limit(SWEEP_BATCH_ROWS);
    const result = await db.delete(rateLimitWindows).where(sql`ctid = ANY (ARRAY(${ended}))`);
    return result.rowCount ?? 0;
  };

  const sweep = async (nowMs: number): Promise<number> => {
    const bound = new Date(nowMs - SWEEP_GRACE_MS);
    let deleted = 0;
    for (let batch = 0; batch < SWEEP_MAX_BATCHES; batch += 1) {
      const rows = await deleteBatch(bound);
      deleted += rows;
      if (rows < SWEEP_BATCH_ROWS) break;
    }
    return deleted;
  };

  /** Starts a sweep when one is due, and never waits for it: no hit is held up by one. */
  const sweepIfDue = (nowMs: number): void => {
    // A clock that stepped back doesn't hold the sweep back until the clock catches up.
    const due =
      lastSweepAtMs === undefined ||
      nowMs < lastSweepAtMs ||
      nowMs - lastSweepAtMs >= SWEEP_EVERY_MS;
    if (!due || running !== undefined) return;
    lastSweepAtMs = nowMs;
    running = sweep(nowMs)
      .then(
        () => undefined,
        (error: unknown) => {
          // Once per failed sweep, so at most once a minute. The message could quote a value
          // (CS-26): the error's name and the server's SQLSTATE only.
          logger.warn('rate limit sweep failed', {
            ...errorLogFields(error),
          });
        },
      )
      // A logger that throws must not leave a rejection that nothing handles.
      .catch(() => undefined)
      .finally(() => {
        running = undefined;
      });
  };

  return {
    sweep,
    idle: async () => {
      await running;
    },
    async hit(key, windowMs, nowMs) {
      // A clock that isn't a number would make every hit a window of its own, and never limit.
      if (!Number.isSafeInteger(windowMs) || windowMs <= 0 || !Number.isFinite(nowMs)) {
        throw new RangeError('A window needs a positive length and a clock.');
      }
      const windowStart = Math.floor(nowMs / windowMs) * windowMs;
      const resetAtMs = windowStart + windowMs;
      // No key reaches Postgres as it is: an address or a player id becomes 32 bytes that only a
      // holder of the hash key can link back to it. The window's start is in the input, so one
      // caller's hash differs in every window: without the key, its rows cannot be linked from
      // one window to the next. The length is too, so two window lengths are two counters.
      const keyHash = createHmac('sha256', hashKey)
        .update(`${String(windowMs)}:${String(windowStart)}:${key}`)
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
