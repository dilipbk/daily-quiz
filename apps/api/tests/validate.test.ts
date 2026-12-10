import { request } from 'node:http';
import { gzipSync } from 'node:zlib';
import { defineEndpoint, problemSchema } from '@repo/contracts';
import { describe, expect, it } from 'vitest';
import * as z from 'zod';
import { buildApp } from '../src/app.ts';
import type { HandlerInput } from '../src/http/route.ts';
import { startServer } from '../src/server.ts';
import { NOW, problemIn, streamedRequest, testApp, testDeps, trackedBody } from './support.ts';
import type { TestRegistry } from './support.ts';

const KEY = 'key_0123456789abcdef';
const UNKNOWN_FIELD = 'This field is not part of the contract.';

/** A test app whose handlers record what they were given and answer with a valid body. */
function recordingApp() {
  const seen: HandlerInput<TestRegistry[keyof TestRegistry]>[] = [];
  const app = testApp({
    getThing: (input) => {
      seen.push(input);
      return { body: { thingId: input.params.thingId, name: 'Kettle' } };
    },
    createThing: (input) => {
      seen.push(input);
      return { body: { thingId: 'thing_1', name: input.body.name } };
    },
    completeThing: (input) => {
      seen.push(input);
      return { body: { thingId: input.params.thingId, score: input.body.score } };
    },
  });
  return { app, seen };
}

function postJson(body: unknown, headers: Record<string, string> = {}): RequestInit {
  return {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  };
}

// Requests are read with the endpoint's own schemas (ADR 0023, 0085; plan §2.2).
describe('validation', () => {
  it('params, query and body reach the handler parsed', async () => {
    const { app, seen } = recordingApp();

    const got = await app.request('/things/abc_123?limit=5&sort=old');
    const created = await app.request('/things', postJson({ name: 'Kettle', count: 3 }));
    const completed = await app.request(
      '/things/abc_123/complete',
      postJson({ score: 7 }, { 'Idempotency-Key': KEY }),
    );

    expect([got.status, created.status, completed.status]).toEqual([200, 201, 200]);
    expect(seen).toEqual([
      {
        params: { thingId: 'abc_123' },
        // The query arrives as text and is read as a number by the contract's own schema.
        query: { limit: 5, sort: 'old' },
        body: undefined,
        principal: null,
        idempotencyKey: undefined,
        nowMs: NOW,
      },
      {
        params: undefined,
        query: undefined,
        body: { name: 'Kettle', count: 3 },
        principal: null,
        idempotencyKey: undefined,
        nowMs: NOW,
      },
      {
        params: { thingId: 'abc_123' },
        query: undefined,
        body: { score: 7 },
        principal: null,
        idempotencyKey: KEY,
        nowMs: NOW,
      },
    ]);
  });

  it('an unknown body field is refused (ADR 0023)', async () => {
    const { app, seen } = recordingApp();

    const response = await app.request('/things', postJson({ name: 'Kettle', colour: 'red' }));

    expect(response.status).toBe(400);
    const problem = await problemIn(response);
    expect(problem.code).toBe('invalid_request');
    expect(problem.issues).toEqual([{ path: ['colour'], message: UNKNOWN_FIELD }]);
    expect(seen).toEqual([]);
  });

  it('issues name the path and never echo the value', async () => {
    const { app, seen } = recordingApp();

    const responses = [
      await app.request(
        '/things',
        postJson({
          name: 'Kettle',
          count: 'do-not-echo',
          tags: ['ok', 'do-not-echo'.repeat(3)],
        }),
      ),
      await app.request('/things/abc?limit=do-not-echo&sort=do-not-echo'),
      await app.request('/things/do-not-echo.x'),
    ];

    const problems = [];
    for (const response of responses) {
      expect(response.status).toBe(400);
      const text = await response.clone().text();
      expect(text).not.toContain('do-not-echo');
      problems.push(await problemIn(response));
    }
    expect(problems.map((problem) => problem.issues?.map((issue) => issue.path))).toEqual([
      [['count'], ['tags', 1]],
      [['limit'], ['sort']],
      [['thingId']],
    ]);
    expect(problems.map((problem) => problem.detail)).toEqual([
      'The request body did not match the contract.',
      'The query string did not match the contract.',
      'The path parameters did not match the contract.',
    ]);
    for (const issue of problems.flatMap((problem) => problem.issues ?? [])) {
      expect(issue.message.length).toBeGreaterThan(0);
    }
    expect(seen).toEqual([]);
  });

  it('at most 100 issues, each message at most 500 characters, each path at most 32 segments of 200 characters', async () => {
    let deep: z.ZodType = z.int();
    let deepValue: unknown = 'not a number';
    for (let level = 0; level < 40; level += 1) {
      deep = z.strictObject({ d: deep });
      deepValue = { d: deepValue };
    }
    const bulky = defineEndpoint({
      id: 'bulky.create',
      area: 'content',
      method: 'POST',
      path: '/bulky',
      access: 'public',
      summary: 'A body that can fail in many ways at once.',
      params: null,
      query: null,
      body: z.strictObject({
        many: z.array(z.int()).optional(),
        long: z
          .string()
          .refine(() => false, { error: 'm'.repeat(600) })
          .optional(),
        deep: deep.optional(),
        wide: z.record(z.string(), z.int()).optional(),
      }),
      idempotencyKey: false,
      caching: 'none',
      success: { status: 204, body: null },
      errors: [],
    });
    const app = buildApp(testDeps(), { bulky }, { bulky: () => ({ body: undefined }) });
    const longKey = 'k'.repeat(300);
    const unknownKeys = Object.fromEntries(
      Array.from({ length: 150 }, (_, index) => [`extra${String(index)}`, 1]),
    );

    const tooMany = await app.request('/bulky', postJson({ many: Array(150).fill('x') }));
    const tooManyUnknown = await app.request('/bulky', postJson(unknownKeys));
    const tooLong = await app.request(
      '/bulky',
      postJson({ long: 'x', deep: deepValue, wide: { [longKey]: 'x' } }),
    );

    const many = await problemIn(tooMany);
    expect(many.issues).toHaveLength(100);
    expect(many.issues?.[99]?.path).toEqual(['many', 99]);
    const manyUnknown = await problemIn(tooManyUnknown);
    expect(manyUnknown.issues).toHaveLength(100);
    expect(manyUnknown.issues?.[0]).toEqual({ path: ['extra0'], message: UNKNOWN_FIELD });
    const long = await problemIn(tooLong);
    expect(long.issues?.map((issue) => issue.path)).toEqual([
      ['long'],
      ['deep', ...Array<string>(31).fill('d')],
      ['wide', 'k'.repeat(200)],
    ]);
    expect(long.issues?.[0]?.message).toBe('m'.repeat(500));
  });

  it("an unknown field is named in path under our own message, and zod's quoting of the key never appears", async () => {
    const { app } = recordingApp();

    const body = await app.request(
      '/things',
      postJson({ name: 'Kettle', 'secret-key': 1, size: { width: 1, height: 2, depth: 3 } }),
    );
    const query = await app.request('/things/abc?secret-key=1');

    const bodyText = await body.clone().text();
    const queryText = await query.clone().text();
    for (const text of [bodyText, queryText]) {
      // zod's own message would be `Unrecognized key: "secret-key"`, escaped inside the JSON.
      expect(text).not.toContain('\\"secret-key\\"');
      expect(text).not.toMatch(/unrecognized/i);
    }
    expect((await problemIn(body)).issues).toEqual([
      { path: ['size', 'depth'], message: UNKNOWN_FIELD },
      { path: ['secret-key'], message: UNKNOWN_FIELD },
    ]);
    expect((await problemIn(query)).issues).toEqual([
      { path: ['secret-key'], message: UNKNOWN_FIELD },
    ]);
  });

  it('a __proto__ key is an unknown field, and never a prototype', async () => {
    const { app, seen } = recordingApp();

    const body = await app.request('/things', postJson('{"name":"Kettle","__proto__":{"x":1}}'));
    const query = await app.request('/things/abc?__proto__=1');

    for (const response of [body, query]) {
      expect(response.status).toBe(400);
      expect((await problemIn(response)).issues).toEqual([
        { path: ['__proto__'], message: UNKNOWN_FIELD },
      ]);
    }
    expect(seen).toEqual([]);
    expect(({} as Record<string, unknown>).x).toBeUndefined();
  });

  it('a repeated query key is refused', async () => {
    const { app, seen } = recordingApp();

    const response = await app.request('/things/abc?limit=1&sort=new&limit=2');

    expect(response.status).toBe(400);
    const problem = await problemIn(response);
    expect(problem.code).toBe('invalid_request');
    expect(problem.issues).toEqual([
      { path: ['limit'], message: 'This parameter is given more than once.' },
    ]);
    expect(seen).toEqual([]);
  });

  it('a query string on an endpoint with no query is ignored', async () => {
    const { app, seen } = recordingApp();

    const response = await app.request(
      '/things?utm_source=newsletter&utm_source=again',
      postJson({ name: 'Kettle' }),
    );

    expect(response.status).toBe(201);
    expect(seen.map((input) => input.query)).toEqual([undefined]);
  });

  it('a body that is not application/json, not JSON, or empty answers 400 invalid_request', async () => {
    const { app, seen } = recordingApp();
    const json = JSON.stringify({ name: 'Kettle' });
    // Bytes, not text, so that nothing adds a Content-Type of its own.
    const bytes = new TextEncoder().encode(json);

    const cases = [
      ['text/plain', json, 'The request body must be JSON, sent as application/json.'],
      [undefined, bytes, 'The request body must be JSON, sent as application/json.'],
      ['application/jsonp', json, 'The request body must be JSON, sent as application/json.'],
      ['application/json', '{"name":', 'The request body is not valid JSON.'],
      ['application/json', '', 'The request body is empty.'],
    ] as const;
    for (const [type, body, detail] of cases) {
      const response = await app.request('/things', {
        method: 'POST',
        headers: type === undefined ? {} : { 'Content-Type': type },
        body,
      });

      expect(response.status, `${String(type)} ${String(body)}`).toBe(400);
      const problem = await problemIn(response);
      expect(problem.code).toBe('invalid_request');
      expect(problem.detail).toBe(detail);
    }
    // Invalid UTF-8 is not JSON either, and a POST with no body at all is empty.
    const badBytes = await app.request('/things', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: new Uint8Array([0x7b, 0xff, 0x7d]),
    });
    expect((await problemIn(badBytes)).detail).toBe('The request body is not valid JSON.');
    const noBody = await app.request('/things', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
    expect((await problemIn(noBody)).detail).toBe('The request body is empty.');
    expect(seen).toEqual([]);
  });

  it('a media type with parameters and any case is still application/json', async () => {
    const { app } = recordingApp();

    const response = await app.request('/things', {
      method: 'POST',
      headers: { 'Content-Type': 'Application/JSON; charset=utf-8' },
      body: JSON.stringify({ name: 'Kettle' }),
    });

    expect(response.status).toBe(201);
  });

  it('a body over 64 KiB answers 413 payload_too_large from its Content-Length, with no byte read', async () => {
    const { app, seen } = recordingApp();
    const { stream, state } = trackedBody(70_000);

    const response = await app.request(
      streamedRequest('/things', stream, { 'Content-Length': '65537' }),
    );

    expect(response.status).toBe(413);
    expect((await problemIn(response)).code).toBe('payload_too_large');
    expect(state.pulledBytes).toBe(0);
    expect(seen).toEqual([]);
  });

  it('a body over 64 KiB answers 413 payload_too_large as a chunked stream with no Content-Length, cut off at the cap', async () => {
    const { app, seen } = recordingApp();
    const { stream, state } = trackedBody(1024 * 1024, 1024);
    const request = streamedRequest('/things', stream);
    expect(request.headers.get('content-length')).toBeNull();

    const response = await app.request(request);

    expect(response.status).toBe(413);
    expect((await problemIn(response)).code).toBe('payload_too_large');
    // It read one chunk past the cap, then stopped and let go of the rest.
    expect(state.pulledBytes).toBe(65_536 + 1024);
    expect(state.cancelled).toBe(true);
    expect(seen).toEqual([]);
  });

  it('over a real socket, a chunked body past the cap gets its 413 while the client is still sending', async () => {
    const { app, seen } = recordingApp();
    const server = await startServer(app.fetch, { port: 0, hostname: '127.0.0.1' });
    try {
      const answer = await new Promise<{ status: number; text: string }>((resolve, reject) => {
        const outgoing = request({
          host: '127.0.0.1',
          port: server.port,
          method: 'POST',
          path: '/things',
          headers: { 'Content-Type': 'application/json' },
        });
        outgoing.on('response', (response) => {
          let text = '';
          response.setEncoding('utf8');
          response.on('data', (chunk: string) => {
            text += chunk;
          });
          response.on('end', () => {
            resolve({ status: response.statusCode ?? 0, text });
          });
        });
        // Once answered, the promise is settled: the server closing the connection then is fine.
        outgoing.on('error', reject);
        const chunk = Buffer.alloc(1024, 0x20);
        let sent = 0;
        const send = (): void => {
          while (sent < 4 * 1024 * 1024) {
            sent += chunk.length;
            if (!outgoing.write(chunk)) {
              outgoing.once('drain', send);
              return;
            }
          }
          outgoing.end();
        };
        send();
      });

      expect(answer.status).toBe(413);
      expect(problemSchema.parse(JSON.parse(answer.text)).code).toBe('payload_too_large');
      expect(seen).toEqual([]);
    } finally {
      await server.stop(0);
    }
  });

  it('a body with a Content-Encoding other than identity answers 400 invalid_request, with no byte read', async () => {
    const { app, seen } = recordingApp();
    const detail = 'The request body must be sent with no Content-Encoding other than identity.';

    // A real gzip body, which read as it is would only fail as "not valid JSON".
    const gzipped = await app.request('/things', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Encoding': 'gzip' },
      body: gzipSync(JSON.stringify({ name: 'Kettle' })),
    });
    expect(gzipped.status).toBe(400);
    expect(await problemIn(gzipped)).toMatchObject({ code: 'invalid_request', detail });

    for (const encoding of [
      'br',
      'deflate',
      'zstd',
      'GZIP',
      'gzip, identity',
      'identity, br',
      'gzip,',
      ', br',
    ]) {
      const { stream, state } = trackedBody(1024);

      const response = await app.request(
        streamedRequest('/things', stream, { 'Content-Encoding': encoding }),
      );

      expect(response.status, encoding).toBe(400);
      expect(await problemIn(response), encoding).toMatchObject({
        code: 'invalid_request',
        detail,
      });
      expect(state.pulledBytes, encoding).toBe(0);
    }
    expect(seen).toEqual([]);
  });

  it('a body sent with Content-Encoding identity, in any case, is read', async () => {
    const { app, seen } = recordingApp();

    for (const encoding of ['identity', 'Identity', 'IDENTITY', 'identity, identity']) {
      const response = await app.request(
        '/things',
        postJson({ name: 'Kettle' }, { 'Content-Encoding': encoding }),
      );

      expect(response.status, encoding).toBe(201);
    }
    expect(seen).toHaveLength(4);
  });

  it('an empty Content-Encoding, or an empty element of its list, is no coding: the body is read (RFC 9110 §5.6.1)', async () => {
    const { app, seen } = recordingApp();
    const encodings = ['', ',', ' , ', ', identity', 'identity,', 'identity, , IDENTITY'];

    for (const encoding of encodings) {
      const response = await app.request(
        '/things',
        postJson({ name: 'Kettle' }, { 'Content-Encoding': encoding }),
      );

      expect(response.status, encoding).toBe(201);
    }
    expect(seen).toHaveLength(encodings.length);
  });

  it('a body of exactly 64 KiB is read', async () => {
    const { app, seen } = recordingApp();
    const json = JSON.stringify({ name: 'Kettle' });
    const body = json + ' '.repeat(65_536 - json.length);

    const response = await app.request('/things', postJson(body));

    expect(response.status).toBe(201);
    expect(seen).toHaveLength(1);
  });

  it('a body that cannot be read to its end answers 400 invalid_request', async () => {
    const { app, seen } = recordingApp();
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        controller.error(new Error('the client went away'));
      },
    });

    const response = await app.request(streamedRequest('/things', stream));

    expect(response.status).toBe(400);
    const problem = await problemIn(response);
    expect(problem.detail).toBe('The request body could not be read.');
    expect(JSON.stringify(problem)).not.toContain('went away');
    expect(seen).toEqual([]);
  });

  it('a missing Idempotency-Key answers 400 idempotency_key_required', async () => {
    const { app, seen } = recordingApp();

    const response = await app.request('/things/abc/complete', postJson({ score: 7 }));

    expect(response.status).toBe(400);
    expect((await problemIn(response)).code).toBe('idempotency_key_required');
    expect(seen).toEqual([]);
  });

  it('a malformed Idempotency-Key answers 400 invalid_request', async () => {
    const { app, seen } = recordingApp();

    for (const key of [
      '',
      'short',
      'k'.repeat(65),
      'has spaces in it, sixteen+',
      `${KEY}, ${KEY}`,
    ]) {
      const response = await app.request(
        '/things/abc/complete',
        postJson({ score: 7 }, { 'Idempotency-Key': key }),
      );

      expect(response.status, key).toBe(400);
      const problem = await problemIn(response);
      expect(problem.code).toBe('invalid_request');
      if (key !== '') expect(JSON.stringify(problem)).not.toContain(key);
    }
    expect(seen).toEqual([]);
  });

  it("every refusal's body parses with problemSchema", async () => {
    const { app, seen } = recordingApp();
    const big = JSON.stringify({ name: 'x'.repeat(70_000) });
    const refusals: [string, RequestInit | undefined, string][] = [
      ['/things/bad.id', undefined, 'invalid_request'],
      ['/things/abc?limit=0', undefined, 'invalid_request'],
      ['/things/abc?limit=1&limit=2', undefined, 'invalid_request'],
      ['/things/abc?nope=1', undefined, 'invalid_request'],
      ['/things', postJson({ name: '' }), 'invalid_request'],
      ['/things', postJson({ name: 'Kettle', nope: true }), 'invalid_request'],
      ['/things', postJson('[1, 2'), 'invalid_request'],
      ['/things', postJson(''), 'invalid_request'],
      [
        '/things',
        { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: '{}' },
        'invalid_request',
      ],
      ['/things/abc/complete', postJson({ score: 7 }), 'idempotency_key_required'],
      [
        '/things/abc/complete',
        postJson({ score: 7 }, { 'Idempotency-Key': 'short' }),
        'invalid_request',
      ],
      ['/things', postJson(big, { 'Content-Length': String(big.length) }), 'payload_too_large'],
      ['/things', postJson(big), 'payload_too_large'],
    ];

    for (const [path, init, code] of refusals) {
      const response = await app.request(path, init);

      expect(response.status, path).toBe(code === 'payload_too_large' ? 413 : 400);
      expect(response.headers.get('cache-control')).toBe('no-store');
      const problem = await problemIn(response);
      expect(problem.code, path).toBe(code);
      expect(problem.requestId).toBe(response.headers.get('x-request-id'));
    }
    expect(seen).toEqual([]);
  });
});
