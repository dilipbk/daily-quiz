// Unexpected errors go to an error reporter of our own, which Sentry sits behind (ADR 0087).
// Off is the default: nothing leaves the process until SENTRY_DSN is set.
import type { SentrySettings } from '../env.ts';

/** Where an error happened. Never a header, the body, the query string or the address. */
export interface ErrorContext {
  readonly requestId?: string;
  readonly endpoint?: string;
  readonly method?: string;
}

export interface ErrorReporter {
  /** Whether reported errors leave the process. */
  readonly enabled: boolean;
  report(error: unknown, context: ErrorContext): void;
  /** Sends what is queued, waiting at most `timeoutMs`. */
  close(timeoutMs: number): Promise<void>;
}

/** Reports nothing. */
export const noReporter: ErrorReporter = {
  enabled: false,
  report: () => undefined,
  close: () => Promise.resolve(),
};

/**
 * How long the reporter may send what it holds when the API stops: after the server's stop
 * (`SHUTDOWN_DEADLINE_MS`) and inside Fly's 5 s `kill_timeout` (ADR 0087).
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
  return createSentryReporter({ ...settings, release, processErrors: true });
}
