// Every endpoint of the registry is mounted through one chain, built from its own data (ADR
// 0085). A handler takes parsed input and returns a body; it never builds a response, so no
// route can skip the request id, the caching rule or the problem format.
import { headerNames } from '@repo/contracts';
import type { BodyOf, Caching, Endpoint, ParamsOf, QueryOf, ResponseOf } from '@repo/contracts';
import type { Context, Hono } from 'hono';
import type { ApiEnv, AppDeps } from '../app.ts';
import { isKnownAccess, refusalFor, withoutBody } from './access.ts';
import type { Principal } from './access.ts';
import { etagHeader, matchesIfNoneMatch } from './etag.ts';
import { ApiError } from './problem.ts';
import {
  checkBodyHeaders,
  readBody,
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
  for (const name of Object.keys(registry) as (keyof R)[]) {
    mountEndpoint(app, registry[name], handlers[name], deps);
  }
}

function mountEndpoint<E extends Endpoint>(
  app: Hono<ApiEnv>,
  endpoint: E,
  handler: Handler<E> | undefined,
  deps: AppDeps,
): void {
  // An access level this code doesn't know would have no rule to apply: refuse to serve it at all.
  if (!isKnownAccess(endpoint.access)) {
    throw new Error(`${endpoint.id} declares an access level this code does not know.`);
  }
  app.on(endpoint.method, endpoint.path, async (c) => {
    // Named before any check can refuse, so a refused request's log line still names it.
    c.set('endpoint', endpoint.id);
    // ADR 0085's order: who is calling, the rate limit and the access check, then the handler
    // and its input, the body last, so it is read only once its caller is counted and allowed.
    // Each check refuses by throwing.
    const principal = await deps.resolvePrincipal(withoutBody(c.req.raw));
    // RATE LIMIT GOES HERE (ADR 0086): after who is calling, so a player is counted as a player,
    // and before the access check, so that guessing at credentials is counted. Not built yet.
    const refusal = refusalFor(endpoint.access, principal);
    if (refusal !== null) throw new ApiError(refusal);
    if (handler === undefined) throw new ApiError('not_found');
    if (endpoint.body !== null) checkBodyHeaders(c.req.raw.headers, DEFAULT_MAX_BODY_BYTES);
    const idempotencyKey = readIdempotencyKey(endpoint, c.req.raw.headers);
    const params = readParams(endpoint, c.req.param());
    const query = readQuery(endpoint, new URL(c.req.url));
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

/** The `Cache-Control` of each caching rule (ADR 0085). */
const cacheControl: Readonly<Record<Caching, string>> = {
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
