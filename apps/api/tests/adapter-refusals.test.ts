import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.ts';
import { createLogger } from '../src/observability/log.ts';
import type { Logger } from '../src/observability/log.ts';
import type { ErrorReporter } from '../src/observability/reporter.ts';
import { createMemoryStore } from '../src/rate-limit/store.ts';
import type { RateLimitStore } from '../src/rate-limit/store.ts';
import { LINGER_MAX_BYTES, LINGER_MAX_MS, startServer } from '../src/server.ts';
import type { RunningServer } from '../src/server.ts';
import {
  MiB,
  answersIn,
  chunkedHead,
  flood,
  forgetAnswers,
  nextAnswer,
  open,
  unwatchAnswers,
  watchAnswers,
  within,
} from './sockets.ts';
import { NOW, recordingReporter } from './support.ts';

// @hono/node-server refuses a request it can't build a URL for (a backslash in the path, a Host
// with a space, `OPTIONS *`) before the app sees it. Left to the adapter, that refusal is an
// empty 400 that nobody counts, on a connection kept alive whose body Node reads without bound.
// The server sends it through the app instead (BE-07, ADR 0095): counted by address, answered
// 400 invalid_request or 429, logged, and closed after the bounded linger.

const ADDRESS_MAX = 300;
const MINUTE_MS = 60_000;

beforeAll(watchAnswers);
afterAll(unwatchAnswers);

const running: RunningServer[] = [];

afterEach(async () => {
  await Promise.all(running.splice(0).map((server) => server.stop(0)));
  forgetAnswers();
});

/** A memory store that keeps the key of every hit. */
function recordingStore(): RateLimitStore & { readonly keys: string[] } {
  const store = createMemoryStore();
  const keys: string[] = [];
  return {
    keys,
    hit: (key, windowMs, nowMs, overflowKey) => {
      keys.push(key);
      return store.hit(key, windowMs, nowMs, overflowKey);
    },
  };
}

async function start(
  deps: { logger?: Logger; reporter?: ErrorReporter; rateLimitStore?: RateLimitStore } = {},
): Promise<RunningServer> {
  const app = createApp({ commit: 'abc1234', now: () => NOW, ...deps });
  const server = await startServer(app.fetch, { port: 0, hostname: '127.0.0.1' });
  running.push(server);
  return server;
}

/** Each kind of target the adapter refuses, as a whole request with a small body. */
const refused = [
  {
    name: 'POST /a\\b',
    request: 'POST /a\\b HTTP/1.1\r\nHost: localhost\r\nContent-Length: 2\r\n\r\n{}',
  },
  { name: 'Host: a b', request: 'GET /health HTTP/1.1\r\nHost: a b\r\n\r\n' },
  { name: 'OPTIONS *', request: 'OPTIONS * HTTP/1.1\r\nHost: localhost\r\n\r\n' },
  {
    name: 'TRACE /a\\b, a method a Request refuses',
    request: 'TRACE /a\\b HTTP/1.1\r\nHost: localhost\r\n\r\n',
  },
];

describe('a request the adapter refuses (BE-07)', () => {
  it.each(refused)(
    '$name is answered 400 invalid_request with Connection: close, and its connection closes',
    async ({ request }) => {
      const server = await start();
      const caller = await open(server.port, { halfOpen: false });
      caller.socket.write(request);

      const closedAt = await within(caller.closed, LINGER_MAX_MS + 2_500);

      expect(closedAt).not.toBe(Number.POSITIVE_INFINITY);
      expect(answersIn(caller)).toEqual({
        statuses: ['HTTP/1.1 400'],
        connection: ['Connection: close'],
      });
      expect(caller.received()).toContain('"code":"invalid_request"');
    },
  );

  it('a refused request is counted by its address, and past the limit is answered 429', async () => {
    const rateLimitStore = recordingStore();
    const server = await start({ rateLimitStore });
    const first = await open(server.port, { halfOpen: false });
    first.socket.write(refused[0]?.request ?? '');
    await first.closed;

    expect(rateLimitStore.keys).toHaveLength(1);
    const key = rateLimitStore.keys[0] ?? '';
    expect(key.endsWith(':127.0.0.1')).toBe(true);

    for (let hits = 1; hits < ADDRESS_MAX; hits += 1) {
      await rateLimitStore.hit(key, MINUTE_MS, NOW, 'overflow');
    }
    const last = await open(server.port, { halfOpen: false });
    last.socket.write(refused[1]?.request ?? '');
    await last.closed;

    expect(answersIn(last)).toEqual({
      statuses: ['HTTP/1.1 429'],
      connection: ['Connection: close'],
    });
    expect(last.received()).toMatch(/^retry-after: \d+\r$/im);
    expect(last.received()).toContain('"code":"rate_limited"');
  });

  it('POST /a\\b streaming a large body: the caller gets its 400 first, and the server reads at most LINGER_MAX_BYTES more before it closes', async () => {
    const server = await start();
    const caller = await open(server.port, { halfOpen: true });
    const answered = nextAnswer();
    caller.socket.write(chunkedHead('POST /a\\b'));

    void flood(caller.socket, 16 * MiB);
    const answer = await answered;
    const closedAt = await within(answer.closed, LINGER_MAX_MS + 2_500);
    await caller.closed;

    expect(answersIn(caller)).toEqual({
      statuses: ['HTTP/1.1 400'],
      connection: ['Connection: close'],
    });
    expect(closedAt - answer.answeredAt).toBeGreaterThanOrEqual(LINGER_MAX_MS - 50);
    expect(closedAt - answer.answeredAt).toBeLessThan(LINGER_MAX_MS + 2_500);
    expect(answer.socket.bytesRead - answer.readAtAnswer).toBeLessThanOrEqual(LINGER_MAX_BYTES);
  });

  it('a request pipelined behind a refused one is never answered', async () => {
    const server = await start();
    const caller = await open(server.port, { halfOpen: false });
    caller.socket.write(
      'POST /a\\b HTTP/1.1\r\nHost: localhost\r\nContent-Length: 0\r\n\r\n' +
        'GET /health HTTP/1.1\r\nHost: localhost\r\n\r\n',
    );
    await caller.closed;

    expect(answersIn(caller)).toEqual({
      statuses: ['HTTP/1.1 400'],
      connection: ['Connection: close'],
    });
  });

  it("a refused request's log line names no endpoint and holds neither the address nor the target, and nothing is reported", async () => {
    const lines: string[] = [];
    const reporter = recordingReporter();
    const server = await start({
      logger: createLogger(
        (line) => lines.push(line),
        () => NOW,
      ),
      reporter,
    });
    for (const { request } of refused) {
      const caller = await open(server.port, { halfOpen: false });
      caller.socket.write(request);
      await caller.closed;
    }

    const answered = lines.map((line) => JSON.parse(line) as Record<string, unknown>);
    expect(answered.map(({ status }) => status)).toEqual([400, 400, 400, 400]);
    // The request log's word for no endpoint.
    expect(answered.map(({ endpoint }) => endpoint)).toEqual(['none', 'none', 'none', 'none']);
    for (const text of ['127.0.0.1', 'a\\\\b', 'a b', '*']) {
      expect(lines.filter((line) => line.includes(text))).toEqual([]);
    }
    expect(reporter.reported).toEqual([]);
  });

  it('a refusal whose app fetch rejects closes the connection, and nothing is left unhandled', async () => {
    const server = await startServer(() => Promise.reject(new Error('the app failed')), {
      port: 0,
      hostname: '127.0.0.1',
    });
    running.push(server);
    const caller = await open(server.port, { halfOpen: false });
    caller.socket.write(refused[0]?.request ?? '');

    const closedAt = await within(caller.closed, 2_000);

    expect(closedAt).not.toBe(Number.POSITIVE_INFINITY);
    expect(caller.received()).toBe('');
  });

  it('a header named like the mark does not make a parseable request a refusal', async () => {
    const server = await start();
    const caller = await open(server.port, { halfOpen: false });
    caller.socket.write(
      'GET /config HTTP/1.1\r\nHost: localhost\r\nX-Refused-By-Adapter: 1\r\nConnection: close\r\n\r\n',
    );
    await caller.closed;

    expect(answersIn(caller).statuses).toEqual(['HTTP/1.1 200']);
  });
});
