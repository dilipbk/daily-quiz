// Logs are JSON lines without personal data (roadmap §7, ADR 0087): never an address, a query
// string, a header value or an error's message.
import type { MiddlewareHandler } from 'hono';
import type { ApiEnv } from '../app.ts';
import { isUnexpected } from '../http/problem.ts';

export type LogFields = Readonly<Record<string, string | number | boolean | undefined>>;

export interface Logger {
  info(msg: string, fields?: LogFields): void;
  warn(msg: string, fields?: LogFields): void;
  error(msg: string, fields?: LogFields): void;
}

/** One JSON line per call: `time` (ISO 8601 from `now`), `level`, `msg`, then the fields. */
export function createLogger(write: (line: string) => void, now: () => number): Logger {
  const line = (level: 'info' | 'warn' | 'error', msg: string, fields?: LogFields): void => {
    const head = { time: new Date(now()).toISOString(), level, msg };
    // `head` twice: its keys come first, and its values win over a field of the same name.
    // JSON.stringify leaves out an undefined field and escapes every newline.
    write(JSON.stringify({ ...head, ...fields, ...head }));
  };
  return {
    info: (msg, fields) => {
      line('info', msg, fields);
    },
    warn: (msg, fields) => {
      line('warn', msg, fields);
    },
    error: (msg, fields) => {
      line('error', msg, fields);
    },
  };
}

/** Writes nothing: the default for tests and for an app built without a logger. */
export const silentLogger: Logger = {
  info: () => undefined,
  warn: () => undefined,
  error: () => undefined,
};

/**
 * One line per request, written when the answer is ready (ADR 0087). The path, the query string
 * and the headers are never read. A request that ended in an unexpected error is logged at
 * level `error` with the error's name; its message can quote a row, so it is never logged.
 */
export function requestLog(deps: { logger: Logger; now: () => number }): MiddlewareHandler<ApiEnv> {
  return async (c, next) => {
    const started = deps.now();
    await next();
    const fields = {
      requestId: c.get('requestId'),
      endpoint: c.get('endpoint') ?? 'none',
      method: c.req.method,
      status: c.res.status,
      durationMs: deps.now() - started,
    };
    // Hono keeps the error the handlers threw, after `onError` has answered it.
    if (c.error !== undefined && isUnexpected(c.error)) {
      deps.logger.error('request', { ...fields, error: c.error.name });
    } else {
      deps.logger.info('request', fields);
    }
  };
}
