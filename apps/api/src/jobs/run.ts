import type { PgBoss } from 'pg-boss';
import { errorLogFields } from '../db/errors.ts';
import type { Pool } from '../db/pool.ts';
import type { Logger } from '../observability/log.ts';
import { createBoss } from './boss.ts';
import { startRateLimitSweep } from './rate-limit-sweep.ts';
import type { RateLimitSweepOptions } from './rate-limit-sweep.ts';

// Starts the jobs in whatever process runs them (BE-23). Today that is the API process; the
// worker command that ADR 0051 describes takes this call over when it exists.

/** How long a failed start waits before it tries again. */
export const JOBS_RETRY_MS = 30_000;

export interface JobsOptions {
  /** The pool pg-boss runs on: the application's role, with no DDL (ADR 0055). */
  readonly pool: Pool;
  readonly sweep: RateLimitSweepOptions['sweep'];
  readonly logger: Logger;
  readonly retryMs?: number;
  /** Runs `run` after `ms`; a timer that never keeps Node up unless a test supplies its own. */
  readonly after?: (ms: number, run: () => void) => void;
}

export interface Jobs {
  /** Resolves when the start in progress, or the retry after it, has succeeded or failed. */
  started(): Promise<void>;
  /** Stops working jobs and cancels any retry. Never rejects; calling it again is the same stop. */
  stop(): Promise<void>;
}

/**
 * Starts pg-boss and the sweep without making the caller wait for either. A database that is
 * not there yet (the API starts without one, ADR 0079) is a log line and a retry every
 * `retryMs`, never a failed start. The log says the error's name and SQLSTATE and no message
 * (CS-26).
 */
export function startJobs({
  pool,
  sweep,
  logger,
  retryMs = JOBS_RETRY_MS,
  after = (ms, run) => {
    setTimeout(run, ms).unref();
  },
}: JobsOptions): Jobs {
  // An object, since a stop can come while a start awaits.
  const state = { stopped: false };
  /** A function, so a check after an await is not narrowed by the one before it. */
  const isStopped = (): boolean => state.stopped;
  let boss: PgBoss | undefined;
  let stopping: Promise<void> | undefined;
  let attempt: Promise<void> = Promise.resolve();

  const tryStart = async (): Promise<void> => {
    if (isStopped()) return;
    const candidate = createBoss(pool);
    // An 'error' event with no listener would end the process.
    candidate.on('error', (error: unknown) => {
      logger.warn('job queue error', { ...errorLogFields(error) });
    });
    try {
      await candidate.start();
      await startRateLimitSweep(candidate, { sweep, logger });
      if (isStopped()) {
        await candidate.stop({ graceful: false });
        return;
      }
      boss = candidate;
      logger.info('jobs: rate limit sweep scheduled');
    } catch (error) {
      logger.warn('jobs failed to start, trying again', { ...errorLogFields(error) });
      await candidate.stop({ graceful: false }).catch(() => undefined);
      after(retryMs, () => {
        attempt = tryStart();
      });
    }
  };
  attempt = tryStart();

  return {
    started: () => attempt,
    // Runs once: a second call gets the first's promise.
    stop: () => {
      stopping ??= (async () => {
        state.stopped = true;
        await attempt.catch(() => undefined);
        // Not graceful: a sweep cut short leaves its committed batches and the next tick goes
        // on, so a stop need not wait for one (the process has a few seconds, ADR 0087).
        await boss?.stop({ graceful: false }).catch(() => undefined);
      })();
      return stopping;
    },
  };
}
