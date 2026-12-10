// The OpenAPI document (ADR 0023), served outside the registry it describes: roadmap §7's second
// exception to contracts first, after `/health` (ADR 0085). Unlike `/health`, it passes through
// the request id, the log line, the rate limit and the problem handler.
import { createHash } from 'node:crypto';
import { endpointList, headerNames, sharedSchemas } from '@repo/contracts';
import { generateOpenApi } from '@repo/contracts/openapi';
import type { OpenApiDocument } from '@repo/contracts/openapi';
import type { Hono } from 'hono';
import type { ApiEnv, AppDeps } from './app.ts';
import { clientAddressOf } from './http/client-address.ts';
import { etagHeader, matchesIfNoneMatch } from './http/etag.ts';
import { cacheControl } from './http/route.ts';
import { readTarget } from './http/validate.ts';
import { callerOf, checkRateLimit, limiterOf } from './rate-limit/limiter.ts';

/** The document's name in its log line and to the limiter; it has no registry id. */
const OPENAPI = 'openapi';

/** The brand name is DS-01's (ADR 0077). */
const openApiInfo: OpenApiDocument['info'] = {
  title: 'Quiz API',
  version: '0.0.0',
  description: 'Generated from packages/contracts.',
};

/**
 * Mounts `GET /openapi.json`. The document is generated and written out once, here, so a registry
 * the generator refuses stops the app at start, and the strong ETag is the hash of the very bytes
 * every answer carries.
 */
export function mountOpenApi(app: Hono<ApiEnv>, deps: AppDeps): void {
  const text = JSON.stringify(
    generateOpenApi({ endpoints: endpointList, schemas: sharedSchemas, info: openApiInfo }),
  );
  const tag = `openapi-${createHash('sha256').update(text).digest('hex').slice(0, 32)}`;
  const etag = etagHeader(tag, 'strong');
  const limiter = limiterOf(deps);

  app.get('/openapi.json', async (c) => {
    c.set('endpoint', OPENAPI);
    // A public tooling document: counted by the caller's address, as a path that matches no
    // route is, with no principal to resolve (ADR 0086).
    const address = clientAddressOf(c, deps.clientIpHeader);
    await checkRateLimit(limiter, OPENAPI, callerOf(null, address));
    // Read only to refuse one that doesn't parse, as every route does.
    readTarget(c.req.url);
    c.header('Cache-Control', cacheControl.etag);
    c.header(headerNames.etag, etag);
    // Hono answers HEAD from this GET route, and 304 is for both (RFC 9110 §13.1.2).
    if (matchesIfNoneMatch(c.req.header(headerNames.ifNoneMatch), tag)) return c.body(null, 304);
    c.header('Content-Type', 'application/json');
    return c.body(text, 200);
  });
}
