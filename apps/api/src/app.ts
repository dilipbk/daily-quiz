import { Hono } from 'hono';
import { handleError, handleNotFound } from './http/problem.ts';
import { assignRequestId } from './http/request-id.ts';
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
}

export interface AppOptions extends Partial<AppDeps> {
  /** The commit the image was built from, or `unknown`. */
  readonly commit: string;
}

/** The pipeline with every dependency given and no `/health`: what tests build. */
export function buildApp(deps: AppDeps): Hono<ApiEnv> {
  return withPipeline(new Hono<ApiEnv>(), deps);
}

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

  return withPipeline(app, {
    now: options.now ?? Date.now,
    logger: options.logger ?? silentLogger,
    reporter: options.reporter ?? noReporter,
  });
}

function withPipeline(app: Hono<ApiEnv>, deps: AppDeps): Hono<ApiEnv> {
  app.use('*', assignRequestId);
  app.use('*', requestLog(deps));
  app.notFound(handleNotFound);
  app.onError(handleError(deps));
  return app;
}
