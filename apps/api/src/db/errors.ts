/**
 * The SQLSTATE of an error the server sent, or `undefined` for anything else. pg sets
 * `severity` only on a server's error, so that is what tells its five-character `code` apart
 * from a Node code such as `EPIPE` (CS-26: a code is safe to log, a message is not). Drizzle
 * wraps pg's error in one of its own, with pg's as its `cause`, so the cause is read as well.
 */
export function serverSqlstate(error: unknown): string | undefined {
  const { code, severity, cause } = (error ?? {}) as {
    code?: unknown;
    severity?: unknown;
    cause?: unknown;
  };
  if (typeof severity === 'string' && typeof code === 'string') return code;
  return error instanceof Error && cause instanceof Error ? serverSqlstate(cause) : undefined;
}
