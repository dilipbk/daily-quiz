import type { MiddlewareHandler } from 'hono';
import type { ApiEnv } from '../app.ts';
import type { Logger } from '../observability/log.ts';
import { isUnexpected } from './problem.ts';

/**
 * One line per request, written when the answer is ready (ADR 0087). The path, the query string
 * and the headers are never read. A request that ended in an unexpected error is logged at
 * level `error` with the error's name; its message can quote a row, so it is never logged.
 * Its duration is in whole milliseconds on the monotonic clock: the wall clock can step back.
 */
export function requestLog(deps: {
  logger: Logger;
  monotonicNow: () => number;
}): MiddlewareHandler<ApiEnv> {
  return async (c, next) => {
    const started = deps.monotonicNow();
    await next();
    const fields = {
      requestId: c.get('requestId'),
      endpoint: c.get('endpoint') ?? 'none',
      method: c.req.method,
      status: c.res.status,
      durationMs: Math.round(deps.monotonicNow() - started),
    };
    // Hono keeps the error the handlers threw, after `onError` has answered it.
    if (c.error !== undefined && isUnexpected(c.error)) {
      deps.logger.error('request', { ...fields, error: c.error.name });
    } else {
      deps.logger.info('request', fields);
    }
  };
}
