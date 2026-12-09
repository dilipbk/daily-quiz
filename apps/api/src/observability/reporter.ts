// Unexpected errors go to an error reporter of our own, which Sentry sits behind (ADR 0087).
// Off is the default: nothing leaves the process until SENTRY_DSN is set.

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
