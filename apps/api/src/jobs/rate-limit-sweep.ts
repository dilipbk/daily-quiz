import type { PgBoss } from 'pg-boss';
import { errorLogFields } from '../db/errors.ts';
import type { Logger } from '../observability/log.ts';

// The limiter's scheduled sweep (BE-23, ADR 0092 decision 6, PRIV-08): a key hash is
// pseudonymised personal data, so ended windows are deleted on a timer as well as on traffic, and
// the last minute's rows never wait for the next request.

/** The queue the schedule sends to and the handler works. */
export const RATE_LIMIT_SWEEP_QUEUE = 'rate-limit-sweep';
/** Every minute; a window and its grace are a minute each, so a hash outlives them by a minute. */
export const RATE_LIMIT_SWEEP_CRON = '* * * * *';
/**
 * How often the handler looks for a tick. A sweep is due once a minute, so the default of two
 * seconds would only keep the database awake.
 */
export const RATE_LIMIT_SWEEP_POLL_SECONDS = 15;

export interface RateLimitSweepOptions {
  /** The limiter store's `sweep`: deletes ended windows as of `nowMs` and says how many. */
  readonly sweep: (nowMs: number) => Promise<number>;
  readonly logger: Logger;
  /** The clock; `Date.now` unless a test sets it. */
  readonly now?: () => number;
  /** How often the handler looks for a tick; `RATE_LIMIT_SWEEP_POLL_SECONDS` unless a test hurries it. */
  readonly pollSeconds?: number;
}

/**
 * Creates the queue, stores the schedule and starts working the queue. Safe to call on every
 * start and from every machine: the queue and the schedule are upserted, and the schedule lives in
 * the database, so a restart, a deploy or a second machine leaves one schedule and one tick a
 * minute. The handler is idempotent: a sweep that runs twice deletes the same rows once.
 *
 * Needs no DDL: `createQueue` and `schedule` only write rows (BE-02, ADR 0055).
 */
export async function startRateLimitSweep(
  boss: PgBoss,
  {
    sweep,
    logger,
    now = Date.now,
    pollSeconds = RATE_LIMIT_SWEEP_POLL_SECONDS,
  }: RateLimitSweepOptions,
): Promise<void> {
  // The next tick comes in a minute, so a failed or stranded run is not retried, and a tick
  // nobody took within two minutes is stale. Finished jobs are kept an hour for a look, not a week.
  await boss.createQueue(RATE_LIMIT_SWEEP_QUEUE, {
    retryLimit: 0,
    expireInSeconds: 60,
    retentionSeconds: 120,
    deleteAfterSeconds: 60 * 60,
  });
  await boss.schedule(RATE_LIMIT_SWEEP_QUEUE, RATE_LIMIT_SWEEP_CRON, null, { tz: 'UTC' });
  await boss.work(RATE_LIMIT_SWEEP_QUEUE, { pollingIntervalSeconds: pollSeconds }, async () => {
    try {
      await sweep(now());
    } catch (error) {
      // A message could quote a value (CS-26): the error's name and SQLSTATE only. The job
      // fails, and the next tick runs the sweep again.
      logger.warn('rate limit sweep job failed', { ...errorLogFields(error) });
      throw error;
    }
  });
}
