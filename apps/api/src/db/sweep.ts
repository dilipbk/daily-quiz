import type { Logger } from '../observability/log.ts';
import { errorLogFields } from './errors.ts';

// Expired auth and staff sessions are deleted as people sign in, not on a timer (ADR 0141).

/** The most expired rows one sign-in deletes. It adds one, so a backlog shrinks. */
export const SIGN_IN_SWEEP_ROWS = 100;

export interface SweepDeps {
  readonly logger: Logger;
  /** Given work that no answer waits for. It never rejects. */
  readonly background: (work: Promise<void>) => void;
}

/**
 * Starts `sweep` and never waits for it. One runs at a time, so a slow one holds one connection of
 * the pool that sign-ins need, and no more. A failed one is a log line.
 */
export function createSweep(
  { logger, background }: SweepDeps,
  sweep: () => Promise<void>,
): () => void {
  let running = false;
  return () => {
    if (running) return;
    running = true;
    background(
      sweep()
        .catch((error: unknown) => {
          logger.warn('sign-in sweep failed', { ...errorLogFields(error) });
        })
        // A logger that throws must not leave a rejection that nothing handles.
        .catch(() => undefined)
        .finally(() => {
          running = false;
        }),
    );
  };
}
