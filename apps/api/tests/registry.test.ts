import { endpointList, endpoints } from '@repo/contracts';
import type { Endpoint } from '@repo/contracts';
import { fixtures } from '@repo/contracts/fixtures';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.ts';
import { createConfigService } from '../src/config/service.ts';
import { defaultConfigValues } from '../src/config/values.ts';
import { createLogger } from '../src/observability/log.ts';
import { handlersOf } from '../src/routes.ts';
import { NOW, problemIn } from './support.ts';

/** The endpoint's path, with each `:name` filled from its params fixture in `contracts`. */
function pathOf(endpoint: Endpoint): string {
  const fixture = fixtures.find(
    (candidate) => candidate.endpoint === endpoint.id && candidate.part === 'params',
  );
  const params = (fixture?.value ?? {}) as Readonly<Record<string, string>>;
  return endpoint.path.replace(/:(\w+)/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) throw new Error(`No params fixture gives ${endpoint.id} its ${name}.`);
    return encodeURIComponent(value);
  });
}

function send(
  app: ReturnType<typeof createApp>,
  endpoint: Endpoint,
  headers: Record<string, string> = {},
) {
  return app.request(pathOf(endpoint), { method: endpoint.method, headers });
}

const personal = endpointList.filter((endpoint) => endpoint.access !== 'public');
const open = endpointList.filter((endpoint) => endpoint.access === 'public');
const unbuilt = open.filter((endpoint) => endpoint.id !== endpoints.getConfig.id);

/** Asserts a 401 `unauthenticated` problem with its challenge (ADR 0085). */
async function expectUnauthenticated(response: Response, endpoint: Endpoint): Promise<void> {
  expect(response.status, endpoint.id).toBe(401);
  expect(response.headers.get('www-authenticate'), endpoint.id).toBe('Bearer');
  expect(response.headers.get('cache-control'), endpoint.id).toBe('no-store');
  expect((await problemIn(response)).code, endpoint.id).toBe('unauthenticated');
}

// The real app, as `main.ts` builds it, over the whole contracts registry (ADR 0085, D3).
describe('the registry on the real app', () => {
  it('every endpoint of the registry is mounted', async () => {
    const lines: string[] = [];
    const logger = createLogger(
      (line) => {
        lines.push(line);
      },
      () => NOW,
    );
    const app = createApp({ commit: 'abc1234', logger });

    for (const endpoint of endpointList) await send(app, endpoint);

    // None fell through to the unmatched 404, which logs `none`: each line names its endpoint.
    const named = lines.map((line) => (JSON.parse(line) as { endpoint: string }).endpoint);
    expect(named).toEqual(endpointList.map((endpoint) => endpoint.id));
  });

  it('every non-public endpoint answers 401 unauthenticated to a request with no credentials (roadmap §7)', async () => {
    const app = createApp({ commit: 'abc1234' });

    expect(personal).toHaveLength(6);
    for (const endpoint of personal) {
      await expectUnauthenticated(await send(app, endpoint), endpoint);
    }
  });

  it('forged credentials grant nothing', async () => {
    const app = createApp({ commit: 'abc1234' });
    const forged = {
      Authorization: 'Bearer forged',
      Cookie: 'session=forged',
      'X-Player-Id': '1',
    };

    expect(personal).toHaveLength(6);
    for (const endpoint of personal) {
      await expectUnauthenticated(await send(app, endpoint, forged), endpoint);
    }
  });

  it('every public endpoint but config.get answers 404, no handler exists yet', async () => {
    const app = createApp({ commit: 'abc1234' });

    expect(open).toHaveLength(6);
    expect(unbuilt).toHaveLength(5);
    for (const endpoint of unbuilt) {
      const response = await send(app, endpoint);

      expect(response.status, endpoint.id).toBe(404);
      expect((await problemIn(response)).code, endpoint.id).toBe('not_found');
    }
  });

  it('the only handler today is getConfig', async () => {
    const handlers = handlersOf({ config: createConfigService(defaultConfigValues) });

    expect(Object.keys(handlers)).toStrictEqual(['getConfig']);
    const response = await send(createApp({ commit: 'abc1234' }), endpoints.getConfig);
    expect(response.status).toBe(200);
  });

  it("the app's routes are the registry's, GET /health, GET /openapi.json and the two middleware, and nothing else", () => {
    const app = createApp({ commit: 'abc1234' });

    const routes = app.routes.map((route) => `${route.method} ${route.path}`);
    // The two `ALL /*` are the request id and the log line, which every route passes through. A
    // new catch-all (`app.all`, `app.use('/admin/*', …)`) fails here until it is listed on purpose.
    // `/health` and `/openapi.json` are roadmap §7's two exceptions to contracts first.
    const expected = [
      'ALL /*',
      'ALL /*',
      'GET /health',
      'GET /openapi.json',
      ...endpointList.map((endpoint) => `${endpoint.method} ${endpoint.path}`),
    ];
    expect(routes.sort()).toEqual(expected.sort());
  });
});
