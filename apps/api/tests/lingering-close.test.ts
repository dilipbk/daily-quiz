import { subscribe, unsubscribe } from 'node:diagnostics_channel';
import { connect } from 'node:net';
import type { Socket } from 'node:net';
import { Hono } from 'hono';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.ts';
import { LINGER_MAX_BYTES, LINGER_MAX_MS, startServer } from '../src/server.ts';
import type { Fetch, LingerTimer, RunningServer } from '../src/server.ts';
import { testApp } from './support.ts';

// An answer given before the request's body was read (401, 403, 429, 413) leaves the rest of the
// body on the wire. The server then reads and drops at most LINGER_MAX_BYTES of it, and closes the
// connection LINGER_MAX_MS after the answer, so the caller can still read its answer while it
// sends (RFC 9112 §9.6). Over real sockets, measured on the server's side of each connection.

const MiB = 1024 * 1024;

interface Answer {
  /** The server's side of the connection. */
  readonly socket: Socket;
  /** What the connection had read when the answer finished, and when that was. */
  readonly readAtAnswer: number;
  readonly answeredAt: number;
  /** Resolves with when the server's side of the connection closed. */
  readonly closed: Promise<number>;
}

const waiting: ((answer: Answer) => void)[] = [];
const onAnswer = (message: unknown): void => {
  const { socket } = message as { socket: Socket };
  const closed = new Promise<number>((resolve) => {
    socket.once('close', () => {
      resolve(performance.now());
    });
  });
  waiting.shift()?.({
    socket,
    readAtAnswer: socket.bytesRead,
    answeredAt: performance.now(),
    closed,
  });
};

/** The next answer the server finishes. */
function nextAnswer(): Promise<Answer> {
  return new Promise((resolve) => waiting.push(resolve));
}

beforeAll(() => {
  subscribe('http.server.response.finish', onAnswer);
});

afterAll(() => {
  unsubscribe('http.server.response.finish', onAnswer);
});

const running: RunningServer[] = [];

afterEach(async () => {
  await Promise.all(running.splice(0).map((server) => server.stop(0)));
  waiting.length = 0;
});

/** The real app by default: its refusals come before any body is read. */
async function start(fetch?: Fetch, lingerTimer?: LingerTimer): Promise<RunningServer> {
  const server = await startServer(fetch ?? createApp({ commit: 'abc1234' }).fetch, {
    port: 0,
    hostname: '127.0.0.1',
    lingerTimer,
  });
  running.push(server);
  return server;
}

interface Caller {
  readonly socket: Socket;
  /** Everything the server sent, as text. */
  readonly received: () => string;
  readonly closed: Promise<void>;
}

/**
 * A raw connection. A half-open one goes on sending after the server's FIN, as a caller set on
 * pushing its body would; it learns the server has closed only when a write fails.
 */
async function open(port: number, { halfOpen }: { halfOpen: boolean }): Promise<Caller> {
  const socket = connect({ port, host: '127.0.0.1', allowHalfOpen: halfOpen });
  // Writing once the server has closed fails with EPIPE or ECONNRESET: expected here.
  socket.on('error', () => undefined);
  let received = '';
  socket.setEncoding('latin1');
  socket.on('data', (chunk: string) => (received += chunk));
  const closed = new Promise<void>((resolve) => {
    socket.once('close', () => {
      resolve();
    });
  });
  await new Promise<void>((resolve) => {
    socket.once('connect', () => {
      resolve();
    });
  });
  return { socket, received: () => received, closed };
}

/** Writes chunked body frames of 64 KiB as fast as the socket takes them, up to `limit` bytes. */
async function flood(socket: Socket, limit: number): Promise<void> {
  const frame = Buffer.concat([
    Buffer.from('10000\r\n'),
    Buffer.alloc(65_536, 0x20),
    Buffer.from('\r\n'),
  ]);
  while (!socket.destroyed && socket.bytesWritten < limit) {
    if (!socket.write(frame)) {
      await new Promise<void>((resolve) => {
        const done = (): void => {
          socket.off('drain', done);
          socket.off('close', done);
          resolve();
        };
        socket.on('drain', done);
        socket.on('close', done);
      });
    }
  }
  // The body never ends, but the caller stops: a server that reads it all closes here.
  if (!socket.destroyed) socket.end();
}

/** What `closed` resolves with, or Infinity if it is still pending after `ms`. */
async function within(closed: Promise<number>, ms: number): Promise<number> {
  let timer: NodeJS.Timeout | undefined;
  const late = new Promise<number>((resolve) => {
    timer = setTimeout(() => {
      resolve(Number.POSITIVE_INFINITY);
    }, ms);
  });
  try {
    return await Promise.race([closed, late]);
  } finally {
    clearTimeout(timer);
  }
}

/** The status lines and `Connection` fields of every answer the caller received. */
function answersIn(caller: Caller): { statuses: string[]; connection: string[] } {
  // A body ends without a line break, so the next status line follows it on the same line.
  return {
    statuses: caller.received().match(/HTTP\/1\.1 \d+/g) ?? [],
    connection: caller.received().match(/^connection: \S+/gim) ?? [],
  };
}

const chunkedHead = (head: string): string =>
  `${head} HTTP/1.1\r\nHost: localhost\r\nContent-Type: application/json\r\n` +
  'Transfer-Encoding: chunked\r\n\r\n';

/** A test endpoint that reads its body, up to the cap of 64 KiB. */
const createsThings = testApp({
  createThing: (input) => ({ body: { thingId: 'thing_1', name: input.body.name } }),
});

/** Refusals given before the body is read, or before all of it is (413 at the cap). */
const refusals = [
  { head: 'POST /sessions', status: 401, code: 'unauthenticated', fetch: undefined },
  { head: 'GET /me', status: 401, code: 'unauthenticated', fetch: undefined },
  { head: 'POST /things', status: 413, code: 'payload_too_large', fetch: createsThings.fetch },
];

describe('a request body left unread by its answer', () => {
  it.each(refusals)(
    '$head streaming a large body: the caller gets its $status first, and the server reads at most LINGER_MAX_BYTES more before it closes',
    async ({ head, status, code, fetch }) => {
      const server = await start(fetch);
      const caller = await open(server.port, { halfOpen: true });
      const answered = nextAnswer();
      caller.socket.write(chunkedHead(head));

      void flood(caller.socket, 16 * MiB);
      const answer = await answered;
      const closedAt = await within(answer.closed, LINGER_MAX_MS + 2_500);
      await caller.closed;

      expect(answersIn(caller)).toEqual({
        statuses: [`HTTP/1.1 ${String(status)}`],
        connection: ['Connection: close'],
      });
      expect(caller.received()).toContain(`"code":"${code}"`);
      // The caller went on sending, so the connection stayed open until LINGER_MAX_MS, and no
      // more than LINGER_MAX_BYTES of the body was read in that time.
      expect(closedAt - answer.answeredAt).toBeGreaterThanOrEqual(LINGER_MAX_MS - 50);
      expect(closedAt - answer.answeredAt).toBeLessThan(LINGER_MAX_MS + 2_500);
      expect(answer.socket.bytesRead - answer.readAtAnswer).toBeLessThanOrEqual(LINGER_MAX_BYTES);
    },
  );

  it.each(['POST /sessions', 'GET /me'])(
    '%s whose caller stops part-way through its body: the connection closes LINGER_MAX_MS after the answer',
    async (head) => {
      const server = await start();
      const caller = await open(server.port, { halfOpen: true });
      const answered = nextAnswer();
      caller.socket.write(
        `${head} HTTP/1.1\r\nHost: localhost\r\nContent-Type: application/json\r\n` +
          `Content-Length: ${String(MiB)}\r\n\r\n${' '.repeat(1000)}`,
      );

      const answer = await answered;
      // Well inside Node's own keep-alive timeout of 5 s, plus room for a loaded machine.
      const closedAt = await within(answer.closed, LINGER_MAX_MS + 2_500);

      expect(answersIn(caller)).toEqual({
        statuses: ['HTTP/1.1 401'],
        connection: ['Connection: close'],
      });
      // Timers may fire up to a millisecond early; the margin covers that.
      expect(closedAt - answer.answeredAt).toBeGreaterThanOrEqual(LINGER_MAX_MS - 50);
      expect(closedAt - answer.answeredAt).toBeLessThan(LINGER_MAX_MS + 2_500);
    },
  );

  it('POST /sessions whose caller closes during the linger: the connection closes then, with no error, and its timer is cleared', async () => {
    // The linger's own timer, watched through its seam: @hono/node-server arms a timer of 500 ms
    // of its own on the same refused request, so the global setTimeout can't tell the two apart.
    const armed: { readonly ms: number; readonly timer: NodeJS.Timeout }[] = [];
    const cleared: NodeJS.Timeout[] = [];
    const server = await start(undefined, {
      set: (close, ms) => {
        const timer = setTimeout(close, ms);
        armed.push({ ms, timer });
        return timer;
      },
      clear: (timer) => {
        cleared.push(timer);
        clearTimeout(timer);
      },
    });
    const caller = await open(server.port, { halfOpen: true });
    // The caller closes its side as soon as the server has closed its own, after the answer.
    caller.socket.once('end', () => {
      caller.socket.end();
    });
    const answered = nextAnswer();
    caller.socket.write(
      'POST /sessions HTTP/1.1\r\nHost: localhost\r\nContent-Type: application/json\r\n' +
        `Content-Length: ${String(MiB)}\r\n\r\n${' '.repeat(1000)}`,
    );

    const answer = await answered;
    const errors: unknown[] = [];
    answer.socket.on('error', (error) => errors.push(error));
    const closedAt = await within(answer.closed, LINGER_MAX_MS + 2_500);
    await caller.closed;

    expect(answersIn(caller)).toEqual({
      statuses: ['HTTP/1.1 401'],
      connection: ['Connection: close'],
    });
    expect(closedAt - answer.answeredAt).toBeLessThan(LINGER_MAX_MS);
    expect(errors).toEqual([]);
    expect(armed.map(({ ms }) => ms)).toEqual([LINGER_MAX_MS]);
    expect(cleared).toEqual(armed.map(({ timer }) => timer));
  });

  it('a POST whose body the pipeline read keeps its connection for the next request', async () => {
    const server = await start(createsThings.fetch);
    const caller = await open(server.port, { halfOpen: false });
    const body = JSON.stringify({ name: 'Kettle' });

    caller.socket.write(
      `${chunkedHead('POST /things')}${body.length.toString(16)}\r\n${body}\r\n0\r\n\r\n` +
        'POST /things HTTP/1.1\r\nHost: localhost\r\nContent-Type: application/json\r\n' +
        `Content-Length: ${String(body.length)}\r\nConnection: close\r\n\r\n${body}`,
    );
    await caller.closed;

    expect(answersIn(caller)).toEqual({
      statuses: ['HTTP/1.1 201', 'HTTP/1.1 201'],
      connection: ['Connection: keep-alive', 'Connection: close'],
    });
  });

  it('a POST whose body was read keeps its connection for the next request', async () => {
    const app = new Hono();
    app.post('/echo', async (c) => c.text(await c.req.text()));
    app.get('/ok', (c) => c.text('ok'));
    const server = await start(app.fetch);
    const caller = await open(server.port, { halfOpen: false });

    caller.socket.write(
      'POST /echo HTTP/1.1\r\nHost: localhost\r\nContent-Length: 2\r\n\r\n{}' +
        'GET /ok HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n',
    );
    await caller.closed;

    expect(answersIn(caller)).toEqual({
      statuses: ['HTTP/1.1 200', 'HTTP/1.1 200'],
      connection: ['Connection: keep-alive', 'Connection: close'],
    });
  });

  it('a refused request with no body keeps its connection for the next request', async () => {
    const server = await start();
    const caller = await open(server.port, { halfOpen: false });

    caller.socket.write(
      'GET /me HTTP/1.1\r\nHost: localhost\r\n\r\n' +
        'GET /health HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n',
    );
    await caller.closed;

    expect(answersIn(caller)).toEqual({
      statuses: ['HTTP/1.1 401', 'HTTP/1.1 200'],
      connection: ['Connection: keep-alive', 'Connection: close'],
    });
  });
});
