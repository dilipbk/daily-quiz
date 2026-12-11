// Unexpected errors go to an error reporter of our own, which Sentry sits behind (ADR 0087).
// Off is the default: nothing leaves the process until SENTRY_DSN is set.
import type { SentrySettings } from '../env.ts';

/** Where an error happened. Never a header, the body, the query string or the address. */
export interface ErrorContext {
  readonly requestId?: string;
  readonly endpoint?: string;
  readonly method?: string;
}

/** How a crash reached the process: the `process` event that carried it. */
export type CrashOrigin = 'uncaughtException' | 'unhandledRejection';

export interface ErrorReporter {
  /** Whether reported errors leave the process. */
  readonly enabled: boolean;
  report(error: unknown, context: ErrorContext): void;
  /** Reports a crash, which the process does not survive: fatal, and handled by nothing. */
  reportCrash(thrown: unknown, origin: CrashOrigin): void;
  /** Sends what is queued, waiting at most `timeoutMs`. */
  close(timeoutMs: number): Promise<void>;
}

/** Reports nothing. */
export const noReporter: ErrorReporter = {
  enabled: false,
  report: () => undefined,
  reportCrash: () => undefined,
  close: () => Promise.resolve(),
};

/**
 * How long the reporter may send what it holds when the API stops: after the server's stop
 * (`SHUTDOWN_DEADLINE_MS`), while the pools close beside it (`src/exit.ts`), so the whole stop
 * takes at most 4.5 s, inside Fly's 5 s `kill_timeout` (ADR 0087).
 */
export const REPORTER_CLOSE_MS = 500;

/**
 * The reporter `main.ts` runs with. Without settings it is `noReporter` and `load` is never
 * called, so the Sentry SDK is not even imported: nothing is patched, opened or sent (ADR 0087).
 */
export async function loadReporter(
  settings: SentrySettings | null,
  release: string,
  load: () => Promise<typeof import('./sentry.ts')> = () => import('./sentry.ts'),
): Promise<ErrorReporter> {
  if (settings === null) return noReporter;
  const { createSentryReporter } = await load();
  return createSentryReporter({ ...settings, release });
}
