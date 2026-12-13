// Every endpoint of the registry is mounted through one chain, built from its own data (ADR
// 0085). A handler takes parsed input and returns a body; it never builds a response, so no
// route can skip the request id, the caching rule or the problem format.
import { headerNames } from '@repo/contracts';
import type { BodyOf, Caching, Endpoint, ParamsOf, QueryOf, ResponseOf } from '@repo/contracts';
import type { Context, Hono, MiddlewareHandler, NotFoundHandler } from 'hono';
import type { ApiEnv, AppDeps } from '../app.ts';
import { callerOf, checkRateLimit, limiterOf } from '../rate-limit/limiter.ts';
import type { LimiterDeps } from '../rate-limit/limiter.ts';
import { countedByAddress } from '../rate-limit/policy.ts';
import { isKnownAccess, refusalFor, withoutBody } from './access.ts';
import type { Principal } from './access.ts';
import { clientAddressOf } from './client-address.ts';
import { etagHeader, matchesIfNoneMatch } from './etag.ts';
import { wasRefusedByAdapter } from './refused-target.ts';
import { ApiError, problemResponse } from './problem.ts';
import {
  checkBodyHeaders,
  checkTarget,
  invalidTarget,
  readBody,
  readTarget,
  readIdempotencyKey,
  readParams,
  readQuery,
} from './validate.ts';

/** The body cap of every endpoint that takes one (ADR 0085). */
export const DEFAULT_MAX_BODY_BYTES = 65_536;

export interface HandlerInput<E extends Endpoint> {
  readonly params: ParamsOf<E>;
  readonly query: QueryOf<E>;
  readonly body: BodyOf<E>;
  readonly principal: Principal | null;
  readonly idempotencyKey: string | undefined;
  /** The app's clock when the request reached its handler, in epoch ms. */
  readonly nowMs: number;
}

export interface HandlerResult<E extends Endpoint> {
  readonly body: ResponseOf<E>;
  /** The version of `body`, for an endpoint whose caching rule sends an `ETag`. */
  readonly tag?: string;
  /** A `Set-Cookie` value: the staff session's, set or cleared (ADR 0111). */
  readonly cookie?: string;
}

export type Handler<E extends Endpoint> = (
  input: HandlerInput<E>,
) => HandlerResult<E> | Promise<HandlerResult<E>>;

/** Handlers by registry name. One left out answers 404, after its endpoint's checks. */
export type Handlers<R extends Record<string, Endpoint>> = {
  readonly [K in keyof R]?: Handler<R[K]>;
};

export function mountEndpoints<R extends Record<string, Endpoint>>(
  app: Hono<ApiEnv>,
  registry: R,
  handlers: Handlers<R>,
  deps: AppDeps,
): void {
  const limiter = limiterOf(deps);
  for (const name of Object.keys(registry) as (keyof R)[]) {
    mountEndpoint(app, registry[name], handlers[name], deps, limiter);
  }
}

function mountEndpoint<E extends Endpoint>(
  app: Hono<ApiEnv>,
  endpoint: E,
  handler: Handler<E> | undefined,
  deps: AppDeps,
  limiter: LimiterDeps,
): void {
  // An access level this code doesn't know would have no rule to apply: refuse to serve it at all.
  if (!isKnownAccess(endpoint.access)) {
    throw new Error(`${endpoint.id} declares an access level this code does not know.`);
  }
  app.on(endpoint.method, endpoint.path, async (c) => {
    // Named before any check can refuse, so a refused request's log line still names it.
    c.set('endpoint', endpoint.id);
    // ADR 0085's order: the target parsed, who is calling, the rate limit, the target's check and
    // the access check, then the handler and its input, the body last, so it is read only once
    // its caller is counted and allowed. Each check refuses by throwing.
    const address = clientAddressOf(c, deps.clientIpHeader);
    let url: URL;
    let principal: Principal | null;
    try {
      url = readTarget(c.req.url);
      principal = await deps.resolvePrincipal(withoutBody(c.req.raw, url));
    } catch (error) {
      // A request that fails before its caller is known, on its target or in the resolver, is
      // still counted, by its address, so a refusal or a fault any request can set off is not
      // repeated, or reported, without limit: past the limit the 429 wins.
      await checkRateLimit(limiter, endpoint.id, callerOf(null, address));
      throw error;
    }
    // After who is calling, so a player is counted as a player, and before the access check, so
    // that guessing at credentials is counted (ADR 0086).
    const counted = countedByAddress(endpoint.id) ? null : principal;
    await checkRateLimit(limiter, endpoint.id, callerOf(counted, address));
    checkTarget(url);
    const refusal = refusalFor(endpoint.access, principal);
    if (refusal !== null) throw new ApiError(refusal);
    if (handler === undefined) throw new ApiError('not_found');
    if (endpoint.body !== null) checkBodyHeaders(c.req.raw.headers, DEFAULT_MAX_BODY_BYTES);
    const idempotencyKey = readIdempotencyKey(endpoint, c.req.raw.headers);
    const params = readParams(endpoint, c.req.param());
    const query = readQuery(endpoint, url);
    const body = await readBody(endpoint, c.req.raw, DEFAULT_MAX_BODY_BYTES);

    const result = await handler({
      params,
      query,
      body,
      principal,
      idempotencyKey,
      nowMs: deps.now(),
    });
    return send(c, endpoint, result);
  });
}

/** The limiter's name for a path that matches no route. */
const UNMATCHED = 'unmatched';

/**
 * A path that matches no route is counted against the caller's address, then answers 404 (ADR
 * 0085, 0086), or 400 when its target doesn't parse. Its log line names no endpoint. A refusal is
 * answered here; anything else thrown reaches the problem handler through `normaliseThrows`.
 */
export function handleUnmatched(deps: AppDeps): NotFoundHandler<ApiEnv> {
  const limiter = limiterOf(deps);
  return async (c) => {
    try {
      const address = clientAddressOf(c, deps.clientIpHeader);
      await checkRateLimit(limiter, UNMATCHED, callerOf(null, address));
      readTarget(c.req.url);
    } catch (error) {
      if (error instanceof ApiError) return problemResponse(c, error.code, error.extras);
      throw error;
    }
    return problemResponse(c, 'not_found');
  };
}

/**
 * A request the adapter refused to build reaches the app as a stand-in (ADR 0095). It is counted
 * against the caller's address as an unmatched path, then refused as a target that doesn't parse:
 * 400, or 429 past the limit. Its log line names no endpoint. Any other request passes.
 */
export function refuseAdapterRefusals(deps: AppDeps): MiddlewareHandler<ApiEnv> {
  const limiter = limiterOf(deps);
  return async (c, next) => {
    if (!wasRefusedByAdapter(c.env)) {
      await next();
      return;
    }
    await checkRateLimit(
      limiter,
      UNMATCHED,
      callerOf(null, clientAddressOf(c, deps.clientIpHeader)),
    );
    throw invalidTarget();
  };
}

/** The `Cache-Control` of each caching rule (ADR 0085). */
export const cacheControl: Readonly<Record<Caching, string>> = {
  none: 'private, no-store',
  etag: 'no-cache',
  immutable: 'public, max-age=31536000, immutable',
};

function send<E extends Endpoint>(
  c: Context<ApiEnv>,
  endpoint: E,
  result: HandlerResult<E>,
): Response {
  const { caching } = endpoint;
  if (result.cookie !== undefined) c.header('Set-Cookie', result.cookie);
  if (caching === 'none') {
    c.header('Cache-Control', cacheControl.none);
  } else {
    // A cached endpoint whose handler gives no tag, or one that can't be quoted, is a fault: a
    // 500. Both throw before the first header is set, so the problem carries neither.
    const { tag } = result;
    if (tag === undefined) {
      throw new Error(`${endpoint.id} is cached, and its handler gave no tag.`);
    }
    const etag = etagHeader(tag, caching === 'etag' ? 'weak' : 'strong');
    c.header('Cache-Control', cacheControl[caching]);
    c.header(headerNames.etag, etag);
    // 304 is for GET, and so HEAD, only (RFC 9110 §13.1.2).
    const ifNoneMatch = c.req.header(headerNames.ifNoneMatch);
    if (endpoint.method === 'GET' && matchesIfNoneMatch(ifNoneMatch, tag)) {
      return c.body(null, 304);
    }
  }
  const { status } = endpoint.success;
  if (status === 204) return c.body(null, 204);
  return c.json(result.body, status);
}
