/**
 * The SQLSTATE of an error the server sent, or `undefined` for anything else. pg sets
 * `severity` only on a server's error, so that is what tells its five-character `code` apart
 * from a Node code such as `EPIPE` (CS-26: a code is safe to log, a message is not).
 */
export function serverSqlstate(error: unknown): string | undefined {
  const { code, severity } = (error ?? {}) as { code?: unknown; severity?: unknown };
  return typeof severity === 'string' && typeof code === 'string' ? code : undefined;
}
