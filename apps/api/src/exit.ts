import type { Pools } from './db/pool.ts';
import { REPORTER_CLOSE_MS, type ErrorReporter } from './observability/reporter.ts';
import { within } from './within.ts';

/** How long the stop waits for the pools to close. */
export const POOLS_END_MS = 500;

/**
 * What the API does after the server has stopped and before it exits: the pools close and the
 * reporter sends what it holds, side by side, so the stop takes at most `SHUTDOWN_DEADLINE_MS`
 * and then 500 ms: 4.5 s, inside Fly's 5 s `kill_timeout` (ADR 0087). Never rejects: the
 * process exits whatever happens here. Closing a pool reports nothing (a lost connection is a
 * log line, `src/db/pool.ts`), so the reporter closing at the same time loses no report of it;
 * only a crash in that half second could go unsent, and the crash handler prints it either way.
 */
export async function closeBeforeExit(
  pools: Pick<Pools, 'end'>,
  reporter: Pick<ErrorReporter, 'close'>,
): Promise<void> {
  await Promise.allSettled([within(pools.end(), POOLS_END_MS), reporter.close(REPORTER_CLOSE_MS)]);
}
