import { endpoints } from '@repo/contracts';
import { adminEndpoints } from '@repo/contracts/admin';
import type { Endpoint } from '@repo/contracts';
import { Hono } from 'hono';
import { mountAuthRoutes } from './auth-routes.ts';
import { mountConsole } from './console.ts';
import { createConfigService, defaultConfigValues } from './config/index.ts';
import { contentHandlers, type PublishDeps } from './content/index.ts';
import type { ConfigValues } from './config/index.ts';
import { createIdentityService, type IdentityDeps } from './identity/index.ts';
import type { SweepDeps } from './db/sweep.ts';
import { nobody } from './http/access.ts';
import type { ResolvePrincipal } from './http/access.ts';
import { handleError, normaliseThrows } from './http/problem.ts';
import { assignRequestId } from './http/request-id.ts';
import { handleUnmatched, mountEndpoints, refuseAdapterRefusals } from './http/route.ts';
import type { Handlers } from './http/route.ts';
import { requestLog } from './http/request-log.ts';
import { silentLogger } from './observability/log.ts';
import type { Logger } from './observability/log.ts';
import { noReporter } from './observability/reporter.ts';
import type { ErrorReporter } from './observability/reporter.ts';
import { mountOpenApi } from './openapi.ts';
import { checkRateLimit, limiterOf } from './rate-limit/limiter.ts';
import { createMemoryStore } from './rate-limit/store.ts';
import type { RateLimitStore } from './rate-limit/store.ts';
import { handlersOf } from './routes.ts';
import { createStaffService, staffHandlers, type StaffDeps } from './staff/index.ts';

export interface ApiEnv {
  Variables: { requestId: string; endpoint?: string };
}

/**
 * What the app is built from. Each field arrives with the task that first reads it, with its
 * default in `defaultDeps`.
 */
export interface AppDeps {
  readonly now: () => number; // epoch ms
  readonly monotonicNow: () => number; // ms on a clock that never steps back, for durations
  readonly logger: Logger;
  readonly reporter: ErrorReporter;
  readonly resolvePrincipal: ResolvePrincipal;
  readonly rateLimitStore: RateLimitStore;
  readonly clientIpHeader: string | undefined;
  /** Given work that no answer waits for, so that a test can. It never rejects. */
  readonly background: (work: Promise<void>) => void;
}

/**
 * Every dependency's default: what `createApp` uses for one it isn't given, and what the tests
 * build on, so a new dependency is added here once.
 */
export function defaultDeps(): AppDeps {
  return {
    now: Date.now,
    monotonicNow: () => performance.now(),
    logger: silentLogger,
    reporter: noReporter,
    resolvePrincipal: nobody,
    rateLimitStore: createMemoryStore(), // the tests' default; main.ts wires Postgres's (ADR 0094)
    clientIpHeader: undefined, // none: the socket's address (ADR 0086)
    background: () => undefined,
  };
}

export interface AppOptions extends Partial<AppDeps> {
  /** The commit the image was built from, or `unknown`. */
  readonly commit: string;
  /** What `GET /config` serves; default the constants of ADR 0088. */
  readonly configValues?: ConfigValues;
  /** The database and Better Auth; without them the identity endpoints answer 404. */
  readonly identity?: Omit<IdentityDeps, 'limitDevice' | keyof SweepDeps>;
  /**
   * The admin role's database, the console's origin and where a publish puts media (ADR 0111);
   * without them every admin endpoint answers 404.
   */
  readonly admin?: Pick<StaffDeps, 'db' | 'origin' | 'ready'> & Omit<PublishDeps, 'db'>;
}

/** The pipeline over a registry, with every dependency given and no `/health`: what tests build. */
export function buildApp<R extends Record<string, Endpoint>>(
  deps: AppDeps,
  registry: R,
  handlers: Handlers<R>,
): Hono<ApiEnv> {
  return withPipeline(new Hono<ApiEnv>(), deps, registry, handlers);
}

/**
 * The API's Hono app. BE-01 mounts the routes of the contracts registry beside `/health` and
 * `/openapi.json`. Throws `ConfigError` for config values the contract refuses, and the
 * generator's error for a registry it can't describe, before anything is served (ADR 0085, 0088).
 */
export function createApp({
  commit,
  configValues = defaultConfigValues,
  identity: identityDeps,
  admin: adminDeps,
  ...options
}: AppOptions): Hono<ApiEnv> {
  const config = createConfigService(configValues);
  const app = new Hono<ApiEnv>();

  // An operations probe for the platform, outside the contracts registry and OpenAPI (ADR 0079).
  // Liveness only: a database blip must not take every machine out of rotation at once.
  // Registered before the middleware, so nothing else wraps it.
  app.get('/health', (c) => {
    c.header('Cache-Control', 'no-store');
    return c.json({ status: 'ok', commit });
  });

  const base: AppDeps = { ...defaultDeps(), ...definedOnly(options) };
  const identity =
    identityDeps &&
    createIdentityService({
      ...identityDeps,
      logger: base.logger,
      background: base.background,
      limitDevice: (deviceId) =>
        checkRateLimit(limiterOf(base), 'auth.guest', { kind: 'device', id: deviceId }),
    });
  const staff =
    adminDeps &&
    createStaffService({
      ...adminDeps,
      now: base.now,
      logger: base.logger,
      background: base.background,
    });
  const deps: AppDeps =
    identity && options.resolvePrincipal === undefined
      ? { ...base, resolvePrincipal: identity.principalOf }
      : base;
  withPipeline(
    app,
    deps,
    endpoints,
    handlersOf({ config, identity, db: identityDeps?.db, logger: base.logger }),
  );
  if (staff !== undefined && adminDeps !== undefined) {
    mountEndpoints(
      app,
      adminEndpoints,
      { ...staffHandlers(staff), ...contentHandlers(adminDeps) },
      // Each registry has its own resolver, so a staff session is read on an admin endpoint and
      // nowhere else, and a player's token never on one (ADR 0111).
      { ...deps, resolvePrincipal: staff.principalOf },
    );
    mountConsole(app);
  }
  if (identity) mountAuthRoutes(app, deps, identity.authHandler);
  // Outside the registry it describes, and after the middleware, so unlike `/health` it has a
  // request id, a log line, the rate limit and the problem handler (ADR 0085).
  mountOpenApi(app, deps);
  return app;
}

/** Leaves out options given as `undefined`, so each keeps its default, as `??` would. */
function definedOnly<T extends object>(options: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(options).filter(([, value]) => value !== undefined),
  ) as Partial<T>;
}

function withPipeline<R extends Record<string, Endpoint>>(
  app: Hono<ApiEnv>,
  deps: AppDeps,
  registry: R,
  handlers: Handlers<R>,
): Hono<ApiEnv> {
  app.use('*', assignRequestId);
  app.use('*', requestLog(deps));
  app.use('*', normaliseThrows);
  app.use('*', refuseAdapterRefusals(deps));
  mountEndpoints(app, registry, handlers, deps);
  app.notFound(handleUnmatched(deps));
  app.onError(handleError(deps));
  return app;
}
