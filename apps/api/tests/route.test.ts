import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.ts';
import { createLogger } from '../src/observability/log.ts';
import { NOW, problemIn, streamedRequest, testApp, trackedBody } from './support.ts';

const KEY = 'key_0123456789abcdef';

function recordedLines() {
  const lines: string[] = [];
  const logger = createLogger(
    (line) => {
      lines.push(line);
    },
    () => NOW,
  );
  const endpoints = () =>
    lines.map((line) => (JSON.parse(line) as { endpoint: string; status: number }).endpoint);
  return { logger, endpoints };
}

// Every endpoint of the registry is mounted through one chain (ADR 0085).
describe('routes from the registry', () => {
  it('an endpoint with no handler answers 404 not_found', async () => {
    const app = testApp({});
    const { stream, state } = trackedBody(1024);

    const got = await app.request('/things/abc');
    const posted = await app.request(streamedRequest('/things', stream));

    for (const response of [got, posted]) {
      expect(response.status).toBe(404);
      expect((await problemIn(response)).code).toBe('not_found');
    }
    // Its body is never read: the handler check comes before the body.
    expect(state.pulledBytes).toBe(0);
  });

  it('a 204 has no body', async () => {
    const calls: unknown[] = [];
    const app = testApp({
      markThing: (input) => {
        calls.push(input.params);
        return { body: undefined };
      },
    });

    const response = await app.request('/things/abc/mark', { method: 'PUT' });

    expect(response.status).toBe(204);
    expect(response.headers.get('content-type')).toBeNull();
    expect(await response.text()).toBe('');
    expect(calls).toEqual([{ thingId: 'abc' }]);
  });

  it('the wrong method on a known path answers 404', async () => {
    const { logger, endpoints } = recordedLines();
    const app = testApp(
      {
        getThing: () => ({ body: { thingId: 'abc', name: 'Kettle' } }),
        markThing: () => ({ body: undefined }),
      },
      { logger },
    );

    for (const method of ['DELETE', 'PATCH', 'POST']) {
      const response = await app.request('/things/abc', { method });

      expect(response.status, method).toBe(404);
      expect((await problemIn(response)).code).toBe('not_found');
    }
    // No endpoint matched, so none is named.
    expect(endpoints()).toEqual(['none', 'none', 'none']);
  });

  it("a handler's result is sent with the endpoint's success status", async () => {
    const app = testApp({
      getThing: (input) => ({ body: { thingId: input.params.thingId, name: 'Kettle' } }),
      createThing: (input) => ({ body: { thingId: 'thing_1', name: input.body.name } }),
    });

    const got = await app.request('/things/abc');
    const created = await app.request('/things', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Teapot' }),
    });

    expect(got.status).toBe(200);
    expect(got.headers.get('content-type')).toMatch(/^application\/json/);
    expect(await got.json()).toEqual({ thingId: 'abc', name: 'Kettle' });
    expect(created.status).toBe(201);
    expect(created.headers.get('content-type')).toMatch(/^application\/json/);
    expect(await created.json()).toEqual({ thingId: 'thing_1', name: 'Teapot' });
    expect(created.headers.get('x-request-id')).toMatch(/^req_[0-9a-f]{32}$/);
  });

  it('an async handler is awaited, and its error goes through the one problem handler', async () => {
    const app = testApp({
      getThing: async (input) => {
        await Promise.resolve();
        if (input.params.thingId === 'boom') throw new TypeError('a row: do-not-leak');
        return { body: { thingId: input.params.thingId, name: 'Kettle' } };
      },
    });

    const ok = await app.request('/things/abc');
    const boom = await app.request('/things/boom');

    expect(ok.status).toBe(200);
    expect(boom.status).toBe(500);
    const text = await boom.clone().text();
    expect(text).not.toContain('do-not-leak');
    expect((await problemIn(boom)).code).toBe('internal_error');
  });

  it("a refused request's log line names its endpoint", async () => {
    const { logger, endpoints } = recordedLines();
    const app = testApp(
      { completeThing: () => ({ body: { thingId: 'abc', score: 1 } }) },
      { logger },
    );

    await app.request('/things/abc'); // no handler: 404
    await app.request('/things/abc/complete', { method: 'POST' }); // no key: 400
    await app.request('/nothing-here'); // no endpoint at all

    expect(endpoints()).toEqual(['things.get', 'things.complete', 'none']);
  });

  it('the first check that fails answers, in the order of ADR 0085', async () => {
    const calls: unknown[] = [];
    const app = testApp({
      completeThing: (input) => {
        calls.push(input);
        return { body: { thingId: 'abc', score: 1 } };
      },
    });
    const send = async (path: string, headers: Record<string, string>, body: string) => {
      const response = await app.request(path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body,
      });
      const problem = await problemIn(response);
      return [problem.code, problem.detail];
    };
    const badParams = '/things/bad.id/complete';
    const badBody = '{"score":"high"}';

    // An oversized Content-Length is refused before the key, the params and the body.
    expect(await send(badParams, { 'Content-Length': '65537' }, badBody)).toEqual([
      'payload_too_large',
      undefined,
    ]);
    expect(await send(badParams, {}, badBody)).toEqual(['idempotency_key_required', undefined]);
    expect(await send(badParams, { 'Idempotency-Key': KEY }, badBody)).toEqual([
      'invalid_request',
      'The path parameters did not match the contract.',
    ]);
    expect(await send('/things/abc/complete', { 'Idempotency-Key': KEY }, badBody)).toEqual([
      'invalid_request',
      'The request body did not match the contract.',
    ]);
    expect(calls).toEqual([]);
  });

  it('params are validated before the query: a request bad in both reports its params', async () => {
    const calls: unknown[] = [];
    const app = testApp({
      getThing: (input) => {
        calls.push(input);
        return { body: { thingId: input.params.thingId, name: 'Kettle' } };
      },
    });

    const both = await problemIn(await app.request('/things/bad.id?limit=999&sort=sideways'));
    const queryOnly = await problemIn(await app.request('/things/abc?limit=999&sort=sideways'));

    expect(both.detail).toBe('The path parameters did not match the contract.');
    expect(both.issues?.map((issue) => issue.path)).toEqual([['thingId']]);
    // The same query is refused on its own, so the first answer was the params' by order.
    expect(queryOnly.detail).toBe('The query string did not match the contract.');
    expect(calls).toEqual([]);
  });

  it('a HEAD to a player or admin GET answers 401 with WWW-Authenticate: Bearer and no body', async () => {
    const calls: string[] = [];
    const thing = { thingId: 'thing_1', name: 'Kettle' };
    const app = testApp({
      getOwnThing: () => {
        calls.push('things.own');
        return { body: thing };
      },
      getStaffThing: () => {
        calls.push('things.staff');
        return { body: thing };
      },
    });

    for (const path of ['/me/thing', '/staff/thing']) {
      const response = await app.request(path, { method: 'HEAD' });

      expect(response.status, path).toBe(401);
      expect(response.headers.get('www-authenticate'), path).toBe('Bearer');
      expect(response.headers.get('cache-control'), path).toBe('no-store');
      expect(await response.text(), path).toBe('');
    }
    expect(calls).toEqual([]);
  });

  it('createApp mounts the contracts registry', async () => {
    const { logger, endpoints } = recordedLines();
    const app = createApp({ commit: 'abc1234', now: () => NOW, logger });

    const response = await app.request('/domains');

    // `content.domains` is mounted, and answers 404 until it has a handler.
    expect(response.status).toBe(404);
    expect(endpoints()).toEqual(['content.domains']);
  });
});
