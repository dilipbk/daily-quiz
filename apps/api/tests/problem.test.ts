import { inspect } from 'node:util';
import { errorCatalog, errorCodes, problemOf, problemSchema } from '@repo/contracts';
import type { ErrorCode } from '@repo/contracts';
import { HTTPException } from 'hono/http-exception';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import { describe, expect, it } from 'vitest';
import { buildApp, createApp } from '../src/app.ts';
import type { AppDeps } from '../src/app.ts';
import { ApiError } from '../src/http/problem.ts';
import {
  problemIn,
  recordingLogger,
  recordingReporter,
  testDeps,
  testRegistry,
  uniqueViolation,
} from './support.ts';

function testApp(deps: Partial<AppDeps> = {}) {
  return buildApp(testDeps({ reporter: recordingReporter(), ...deps }), {}, {});
}

// Every error is an RFC 9457 problem with a stable code and the request id (spec §19.2, ADR 0064).
describe('problem details', () => {
  it('an unknown path answers 404 not_found as a problem (§19.2)', async () => {
    const response = await createApp({ commit: 'abc1234' }).request('/nothing-here');

    expect(response.status).toBe(404);
    expect(response.headers.get('content-type')).toMatch(/^application\/problem\+json/);
    expect(response.headers.get('cache-control')).toBe('no-store');
    const requestId = response.headers.get('x-request-id') ?? '';
    expect(await problemIn(response)).toEqual(problemOf('not_found', { requestId }));
  });

  it("a thrown ApiError answers with its code's status and title, for every code in the catalogue", async () => {
    const app = testApp();
    app.get('/throw/:code', (c) => {
      throw new ApiError(c.req.param('code') as ErrorCode);
    });

    for (const code of errorCodes) {
      const response = await app.request(`/throw/${code}`);

      expect(response.status, code).toBe(errorCatalog[code].status);
      expect(response.headers.get('content-type'), code).toMatch(/^application\/problem\+json/);
      expect(response.headers.get('cache-control'), code).toBe('no-store');
      const requestId = response.headers.get('x-request-id') ?? '';
      expect(await problemIn(response), code).toEqual(problemOf(code, { requestId }));
    }
  });

  it("a 4xx ApiError's detail and issues reach the caller", async () => {
    const app = testApp();
    const issues = [{ path: ['answer'], message: 'Expected a number.' }];
    app.get('/invalid', () => {
      throw new ApiError('invalid_request', { detail: 'One value was refused.', issues });
    });

    const body = await problemIn(await app.request('/invalid'));

    expect(body.detail).toBe('One value was refused.');
    expect(body.issues).toEqual(issues);
  });

  it('an unexpected error answers 500 internal_error and leaks nothing', async () => {
    const reporter = recordingReporter();
    const app = testApp({ reporter });
    const error = new Error('row (email)=(do-not-leak@example.com)');
    app.get('/boom', () => {
      throw error;
    });

    const response = await app.request('/boom');
    const text = await response.text();
    const body = problemSchema.parse(JSON.parse(text));

    expect(response.status).toBe(500);
    expect(body).toEqual(
      problemOf('internal_error', { requestId: response.headers.get('x-request-id') ?? '' }),
    );
    expect(body.detail).toBeUndefined();
    expect(text).not.toContain('do-not-leak');
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(reporter.reported).toEqual([
      {
        error,
        context: { requestId: response.headers.get('x-request-id'), method: 'GET' },
      },
    ]);
  });

  it('an unexpected error is logged as its name, never its message', async () => {
    const logger = recordingLogger();
    const app = testApp({ logger });
    app.get('/boom', () => {
      throw new TypeError('row (email)=(do-not-leak@example.com)');
    });

    const response = await app.request('/boom');

    // The request's one line names the error; the error handler writes no line of its own.
    expect(logger.logged).toEqual([
      {
        level: 'error',
        msg: 'request',
        fields: {
          requestId: response.headers.get('x-request-id'),
          endpoint: 'none',
          method: 'GET',
          status: 500,
          durationMs: 0,
          error: 'TypeError',
        },
      },
    ]);
    expect(JSON.stringify(logger.logged)).not.toContain('do-not-leak');
  });

  it('a database error is logged with its SQLSTATE and identifiers, and nothing of its text (ADR 0099)', async () => {
    const logger = recordingLogger();
    const reporter = recordingReporter();
    const app = testApp({ logger, reporter });
    const marker = 'do-not-leak-5b2c';
    app.get('/boom', () => {
      throw uniqueViolation(marker);
    });

    const response = await app.request('/boom');
    const text = await response.text();

    expect(response.status).toBe(500);
    expect(problemSchema.parse(JSON.parse(text)).code).toBe('internal_error');
    expect(logger.logged).toEqual([
      {
        level: 'error',
        msg: 'request',
        fields: {
          requestId: response.headers.get('x-request-id'),
          endpoint: 'none',
          method: 'GET',
          status: 500,
          durationMs: 0,
          error: 'Error',
          sqlstate: '23505',
          severity: 'ERROR',
          schema: 'public',
          table: 'players',
          column: 'email',
          dataType: 'text',
          constraint: 'players_email_key',
          routine: '_bt_check_unique',
        },
      },
    ]);
    expect(reporter.reported).toHaveLength(1);
    expect(text).not.toContain(marker);
    expect(JSON.stringify(logger.logged)).not.toContain(marker);
  });

  it('a reporter that throws still answers 500 with the problem and the request id', async () => {
    const reporter = {
      enabled: true,
      report: () => {
        throw new Error('the reporter failed');
      },
      reportCrash: () => undefined,
      close: () => Promise.resolve(),
    };
    const app = testApp({ reporter });
    app.get('/boom', () => {
      throw new Error('boom');
    });

    const response = await app.request('/boom');
    const requestId = response.headers.get('x-request-id');

    expect(response.status).toBe(500);
    expect(requestId).toMatch(/^req_[0-9a-f]{32}$/);
    expect(await problemIn(response)).toEqual(
      problemOf('internal_error', { requestId: requestId ?? '' }),
    );
  });

  it("a 5xx ApiError answers without its detail, and isn't reported", async () => {
    const reporter = recordingReporter();
    const app = testApp({ reporter });
    app.get('/unavailable', () => {
      throw new ApiError('service_unavailable', { detail: 'do-not-leak', retryAfterSeconds: 5 });
    });

    const response = await app.request('/unavailable');
    const text = await response.text();

    expect(response.status).toBe(503);
    expect(text).not.toContain('do-not-leak');
    expect(problemSchema.parse(JSON.parse(text)).retryAfterSeconds).toBe(5);
    expect(response.headers.get('retry-after')).toBe('5');
    expect(reporter.reported).toEqual([]);
  });

  it('a 4xx is not reported', async () => {
    const reporter = recordingReporter();
    const logger = recordingLogger();
    const app = testApp({ reporter, logger });
    app.get('/refused', () => {
      throw new ApiError('forbidden');
    });
    app.get('/bad', () => {
      throw new HTTPException(400);
    });

    await app.request('/refused');
    await app.request('/bad');
    await app.request('/nothing-here');

    expect(reporter.reported).toEqual([]);
    expect(logger.logged.map(({ level }) => level)).toEqual(['info', 'info', 'info']);
  });

  it('a 429 carries Retry-After equal to retryAfterSeconds', async () => {
    const app = testApp();
    app.get('/limited', () => {
      throw new ApiError('rate_limited', { retryAfterSeconds: 42 });
    });

    const response = await app.request('/limited');

    expect(response.status).toBe(429);
    expect(response.headers.get('retry-after')).toBe('42');
    expect((await problemIn(response)).retryAfterSeconds).toBe(42);
  });

  it('a 401 carries WWW-Authenticate: Bearer', async () => {
    const app = testApp();
    app.get('/private/:code', (c) => {
      throw new ApiError(c.req.param('code') as ErrorCode);
    });
    const unauthorized = errorCodes.filter((code) => errorCatalog[code].status === 401);

    expect(unauthorized).toEqual([
      'unauthenticated',
      'device_credential_invalid',
      'staff_credentials_invalid',
    ]);
    for (const code of unauthorized) {
      const response = await app.request(`/private/${code}`);

      expect(response.status, code).toBe(401);
      expect(response.headers.get('www-authenticate'), code).toBe('Bearer');
    }
    const forbidden = await app.request('/private/forbidden');
    expect(forbidden.headers.get('www-authenticate')).toBeNull();
  });

  it("Hono's HTTPException maps by status", async () => {
    const reporter = recordingReporter();
    const app = testApp({ reporter });
    app.get('/http/:status', (c) => {
      const status = Number(c.req.param('status')) as ContentfulStatusCode;
      throw new HTTPException(status, { message: 'do-not-leak' });
    });
    const expected: readonly (readonly [number, ErrorCode])[] = [
      [400, 'invalid_request'],
      [401, 'unauthenticated'],
      [403, 'forbidden'],
      [404, 'not_found'],
      [413, 'payload_too_large'],
      [418, 'internal_error'],
      [500, 'internal_error'],
      [502, 'internal_error'],
    ];

    for (const [status, code] of expected) {
      const response = await app.request(`/http/${String(status)}`);
      const text = await response.text();

      expect(response.status, String(status)).toBe(errorCatalog[code].status);
      expect(problemSchema.parse(JSON.parse(text)).code, String(status)).toBe(code);
      expect(text, String(status)).not.toContain('do-not-leak');
    }
    // Only the statuses with no code of their own are unexpected.
    expect(reporter.reported).toHaveLength(3);
  });

  it('/health has no X-Request-Id and is untouched by the handlers', async () => {
    const response = await createApp({ commit: 'abc1234' }).request('/health');

    expect(response.status).toBe(200);
    expect(response.headers.get('x-request-id')).toBeNull();
    expect(response.headers.get('content-type')).toMatch(/^application\/json/);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toEqual({ status: 'ok', commit: 'abc1234' });
  });
});

// Hono hands `onError` only an `Error`: anything else thrown would leave as a bare 500. It must
// get the same problem, request id, log line and report, and none of them may say what was
// thrown, which could quote a row.
const MARKER = 'row (email)=(do-not-leak@example.com)';

/** Throws `value` as it is, as code that throws something other than an `Error` does. */
function raise(value: unknown): never {
  throw value;
}

/** Thrown at once: what a synchronous dependency, such as the clock, can throw too. */
const thrownSync = [
  ['a string', () => raise(MARKER)],
  ['an object', () => raise({ row: MARKER })],
  ['undefined', () => raise(undefined)],
] as const;

const nonErrors = [
  ...thrownSync,
  [
    'a promise rejected with a string',
    async () => {
      await Promise.resolve();
      return raise(MARKER);
    },
  ],
] as const;

/**
 * Asserts `response` is the 500 problem, logged and reported once, the marker in none of them.
 * `endpoint` is `undefined` for a path that matches no route.
 */
async function expectNonErrorHandled(
  response: Response,
  logger: ReturnType<typeof recordingLogger>,
  reporter: ReturnType<typeof recordingReporter>,
  endpoint: string | undefined,
): Promise<void> {
  const text = await response.clone().text();
  const requestId = response.headers.get('x-request-id') ?? '';

  expect(response.status).toBe(500);
  expect(requestId).toMatch(/^req_[0-9a-f]{32}$/);
  expect(await problemIn(response)).toEqual(problemOf('internal_error', { requestId }));
  expect(logger.logged).toEqual([
    {
      level: 'error',
      msg: 'request',
      fields: {
        requestId,
        endpoint: endpoint ?? 'none',
        method: 'GET',
        status: 500,
        durationMs: expect.any(Number) as number,
        error: 'NonErrorThrown',
      },
    },
  ]);
  expect(reporter.reported).toHaveLength(1);
  const [reported] = reporter.reported;
  expect(reported?.error).toBeInstanceOf(Error);
  expect(reported?.error).toMatchObject({
    name: 'NonErrorThrown',
    message: 'A value that is not an Error was thrown.',
  });
  expect((reported?.error as Error).cause).toBeUndefined();
  expect(reported?.context).toEqual({ requestId, endpoint, method: 'GET' });
  const seen = [text, JSON.stringify(logger.logged), inspect(reporter.reported, { depth: null })];
  for (const where of seen) expect(where).not.toContain('do-not-leak');
}

describe('a thrown value that is not an Error', () => {
  it.each(nonErrors)(
    'from a handler, %s answers the 500 problem with its request id, one error line and one report, none naming it',
    async (_name, fail) => {
      const logger = recordingLogger();
      const reporter = recordingReporter();
      const app = buildApp(testDeps({ logger, reporter }), testRegistry, { getThing: fail });

      const response = await app.request('/things/abc');

      await expectNonErrorHandled(response, logger, reporter, 'things.get');
    },
  );

  it.each(nonErrors)(
    'from the resolver, %s answers the 500 problem with its request id, one error line and one report, none naming it',
    async (_name, fail) => {
      const logger = recordingLogger();
      const reporter = recordingReporter();
      const getThing = () => ({ body: { thingId: 'abc', name: 'Kettle' } });
      const deps = testDeps({ logger, reporter, resolvePrincipal: fail });
      const app = buildApp(deps, testRegistry, { getThing });

      const response = await app.request('/things/abc');

      await expectNonErrorHandled(response, logger, reporter, 'things.get');
    },
  );

  it.each(thrownSync)(
    'from the clock under /openapi.json and an unmatched path, %s answers the same 500 problem',
    async (_name, fail) => {
      for (const [path, endpoint] of [
        ['/openapi.json', 'openapi'],
        ['/nothing-here', undefined],
      ] as const) {
        const logger = recordingLogger();
        const reporter = recordingReporter();
        const app = createApp({ commit: 'abc1234', now: fail, logger, reporter });

        const response = await app.request(path);

        await expectNonErrorHandled(response, logger, reporter, endpoint);
      }
    },
  );
});
