import { randomBytes } from 'node:crypto';
import type { MiddlewareHandler } from 'hono';
import type { ApiEnv } from '../app.ts';

/** `req_` and 32 hexadecimal characters (ADR 0064, 0066). */
export function newRequestId(): string {
  return `req_${randomBytes(16).toString('hex')}`;
}

/**
 * Names the request and returns the name as `X-Request-Id`, on every answer including problems.
 * An incoming `X-Request-Id` is ignored: a caller should not choose what our logs say (ADR 0087).
 */
export const assignRequestId: MiddlewareHandler<ApiEnv> = async (c, next) => {
  const id = newRequestId();
  c.set('requestId', id);
  await next();
  c.header('X-Request-Id', id);
};
