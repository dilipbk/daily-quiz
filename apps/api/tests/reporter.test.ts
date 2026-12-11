import { spawn } from 'node:child_process';
import * as Sentry from '@sentry/node';
import type { ErrorEvent, NodeOptions } from '@sentry/node';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../src/http/problem.ts';
import { REPORTER_CLOSE_MS, loadReporter, noReporter } from '../src/observability/reporter.ts';
import type { ErrorReporter } from '../src/observability/reporter.ts';
import { createSentryReporter, scrubEvent } from '../src/observability/sentry.ts';
import { SHUTDOWN_DEADLINE_MS, startServer } from '../src/server.ts';
import {
  envelopeSink,
  eventsOf,
  itemsOf,
  recordingLogger,
  testApp,
  uniqueViolation,
} from './support.ts';
import type { SentFrame } from './support.ts';

// Unexpected errors go to Sentry behind our own reporter, and nothing personal goes with them:
// no request data, no user, no host name and no error message (ADR 0087, roadmap §7).

const DSN = 'https://public@o0.ingest.example.invalid/1';
const SETTINGS = {
  dsn: DSN,
  environment: 'preview',
  release: 'abc1234',
} as const;

/**
 * Messages whose later lines Sentry's stack parser reads as frames: it skips only the stack's
 * first line, and V8 writes the whole message at the stack's head.
 */
const MULTI_LINE_MESSAGES = {
  'a line with "at" in it': 'save failed\nqueued at do-not-send-A@example.com',
  'a line shaped like a frame': 'bad input:\n    at do-not-send-C (do-not-send-C.ts:1:1)',
  'a line of dashes': 'see below\n-----\ndo-not-send-D',
} as const;

/** A line of four or more dashes, which the parser turns into a frame of that name. */
const DASHES = /^\s*-{4,}$/;

type MakeRequest = Parameters<typeof Sentry.createTransport>[1];

/** A transport that keeps the text of every envelope and never touches the network. */
function recordingTransport(answer: MakeRequest = () => Promise.resolve({ statusCode: 200 })) {
  const envelopes: string[] = [];
  const transport: NonNullable<NodeOptions['transport']> = (options) =>
    Sentry.createTransport(options, (request) => {
      envelopes.push(
        typeof request.body === 'string' ? request.body : new TextDecoder().decode(request.body),
      );
      return answer(request);
    });
  return { envelopes, transport };
}

/** Every frame has a line number, and none is a line of a message's dashes. */
function expectRealFrames(frames: readonly SentFrame[]): void {
  for (const frame of frames) {
    expect(frame.lineno).toEqual(expect.any(Number));
    expect(frame.filename).not.toMatch(DASHES);
  }
}

const opened: ErrorReporter[] = [];

/** A Sentry reporter on the test settings, closed after the test if the test left it open. */
function sentryReporter(transport: NodeOptions['transport']): ErrorReporter {
  const reporter = createSentryReporter({ ...SETTINGS, transport });
  opened.push(reporter);
  return reporter;
}

// Each test closes its reporter to flush it; this closes one a failed test left open, so the
// next `init` never meets an active client.
afterEach(async () => {
  await Promise.all(opened.splice(0).map((reporter) => reporter.close(50)));
  vi.unstubAllEnvs();
});

describe('loadReporter', () => {
  it('with no settings the loader is never called and the reporter is off', async () => {
    let calls = 0;
    const load = () => {
      calls += 1;
      return import('../src/observability/sentry.ts');
    };

    const reporter = await loadReporter(null, 'abc1234', load);

    expect(calls).toBe(0);
    expect(reporter).toBe(noReporter);
    expect(reporter.enabled).toBe(false);
  });

  it('with settings the loader is called once, with the release', async () => {
    const made: unknown[] = [];
    const fake = {
      enabled: true,
      report: () => undefined,
      reportCrash: () => undefined,
      close: () => Promise.resolve(),
    };

    const reporter = await loadReporter({ dsn: DSN, environment: 'production' }, 'abc1234', () =>
      Promise.resolve({
        scrubEvent,
        createSentryReporter: (options) => {
          made.push(options);
          return fake;
        },
      }),
    );

    expect(reporter).toBe(fake);
    expect(made).toEqual([{ dsn: DSN, environment: 'production', release: 'abc1234' }]);
  });

  it('noReporter.report, reportCrash and close do nothing and never throw', async () => {
    expect(noReporter.enabled).toBe(false);
    expect(() => {
      noReporter.report(new Error('nothing'), { requestId: 'req_1' });
      noReporter.reportCrash(new Error('nothing'), 'uncaughtException');
    }).not.toThrow();
    await expect(noReporter.close(REPORTER_CLOSE_MS)).resolves.toBeUndefined();
  });

  it("the reporter's close fits between the server's stop and Fly's kill at 5 s", () => {
    expect(SHUTDOWN_DEADLINE_MS + REPORTER_CLOSE_MS).toBeLessThan(5_000);
  });
});

describe('the Sentry reporter', () => {
  it('a 500 sends one event with the release, the environment and the tags request_id and endpoint', async () => {
    const { envelopes, transport } = recordingTransport();
    const reporter = sentryReporter(transport);
    const app = testApp(
      {
        getThing: () => {
          throw new Error('boom');
        },
      },
      { reporter },
    );

    const response = await app.request('/things/abc');
    await reporter.close(1_000);

    expect(reporter.enabled).toBe(true);
    expect(response.status).toBe(500);
    expect(eventsOf(envelopes)).toEqual([
      expect.objectContaining({
        release: 'abc1234',
        environment: 'preview',
        tags: {
          request_id: response.headers.get('x-request-id'),
          endpoint: 'things.get',
          method: 'GET',
        },
      }),
    ]);
  });

  it('the event holds no request, no user and no server name, and its text holds none of the header, cookie, query, body or address values sent', async () => {
    const { envelopes, transport } = recordingTransport();
    const reporter = sentryReporter(transport);
    const app = testApp(
      {
        createThing: () => {
          throw new Error('boom');
        },
      },
      { reporter, clientIpHeader: 'X-Client-Address' },
    );
    // A real socket, so that an instrumented server would have an address to read.
    const server = await startServer(app.fetch, { port: 0, hostname: '127.0.0.1' });
    try {
      const response = await fetch(
        `http://127.0.0.1:${String(server.port)}/things?q=do-not-send-query&token=do-not-send-token`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'User-Agent': 'do-not-send-agent',
            'X-Note': 'do-not-send-header',
            Authorization: 'Bearer do-not-send-bearer',
            Cookie: 'theme=do-not-send-cookie; sid=do-not-send-session',
            'X-Client-Address': '203.0.113.79',
            'X-Forwarded-For': '203.0.113.77',
            'CF-Connecting-IP': '203.0.113.78',
          },
          body: JSON.stringify({ name: 'do-not-send-body' }),
        },
      );
      expect(response.status).toBe(500);
      await response.arrayBuffer();
    } finally {
      await server.stop(1_000);
    }
    await reporter.close(1_000);

    const events = eventsOf(envelopes);
    expect(events).toHaveLength(1);
    const [event] = events;
    expect(event?.tags).toMatchObject({ endpoint: 'things.create', method: 'POST' });
    expect(event).not.toHaveProperty('request');
    expect(event).not.toHaveProperty('user');
    expect(event).not.toHaveProperty('server_name');
    const text = envelopes.join('\n');
    for (const sent of ['do-not-send', '203.0.113.', '127.0.0.1', '/things']) {
      expect(text).not.toContain(sent);
    }
  });

  it("an error's message never leaves", async () => {
    const { envelopes, transport } = recordingTransport();
    const reporter = sentryReporter(transport);
    // One line, then each message whose later lines the parser would read as frames.
    const messages = [
      'duplicate key (email)=(do-not-send@example.com)',
      ...Object.values(MULTI_LINE_MESSAGES),
    ];
    let message = '';
    const failingHandler = () => {
      throw new TypeError(message);
    };
    const app = testApp({ getThing: failingHandler }, { reporter });

    for (const next of messages) {
      message = next;
      await app.request('/things/abc');
    }
    await reporter.close(1_000);

    const events = eventsOf(envelopes);
    expect(events).toHaveLength(messages.length);
    for (const event of events) {
      const [exception] = event.exception?.values ?? [];
      expect(exception?.type).toBe('TypeError');
      expect(exception?.value).toBe('[withheld]');
      const frames = exception?.stacktrace?.frames ?? [];
      // The real frames still go: the function that threw, with its file and line.
      expect(frames.map((frame) => frame.function)).toContain('failingHandler');
      expectRealFrames(frames);
    }
    expect(envelopes.join('\n')).not.toContain('do-not-send');
  });

  it('a database error is tagged with its SQLSTATE, constraint and table, and neither the envelope nor the log holds its text (ADR 0099)', async () => {
    const { envelopes, transport } = recordingTransport();
    const reporter = sentryReporter(transport);
    const logger = recordingLogger();
    // In the wrapper's message, its SQL and parameters, and pg's message, detail, hint and where.
    const marker = 'do-not-send-db';
    const app = testApp(
      {
        getThing: () => {
          throw uniqueViolation(marker);
        },
      },
      { reporter, logger },
    );

    const response = await app.request('/things/abc');
    await reporter.close(1_000);

    expect(response.status).toBe(500);
    const [event] = eventsOf(envelopes);
    expect(event?.tags).toEqual({
      request_id: response.headers.get('x-request-id'),
      endpoint: 'things.get',
      method: 'GET',
      sqlstate: '23505',
      constraint: 'players_email_key',
      table: 'players',
    });
    expect(logger.logged).toHaveLength(1);
    expect(logger.logged[0]?.fields).toMatchObject({
      sqlstate: '23505',
      constraint: 'players_email_key',
    });
    expect(envelopes.join('\n')).not.toContain(marker);
    expect(JSON.stringify(logger.logged)).not.toContain(marker);
  });

  it('a thrown value that is not an Error leaves nothing of itself', async () => {
    const { envelopes, transport } = recordingTransport();
    const reporter = sentryReporter(transport);

    // The SDK serializes a plain object into the event's `extra`.
    reporter.report({ email: 'do-not-send@example.com' }, { requestId: 'req_1' });
    reporter.report('do-not-send as a string', { requestId: 'req_2' });
    await reporter.close(1_000);

    expect(eventsOf(envelopes)).toHaveLength(2);
    expect(envelopes.join('\n')).not.toContain('do-not-send');
  });

  // What the SDK's own process integrations sent, before BE-08 replaced them (ADR 0087).
  it.each([
    { origin: 'uncaughtException', mechanism: 'auto.node.onuncaughtexception' },
    { origin: 'unhandledRejection', mechanism: 'auto.node.onunhandledrejection' },
  ] as const)(
    'reportCrash sends an $origin as one fatal event, unhandled, with its mechanism and frames and without its message',
    async ({ origin, mechanism }) => {
      const { envelopes, transport } = recordingTransport();
      const reporter = sentryReporter(transport);

      reporter.reportCrash(new RangeError('do-not-send-crash'), origin);
      reporter.reportCrash('do-not-send as a string', origin);
      await reporter.close(1_000);

      const [event, nonError] = eventsOf(envelopes);
      expect(event).toMatchObject({
        level: 'fatal',
        exception: {
          values: [
            {
              type: 'RangeError',
              value: '[withheld]',
              mechanism: { type: mechanism, handled: false },
            },
          ],
        },
      });
      expectRealFrames(event?.exception?.values?.[0]?.stacktrace?.frames ?? []);
      expect(event?.exception?.values?.[0]?.stacktrace?.frames).not.toEqual([]);
      expect(nonError).toMatchObject({ level: 'fatal' });
      expect(eventsOf(envelopes)).toHaveLength(2);
      expect(envelopes.join('\n')).not.toContain('do-not-send');
    },
  );

  it('the same error three times is three events', async () => {
    const { envelopes, transport } = recordingTransport();
    const reporter = sentryReporter(transport);
    const app = testApp(
      {
        getThing: () => {
          throw new Error('the same every time');
        },
      },
      { reporter },
    );

    for (let request = 0; request < 3; request += 1) await app.request('/things/abc');
    await reporter.close(1_000);

    expect(eventsOf(envelopes)).toHaveLength(3);
  });

  it('only event items are sent: no session, no transaction, no log', async () => {
    const { envelopes, transport } = recordingTransport();
    const reporter = sentryReporter(transport);
    const app = testApp(
      {
        getThing: () => {
          throw new Error('boom');
        },
        markThing: () => {
          throw new RangeError('boom');
        },
      },
      { reporter },
    );

    await app.request('/things/abc');
    await app.request('/things/abc/mark', { method: 'PUT' });
    await reporter.close(1_000);

    const items = itemsOf(envelopes);
    expect(items).toHaveLength(2);
    expect(items.map(({ type }) => type)).toEqual(['event', 'event']);
  });

  it('a 4xx sends nothing', async () => {
    const { envelopes, transport } = recordingTransport();
    const reporter = sentryReporter(transport);
    const app = testApp(
      {
        getThing: () => {
          throw new ApiError('forbidden');
        },
        createThing: () => ({ status: 201, body: { thingId: 'abc', name: 'Kettle' } }),
      },
      { reporter },
    );

    expect((await app.request('/things/abc')).status).toBe(403);
    expect((await app.request('/things/not%20an%20id')).status).toBe(400);
    const badJson = { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{' };
    expect((await app.request('/things', badJson)).status).toBe(400);
    expect((await app.request('/nothing-here')).status).toBe(404);
    expect((await app.request('/me/thing')).status).toBe(401);
    await reporter.close(1_000);

    expect(envelopes).toEqual([]);
  });

  it('close resolves within its timeout when the transport never answers', async () => {
    let sends = 0;
    // Neither a send nor a flush ever settles, whatever timeout the SDK passes it.
    const reporter = sentryReporter(() => ({
      send: () => {
        sends += 1;
        return new Promise<never>(() => undefined);
      },
      flush: () => new Promise<never>(() => undefined),
    }));
    reporter.report(new Error('stuck'), {});
    // Let the event reach the transport, so the close has a request in flight to wait on.
    await new Promise((resolve) => setImmediate(resolve));

    const started = performance.now();
    await reporter.close(100);
    const elapsed = performance.now() - started;

    expect(sends).toBe(1);
    expect(elapsed).toBeLessThan(100 + 150);
  });

  it('no module hook is registered', () => {
    const { transport } = recordingTransport();
    sentryReporter(transport);

    // `init` marks this global first thing when it registers the hooks that rewrite Hono.
    expect(Reflect.get(globalThis, '__SENTRY_ORCHESTRION__')).toBeUndefined();
  });

  it('init turns every dataCollection key off, loads no default integration, propagates no trace, reads no host name, and no environment variable turns on Spotlight, debug logging or tracing', () => {
    // Each is read by `init` when its option is left out.
    vi.stubEnv('SENTRY_SPOTLIGHT', 'http://spotlight.invalid:8969/stream');
    vi.stubEnv('SENTRY_DEBUG', 'true');
    vi.stubEnv('SENTRY_TRACES_SAMPLE_RATE', '1');
    // Read before `os.hostname()`, which `includeServerName: false` keeps from being read too.
    vi.stubEnv('SENTRY_NAME', 'do-not-send-host');
    const { transport } = recordingTransport();
    sentryReporter(transport);

    const options = Sentry.getClient()?.getOptions();
    expect(options).toMatchObject({
      dsn: DSN,
      environment: 'preview',
      release: 'abc1234',
      defaultIntegrations: false,
      enableRuntimeChannelInjection: false,
      tracePropagationTargets: [],
      traceLifecycle: 'static',
      spotlight: false,
      debug: false,
      tracesSampleRate: 0,
      includeServerName: false,
      dataCollection: {
        userInfo: false,
        cookies: false,
        httpHeaders: false,
        httpBodies: [],
        urlQueryParams: false,
        graphQL: { document: false, variables: false },
        genAI: { inputs: false, outputs: false },
        mcp: { inputs: false, outputs: false },
        databaseQueryData: false,
        queues: false,
        stackFrameVariables: false,
        frameContextLines: 0,
      },
    });
    // The Node client's own option, which the core type doesn't declare.
    expect(Reflect.get(options ?? {}, 'serverName')).toBeUndefined();
    // No Spotlight integration posting envelopes to the address in SENTRY_SPOTLIGHT.
    expect(options?.integrations).toEqual([]);
    expect(options?.beforeSend).toBe(scrubEvent);
  });

  it('scrubEvent replaces every exception value and keeps only the allowed fields', () => {
    const sdk = { name: 'sentry.javascript.node', version: '11.24.0' };
    const event: ErrorEvent = {
      type: undefined,
      event_id: '0123456789abcdef0123456789abcdef',
      timestamp: 1_765_000_000,
      platform: 'node',
      level: 'error',
      release: 'abc1234',
      environment: 'preview',
      sdk,
      exception: {
        values: [
          {
            type: 'Error',
            value: 'do-not-send (a)',
            module: 'do-not-send-module',
            mechanism: { type: 'generic', handled: true, data: { note: 'do-not-send-data' } },
            stacktrace: {
              frames: [
                { function: 'handler', lineno: 3, vars: { email: 'do-not-send@example.com' } },
              ],
            },
          },
          { type: 'TypeError', value: 'do-not-send (b)' },
        ],
      },
      tags: {
        request_id: 'req_1',
        endpoint: 'things.get',
        method: 'GET',
        sqlstate: '23505',
        constraint: 'players_email_key',
        table: 'players',
        note: 'do-not-send-tag',
        column: 'do-not-send-column',
      },
      contexts: {
        runtime: { name: 'node', version: 'v26.13.1', raw_description: 'do-not-send-runtime' },
        os: { name: 'do-not-send-os' },
        trace: { trace_id: '0123456789abcdef0123456789abcdef', span_id: '0123456789abcdef' },
      },
      request: { url: 'https://api.example.com/do-not-send', cookies: { sid: 'do-not-send' } },
      user: { ip_address: '203.0.113.9' },
      server_name: 'do-not-send-host',
      // Where the SDK serializes a thrown value that is not an Error.
      extra: { __serialized__: { email: 'do-not-send@example.com' } },
      breadcrumbs: [{ message: 'do-not-send-breadcrumb' }],
      fingerprint: ['do-not-send-fingerprint'],
      message: 'do-not-send-message',
      logentry: { message: 'do-not-send-logentry' },
      modules: { 'do-not-send-module': '1.0.0' },
      transaction: 'do-not-send-transaction',
      dist: 'do-not-send-dist',
      sdkProcessingMetadata: { normalizedRequest: { url: 'https://api.example.com/do-not-send' } },
    };

    const scrubbed = scrubEvent(event, {});

    // No original error in the hint, and two exceptions: no frames for either.
    expect(scrubbed).toEqual({
      type: undefined,
      event_id: '0123456789abcdef0123456789abcdef',
      timestamp: 1_765_000_000,
      platform: 'node',
      level: 'error',
      release: 'abc1234',
      environment: 'preview',
      sdk,
      exception: {
        values: [
          { type: 'Error', value: '[withheld]', mechanism: { type: 'generic', handled: true } },
          { type: 'TypeError', value: '[withheld]' },
        ],
      },
      tags: {
        request_id: 'req_1',
        endpoint: 'things.get',
        method: 'GET',
        sqlstate: '23505',
        constraint: 'players_email_key',
        table: 'players',
      },
      contexts: { runtime: { name: 'node', version: 'v26.13.1' } },
    });
    expect(JSON.stringify(scrubbed)).not.toContain('do-not-send');
  });

  it('a marker put in every other field through the scope is found nowhere in the event', async () => {
    const { envelopes, transport } = recordingTransport();
    const reporter = sentryReporter(transport);

    Sentry.withScope((scope) => {
      scope.setUser({ id: 'do-not-send-user', email: 'do-not-send@example.com' });
      scope.setTag('note', 'do-not-send-tag');
      scope.setExtra('note', 'do-not-send-extra');
      scope.setContext('device', { name: 'do-not-send-device' });
      scope.setFingerprint(['do-not-send-fingerprint']);
      scope.setTransactionName('do-not-send-transaction');
      scope.addBreadcrumb({ message: 'do-not-send-breadcrumb' });
      // The fields no scope method sets, as an integration's event processor would set them.
      scope.addEventProcessor((event) => ({
        ...event,
        message: 'do-not-send-message',
        logentry: { message: 'do-not-send-logentry' },
        modules: { 'do-not-send-module': '1.0.0' },
        request: { url: 'https://api.example.com/do-not-send' },
        server_name: 'do-not-send-host',
        dist: 'do-not-send-dist',
        contexts: {
          ...event.contexts,
          runtime: { ...event.contexts?.runtime, raw_description: 'do-not-send-runtime' },
        },
      }));
      reporter.report(new Error('boom'), {
        requestId: 'req_1',
        endpoint: 'things.get',
        method: 'GET',
      });
    });
    await reporter.close(1_000);

    const [event] = eventsOf(envelopes);
    expect(Object.keys(event ?? {}).sort()).toEqual([
      'contexts',
      'environment',
      'event_id',
      'exception',
      'level',
      'platform',
      'release',
      'sdk',
      'tags',
      'timestamp',
    ]);
    expect(event?.tags).toEqual({ request_id: 'req_1', endpoint: 'things.get', method: 'GET' });
    expect(event?.contexts).toEqual({ runtime: { name: 'node', version: process.version } });
    expect(envelopes.join('\n')).not.toContain('do-not-send');
  });

  describe('scrubEvent rebuilds the frames from the original error', () => {
    // A frame V8 writes, and a native one with no line number, which is dropped.
    const FRAME_LINES = '    at handler (/app/src/routes.ts:3:7)\n    at new Promise (<anonymous>)';
    const REAL_FRAME = {
      filename: '/app/src/routes.ts',
      function: 'handler',
      lineno: 3,
      colno: 7,
      in_app: true,
    };

    /** An error with the stack V8 writes: the `Name: message` header, then the frames. */
    function errorWithStack(message: string): Error {
      const error = new Error(message);
      error.stack = `${String(error)}\n${FRAME_LINES}`;
      return error;
    }

    /** The event the SDK builds from an error: every line of the stack but the first parsed. */
    function eventFrom(error: Error): ErrorEvent {
      const frames = Sentry.defaultStackParser(error.stack ?? '', 1);
      return {
        type: undefined,
        exception: { values: [{ type: error.name, value: error.message, stacktrace: { frames } }] },
      };
    }

    it.each([
      { kind: 'a one-line message', message: 'boom' },
      ...Object.entries(MULTI_LINE_MESSAGES).map(([kind, message]) => ({
        kind: `a message with ${kind}`,
        message,
      })),
    ])('$kind: only the frames below the header, each with a line number', ({ message }) => {
      const error = errorWithStack(message);
      const event = eventFrom(error);

      const scrubbed = scrubEvent(event, { originalException: error });

      expect(scrubbed.exception?.values).toEqual([
        {
          type: 'Error',
          value: '[withheld]',
          stacktrace: { frames: [expect.objectContaining(REAL_FRAME)] },
        },
      ]);
      expect(JSON.stringify(scrubbed)).not.toContain('do-not-send');
    });

    it.each([
      {
        kind: 'its name was changed after the stack was written',
        make: () => {
          const error = errorWithStack('boom');
          error.name = 'DatabaseError';
          return { original: error, event: eventFrom(error) };
        },
      },
      {
        kind: 'its message was cut after the stack was written',
        make: () => {
          const error = errorWithStack(MULTI_LINE_MESSAGES['a line with "at" in it']);
          error.message = 'save failed';
          return { original: error, event: eventFrom(error) };
        },
      },
      {
        kind: 'its stack was written by a custom prepareStackTrace',
        make: () => {
          const error = new Error('boom');
          error.stack = `boom\n${FRAME_LINES}`;
          return { original: error, event: eventFrom(error) };
        },
      },
      {
        kind: 'the thrown value is not an Error',
        make: () => ({
          original: 'do-not-send as a string',
          // The SDK takes its frames from an Error of its own.
          event: eventFrom(errorWithStack('Sentry syntheticException')),
        }),
      },
    ])('no frames at all when $kind', ({ make }) => {
      const { original, event } = make();

      const scrubbed = scrubEvent(event, { originalException: original });

      const [exception] = scrubbed.exception?.values ?? [];
      expect(exception?.value).toBe('[withheld]');
      expect(exception).not.toHaveProperty('stacktrace');
      expect(JSON.stringify(scrubbed)).not.toContain('do-not-send');
    });
  });
});

/** Runs Node on its own, as the image does, with no Vitest handlers in the way. */
function runNode(
  args: readonly string[],
  env: NodeJS.ProcessEnv,
): Promise<{ code: number | null; stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, { env, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8').on('data', (chunk: string) => {
      stdout += chunk;
    });
    child.stderr.setEncoding('utf8').on('data', (chunk: string) => {
      stderr += chunk;
    });
    child.once('error', reject);
    child.once('close', (code) => {
      resolve({ code, stdout, stderr });
    });
  });
}

const url = (path: string): string => new URL(path, import.meta.url).href;
const sentryModule = url('../src/observability/sentry.ts');
const crashModule = url('../src/observability/crash.ts');

/** The environment without any Sentry setting of the test runner's. */
function cleanEnv(extra: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env, ...extra };
  for (const name of ['SENTRY_DSN', 'SENTRY_ENVIRONMENT', 'SENTRY_RELEASE', 'SENTRY_DEBUG']) {
    if (!(name in extra)) Reflect.deleteProperty(env, name);
  }
  return env;
}

describe('the Sentry SDK in a process of its own', () => {
  // Prints every module resolved from @sentry, or our own sentry.ts, as it is resolved.
  const resolveHook = `data:text/javascript,${encodeURIComponent(`
    import { registerHooks } from 'node:module';
    registerHooks({
      resolve(specifier, context, nextResolve) {
        const result = nextResolve(specifier, context);
        if (/\\/@sentry\\/|\\/observability\\/sentry\\.ts$/.test(result.url)) {
          process.stdout.write('resolved ' + result.url + '\\n');
        }
        return result;
      },
    });
  `)}`;
  // main.ts's whole module graph (with no command it prints its usage), then what `api` does.
  const asMainDoes = `
    await import(${JSON.stringify(url('../src/main.ts'))});
    const { readSentry } = await import(${JSON.stringify(url('../src/env.ts'))});
    const { loadReporter } = await import(${JSON.stringify(url('../src/observability/reporter.ts'))});
    const reporter = await loadReporter(readSentry(process.env), 'abc1234');
    console.log('enabled ' + String(reporter.enabled));
    await reporter.close(100);
    process.exitCode = 0;
  `;

  it.each([{}, { SENTRY_DSN: '' }])(
    'with SENTRY_DSN unset or empty, nothing from @sentry is ever resolved: %j',
    async (settings) => {
      const { code, stdout } = await runNode(
        ['--import', resolveHook, '--input-type=module', '-e', asMainDoes],
        cleanEnv(settings),
      );

      expect(code).toBe(0);
      expect(stdout.split('\n')).toEqual(['enabled false', '']);
    },
    15_000,
  );

  it('with SENTRY_DSN set, the same run resolves @sentry/node, so the hook sees it', async () => {
    const { code, stdout } = await runNode(
      ['--import', resolveHook, '--input-type=module', '-e', asMainDoes],
      cleanEnv({ SENTRY_DSN: DSN, SENTRY_ENVIRONMENT: 'development' }),
    );

    expect(code).toBe(0);
    expect(stdout).toContain('enabled true');
    expect(stdout).toMatch(/^resolved .*\/observability\/sentry\.ts$/m);
    expect(stdout).toMatch(/^resolved .*\/@sentry\/node\//m);
  }, 15_000);

  // Our crash handler (BE-08) captures with `reportCrash`, not `report`, so `beforeSend` is what
  // withholds the message, and stderr gets the name and frames alone. It stops the process, as
  // Node does. The uncaught exception's message has every line the parser would read as a frame.
  const uncaughtMessage = ['do-not-send-uncaught', ...Object.values(MULTI_LINE_MESSAGES)].join(
    '\n',
  );
  it.each([
    {
      kind: 'an uncaught exception',
      fail: `setImmediate(() => { throw new TypeError(${JSON.stringify(uncaughtMessage)}); });`,
      type: 'TypeError',
      mechanism: 'auto.node.onuncaughtexception',
    },
    {
      kind: 'an unhandled rejection',
      fail: "void Promise.reject(new RangeError('do-not-send-rejection'));",
      type: 'RangeError',
      mechanism: 'auto.node.onunhandledrejection',
    },
    {
      // A library's own listener: the process stops all the same.
      kind: 'an uncaught exception with another uncaughtException listener',
      fail: `
        process.on('uncaughtException', () => undefined);
        setImmediate(() => { throw new TypeError('do-not-send-uncaught'); });
      `,
      type: 'TypeError',
      mechanism: 'auto.node.onuncaughtexception',
    },
  ])(
    '$kind is reported without its message, nor is it printed, and the process still exits 1',
    async ({ fail, type, mechanism }) => {
      const sink = await envelopeSink();
      try {
        const { code, stderr } = await runNode(
          [
            '--input-type=module',
            '-e',
            `
              const { createSentryReporter } = await import(${JSON.stringify(sentryModule)});
              const { handleProcessCrashes } = await import(${JSON.stringify(crashModule)});
              handleProcessCrashes().reportTo(
                createSentryReporter({
                  dsn: ${JSON.stringify(sink.dsn)},
                  environment: 'development',
                  release: 'abc1234',
                }),
              );
              ${fail}
            `,
          ],
          cleanEnv({}),
        );

        expect(code).toBe(1);
        expect(stderr).toMatch(new RegExp(`^[a-z ]+: ${type} \\(message withheld\\)\n {4}at `));
        expect(stderr).not.toContain('do-not-send');
        expect(eventsOf(sink.envelopes)).toHaveLength(1);
        const [event] = eventsOf(sink.envelopes);
        expect(event).toMatchObject({ level: 'fatal' });
        const [exception] = event?.exception?.values ?? [];
        expect(exception).toMatchObject({
          type,
          value: '[withheld]',
          mechanism: { type: mechanism, handled: false },
        });
        const frames = exception?.stacktrace?.frames ?? [];
        expect(frames).not.toEqual([]);
        expectRealFrames(frames);
        expect(event).not.toHaveProperty('server_name');
        expect(sink.envelopes.join('\n')).not.toContain('do-not-send');
      } finally {
        await sink.close();
      }
    },
    15_000,
  );
});
