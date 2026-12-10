import { createHash } from 'node:crypto';
import { endpointList, sharedSchemas } from '@repo/contracts';
import { generateOpenApi } from '@repo/contracts/openapi';
import type { OpenApiDocument } from '@repo/contracts/openapi';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.ts';
import type { AppOptions } from '../src/app.ts';
import type { ResolvePrincipal } from '../src/http/access.ts';
import { createLogger } from '../src/observability/log.ts';
import type { RateLimitStore } from '../src/rate-limit/store.ts';
import { NOW, problemIn } from './support.ts';

const ADDRESS_MAX = 300;
const REQUEST_ID = /^req_[0-9a-f]{32}$/;

/** The document's `info`. The brand name is DS-01's (ADR 0077). */
const info = {
  title: 'Quiz API',
  version: '0.0.0',
  description: 'Generated from packages/contracts.',
};

/** The real app, as `main.ts` builds it, on a fixed clock. */
function openApiApp(options: Partial<AppOptions> = {}) {
  return createApp({ commit: 'abc1234', now: () => NOW, ...options });
}

/** What @hono/node-server gives a request beside it: the socket it came in on. */
function from(address: string) {
  return { incoming: { socket: { remoteAddress: address } } };
}

async function documentOf(response: Response): Promise<OpenApiDocument> {
  expect(response.status).toBe(200);
  expect(response.headers.get('content-type')).toMatch(/^application\/json/);
  return (await response.json()) as OpenApiDocument;
}

/** A registry path as OpenAPI writes it: `/quizzes/:quizId` is `/quizzes/{quizId}`. */
function openApiPath(path: string): string {
  return path.replace(/:(\w+)/g, '{$1}');
}

/** Sends `count` requests one after another and returns their statuses. */
async function statusesOf(count: number, send: () => Promise<Response>): Promise<number[]> {
  const statuses: number[] = [];
  for (let index = 0; index < count; index += 1) statuses.push((await send()).status);
  return statuses;
}

function all(count: number, status: number): number[] {
  return Array.from({ length: count }, () => status);
}

// The document that describes the registry, served outside it (ADR 0085, roadmap §7).
describe('GET /openapi.json (ADR 0023, 0085)', () => {
  it('GET /openapi.json equals generateOpenApi({ endpoints: endpointList, schemas: sharedSchemas, info })', async () => {
    const document = await documentOf(await openApiApp().request('/openapi.json'));

    const expected: unknown = JSON.parse(
      JSON.stringify(generateOpenApi({ endpoints: endpointList, schemas: sharedSchemas, info })),
    );
    expect(document).toStrictEqual(expected);
  });

  it('it says openapi 3.1.2 and holds every registry path and method', async () => {
    const document = await documentOf(await openApiApp().request('/openapi.json'));

    expect(document.openapi).toBe('3.1.2');
    expect(document.info).toStrictEqual(info);
    const operations = Object.entries(document.paths).flatMap(([path, byMethod]) =>
      Object.keys(byMethod).map((method) => `${method.toUpperCase()} ${path}`),
    );
    const registry = endpointList.map(
      (endpoint) => `${endpoint.method} ${openApiPath(endpoint.path)}`,
    );
    expect(registry).toHaveLength(12);
    expect(operations.sort()).toEqual(registry.sort());
  });

  it('it holds neither /health nor itself', async () => {
    const document = await documentOf(await openApiApp().request('/openapi.json'));

    const paths = Object.keys(document.paths);
    expect(paths).not.toContain('/health');
    expect(paths).not.toContain('/openapi.json');
  });

  it('it carries a strong ETag and answers 304 to it', async () => {
    const app = openApiApp();
    const first = await app.request('/openapi.json');
    const text = await first.text();
    const etag = first.headers.get('etag') ?? '';

    expect(first.status).toBe(200);
    // Strong, and the hash of the bytes served, so it changes exactly when they do.
    const digest = createHash('sha256').update(text).digest('hex').slice(0, 32);
    expect(etag).toBe(`"openapi-${digest}"`);
    expect(first.headers.get('cache-control')).toBe('no-cache');

    // The tag echoed, compared weakly as If-None-Match requires, in a list, and `*`.
    for (const ifNoneMatch of [etag, `W/${etag}`, `"openapi-stale", ${etag}`, '*']) {
      const response = await app.request('/openapi.json', {
        headers: { 'If-None-Match': ifNoneMatch },
      });

      expect(response.status, ifNoneMatch).toBe(304);
      expect(await response.text(), ifNoneMatch).toBe('');
      expect(response.headers.get('etag'), ifNoneMatch).toBe(etag);
      expect(response.headers.get('cache-control'), ifNoneMatch).toBe('no-cache');
    }
    const head = await app.request('/openapi.json', {
      method: 'HEAD',
      headers: { 'If-None-Match': etag },
    });
    expect(head.status).toBe(304);

    // Another tag gets the same bytes again, and so does a second app on the same contracts.
    const stale = await app.request('/openapi.json', {
      headers: { 'If-None-Match': '"openapi-00000000000000000000000000000000"' },
    });
    expect(stale.status).toBe(200);
    expect(await stale.text()).toBe(text);
    const second = await openApiApp().request('/openapi.json');
    expect(second.headers.get('etag')).toBe(etag);
    expect(await second.text()).toBe(text);
  });

  it('HEAD /openapi.json answers 200 with no body, and the headers of GET', async () => {
    const app = openApiApp();
    const get = await app.request('/openapi.json');

    const response = await app.request('/openapi.json', { method: 'HEAD' });

    expect(response.status).toBe(200);
    expect(await response.text()).toBe('');
    expect(response.headers.get('etag')).toMatch(/^"openapi-[0-9a-f]{32}"$/);
    expect(response.headers.get('etag')).toBe(get.headers.get('etag'));
    expect(response.headers.get('cache-control')).toBe('no-cache');
    expect(response.headers.get('content-type')).toBe(get.headers.get('content-type'));
    expect(response.headers.get('content-type')).toMatch(/^application\/json/);
  });

  it("it is limited like any route, by the caller's address", async () => {
    const app = openApiApp();
    const get = (path: string, address: string) =>
      Promise.resolve(app.request(path, {}, from(address)));
    const half = ADDRESS_MAX / 2;

    // One bucket with the registry's routes.
    expect(await statusesOf(half, () => get('/openapi.json', '203.0.113.1'))).toEqual(
      all(half, 200),
    );
    expect(await statusesOf(half, () => get('/config', '203.0.113.1'))).toEqual(all(half, 200));
    const refused = await get('/openapi.json', '203.0.113.1');

    expect(refused.status).toBe(429);
    expect(refused.headers.get('retry-after')).toBe('60');
    expect(refused.headers.get('cache-control')).toBe('no-store');
    expect(refused.headers.get('etag')).toBeNull();
    expect((await problemIn(refused)).code).toBe('rate_limited');
    expect((await get('/openapi.json', '203.0.113.2')).status).toBe(200);

    // Counted by address even for a caller who would be a player: a player is held to 120.
    const everyonePlays: ResolvePrincipal = () =>
      Promise.resolve({ kind: 'player', playerId: 'player_1' });
    const players = openApiApp({ resolvePrincipal: everyonePlays });
    const asPlayer = () =>
      Promise.resolve(
        players.request(
          '/openapi.json',
          { headers: { Authorization: 'Bearer player_1' } },
          from('203.0.113.3'),
        ),
      );
    expect(await statusesOf(ADDRESS_MAX, asPlayer)).toEqual(all(ADDRESS_MAX, 200));
    expect((await asPlayer()).status).toBe(429);
  });

  it('it carries X-Request-Id', async () => {
    const app = openApiApp();
    const ok = await app.request('/openapi.json');
    const notModified = await app.request('/openapi.json', {
      headers: { 'If-None-Match': ok.headers.get('etag') ?? '' },
    });
    // A store that finds every caller over the limit.
    const full: RateLimitStore = {
      hit: (_key, windowMs, nowMs) =>
        Promise.resolve({ count: ADDRESS_MAX + 1, resetAtMs: nowMs + windowMs }),
    };
    const refused = await openApiApp({ rateLimitStore: full }).request('/openapi.json');

    const ids = [ok, notModified, refused].map((response) => response.headers.get('x-request-id'));
    expect([ok.status, notModified.status, refused.status]).toEqual([200, 304, 429]);
    for (const id of ids) expect(id).toMatch(REQUEST_ID);
    expect(new Set(ids).size).toBe(3);
    expect((await problemIn(refused)).requestId).toBe(ids[2]);
  });

  it('its log line names it openapi and holds no address', async () => {
    const lines: string[] = [];
    const logger = createLogger(
      (line) => {
        lines.push(line);
      },
      () => NOW,
    );

    await openApiApp({ logger }).request('/openapi.json', {}, from('203.0.113.9'));

    expect(lines.map((line) => JSON.parse(line) as unknown)).toStrictEqual([
      {
        time: new Date(NOW).toISOString(),
        level: 'info',
        msg: 'request',
        requestId: expect.stringMatching(REQUEST_ID) as unknown,
        endpoint: 'openapi',
        method: 'GET',
        status: 200,
        durationMs: 0,
      },
    ]);
    expect(lines.join('\n')).not.toContain('203.0.113.9');
  });
});
