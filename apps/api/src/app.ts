import { endpoints } from '@repo/contracts';
import type { Endpoint } from '@repo/contracts';
import { Hono } from 'hono';
import { nobody } from './http/access.ts';
import type { ResolvePrincipal } from './http/access.ts';
import { handleError, handleNotFound } from './http/problem.ts';
import { assignRequestId } from './http/request-id.ts';
import { mountEndpoints } from './http/route.ts';
import type { Handlers } from './http/route.ts';
import { requestLog, silentLogger } from './observability/log.ts';
import type { Logger } from './observability/log.ts';
import { noReporter } from './observability/reporter.ts';
import type { ErrorReporter } from './observability/reporter.ts';

export interface ApiEnv {
  Variables: { requestId: string; endpoint?: string };
}

/** What the app is built from. Each field arrives with the task that first reads it. */
export interface AppDeps {
  readonly now: () => number; // epoch ms; default Date.now
  readonly logger: Logger; // default silentLogger
  readonly reporter: ErrorReporter; // default noReporter
  readonly resolvePrincipal: ResolvePrincipal; // default nobody, until BE-03 reads a session
}

export interface AppOptions extends Partial<AppDeps> {
  /** The commit the image was built from, or `unknown`. */
  readonly commit: string;
}

/** The pipeline over a registry, with every dependency given and no `/health`: what tests build. */
export function buildApp<R extends Record<string, Endpoint>>(
  deps: AppDeps,
  registry: R,
  handlers: Handlers<R>,
): Hono<ApiEnv> {
  return withPipeline(new Hono<ApiEnv>(), deps, registry, handlers);
}

/** No endpoint has a handler yet: each answers 404 once its access check passes (ADR 0085). */
const handlers: Handlers<typeof endpoints> = {};

/** The API's Hono app. BE-01 mounts the routes of the contracts registry beside `/health`. */
export function createApp({ commit, ...options }: AppOptions): Hono<ApiEnv> {
  const app = new Hono<ApiEnv>();

  // An operations probe for the platform, outside the contracts registry and OpenAPI (ADR 0079).
  // Liveness only: a database blip must not take every machine out of rotation at once.
  // Registered before the middleware, so nothing else wraps it.
  app.get('/health', (c) => {
    c.header('Cache-Control', 'no-store');
    return c.json({ status: 'ok', commit });
  });

  const deps: AppDeps = {
    now: options.now ?? Date.now,
    logger: options.logger ?? silentLogger,
    reporter: options.reporter ?? noReporter,
    resolvePrincipal: options.resolvePrincipal ?? nobody,
  };
  return withPipeline(app, deps, endpoints, handlers);
}

function withPipeline<R extends Record<string, Endpoint>>(
  app: Hono<ApiEnv>,
  deps: AppDeps,
  registry: R,
  handlers: Handlers<R>,
): Hono<ApiEnv> {
  app.use('*', assignRequestId);
  app.use('*', requestLog(deps));
  mountEndpoints(app, registry, handlers, deps);
  app.notFound(handleNotFound);
  app.onError(handleError(deps));
  return app;
}
