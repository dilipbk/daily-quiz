import type { Hono } from 'hono';
import type { ApiEnv, AppDeps } from './app.ts';
import { clientAddressOf } from './http/client-address.ts';
import { ApiError } from './http/problem.ts';
import { checkTarget, readTarget } from './http/validate.ts';
import { callerOf, checkRateLimit, limiterOf } from './rate-limit/limiter.ts';

/** The limiter's and the log's name for Better Auth's routes. */
const AUTH_ROUTES = 'auth.library';

/** Better Auth's routes we serve; every other path under its base answers 404 (ADR 0107). */
const SERVED: readonly string[] = ['GET /api/auth/get-session'];

/**
 * Better Auth's own routes, outside the registry as `/openapi.json` is: after the middleware, so
 * each has a request id, a log line, the rate limit and the problem handler.
 */
export function mountAuthRoutes(
  app: Hono<ApiEnv>,
  deps: AppDeps,
  handler: (request: Request) => Promise<Response>,
): void {
  const limiter = limiterOf(deps);
  app.all('/api/auth/*', async (c) => {
    c.set('endpoint', AUTH_ROUTES);
    await checkRateLimit(
      limiter,
      AUTH_ROUTES,
      callerOf(null, clientAddressOf(c, deps.clientIpHeader)),
    );
    const url = readTarget(c.req.url);
    checkTarget(url);
    if (!SERVED.includes(`${c.req.method} ${url.pathname}`)) throw new ApiError('not_found');
    const response = await handler(c.req.raw);
    response.headers.set('Cache-Control', 'no-store');
    return response;
  });
}
