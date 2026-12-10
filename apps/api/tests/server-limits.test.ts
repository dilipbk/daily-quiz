import { Hono } from 'hono';
import { afterEach, describe, expect, it } from 'vitest';
import type { Logger } from '../src/observability/log.ts';
import { SERVER_LIMITS, startServer } from '../src/server.ts';
import type { Fetch, RunningServer, ServerLimits, Timer } from '../src/server.ts';
import { open, within } from './sockets.ts';
import { recordingLogger } from './support.ts';

// Node's defaults are 60 s for a request head, 300 s for a whole request, 5 s for an idle
// keep-alive connection, no cap on connections, and a check of the timeouts every 30 s. The
// server sets each itself (BE-07, ADR 0095); each test here trips one, with small values passed
// through the same option the defaults travel by.

/** Small limits for the trip tests; `connectionsCheckingIntervalMs` keeps each bound tight. */
const SMALL: ServerLimits = {
  headersTimeoutMs: 300,
  requestTimeoutMs: 600,
  keepAliveTimeoutMs: 1_000,
  connectionsCheckingIntervalMs: 50,
  maxConnections: 2,
};

/** Room for a loaded machine on top of a limit and its check interval. */
const SLACK_MS = 1_000;

const running: RunningServer[] = [];

afterEach(async () => {
  await Promise.all(running.splice(0).map((server) => server.stop(0)));
});

function plainApp(): Fetch {
  const app = new Hono();
  app.get('/health', (c) => c.text('ok'));
  app.post('/echo', async (c) => c.text(await c.req.text()));
  return app.fetch;
}

async function start(
  options: {
    limits?: ServerLimits;
    logger?: Logger;
    monotonicNow?: () => number;
    dropLogTimer?: Timer;
  } = {},
): Promise<RunningServer> {
  const server = await startServer(plainApp(), { port: 0, hostname: '127.0.0.1', ...options });
  running.push(server);
  return server;
}

describe('the server limits (BE-07)', () => {
  it('the server runs with SERVER_LIMITS by default', async () => {
    const server = await start();

    // Written out, not read from the constant, so a changed value fails here first.
    expect(server.limits).toEqual({
      headersTimeoutMs: 10_000,
      requestTimeoutMs: 30_000,
      keepAliveTimeoutMs: 65_000,
      maxConnections: 1_000,
    });
    expect(SERVER_LIMITS.connectionsCheckingIntervalMs).toBe(1_000);
  });

  it('a head that stops part-way is answered 408 and closed within headersTimeout', async () => {
    const server = await start({ limits: SMALL });
    const caller = await open(server.port, { halfOpen: false });
    const sent = performance.now();
    caller.socket.write('GET /health HTTP/1.1\r\nHost: loc');

    const closedAt = await within(caller.closed, SMALL.headersTimeoutMs + 2_000);

    expect(caller.received()).toMatch(/^HTTP\/1\.1 408 /);
    expect(closedAt - sent).toBeGreaterThanOrEqual(SMALL.headersTimeoutMs - 50);
    expect(closedAt - sent).toBeLessThan(
      SMALL.headersTimeoutMs + SMALL.connectionsCheckingIntervalMs + SLACK_MS,
    );
  });

  it('a connection that sends nothing is closed within headersTimeout', async () => {
    const server = await start({ limits: SMALL });
    const opened = performance.now();
    const caller = await open(server.port, { halfOpen: false });

    const closedAt = await within(caller.closed, SMALL.headersTimeoutMs + 2_000);

    expect(closedAt - opened).toBeLessThan(
      SMALL.headersTimeoutMs + SMALL.connectionsCheckingIntervalMs + SLACK_MS,
    );
  });

  it('a body that stalls is answered 408 and closed within requestTimeout', async () => {
    const server = await start({ limits: SMALL });
    const caller = await open(server.port, { halfOpen: false });
    const sent = performance.now();
    caller.socket.write('POST /echo HTTP/1.1\r\nHost: localhost\r\nContent-Length: 100\r\n\r\n');
    // One byte every 100 ms: never idle long enough for anything but the request's own limit.
    const trickle = setInterval(() => {
      if (!caller.socket.destroyed) caller.socket.write('a');
    }, 100);

    try {
      const closedAt = await within(caller.closed, SMALL.requestTimeoutMs + 2_000);

      expect(caller.received()).toMatch(/^HTTP\/1\.1 408 /);
      expect(closedAt - sent).toBeGreaterThanOrEqual(SMALL.requestTimeoutMs - 50);
      expect(closedAt - sent).toBeLessThan(
        SMALL.requestTimeoutMs + SMALL.connectionsCheckingIntervalMs + SLACK_MS,
      );
    } finally {
      clearInterval(trickle);
    }
  });

  it('a body that arrives inside requestTimeout is answered', async () => {
    const server = await start({ limits: SMALL });
    const caller = await open(server.port, { halfOpen: false });
    caller.socket.write(
      'POST /echo HTTP/1.1\r\nHost: localhost\r\nContent-Length: 10\r\nConnection: close\r\n\r\n',
    );
    for (let sent = 0; sent < 10; sent += 1) {
      await new Promise((resolve) => setTimeout(resolve, 40));
      caller.socket.write('a');
    }

    await within(caller.closed, SMALL.requestTimeoutMs + 2_000);

    expect(caller.received()).toMatch(/^HTTP\/1\.1 200 /);
    expect(caller.received()).toMatch(/aaaaaaaaaa$/);
  });

  it('an idle keep-alive connection closes after keepAliveTimeout, and the answer says so', async () => {
    const server = await start({ limits: SMALL });
    const caller = await open(server.port, { halfOpen: false });
    caller.socket.write('GET /health HTTP/1.1\r\nHost: localhost\r\n\r\n');
    await new Promise<void>((resolve) =>
      caller.socket.once('data', () => {
        resolve();
      }),
    );
    const answeredAt = performance.now();

    const closedAt = await within(caller.closed, SMALL.keepAliveTimeoutMs + 4_000);

    expect(caller.received()).toMatch(/^Keep-Alive: timeout=1\r$/m);
    // Node keeps the socket a buffer longer than it advertises (`keepAliveTimeoutBuffer`).
    expect(closedAt - answeredAt).toBeGreaterThanOrEqual(SMALL.keepAliveTimeoutMs - 50);
    expect(closedAt - answeredAt).toBeLessThan(SMALL.keepAliveTimeoutMs + 1_000 + SLACK_MS);
  }, 10_000);

  it('an answer at SERVER_LIMITS tells the proxy the connection is kept for 65 s', async () => {
    const server = await start();
    const caller = await open(server.port, { halfOpen: false });
    caller.socket.write('GET /health HTTP/1.1\r\nHost: localhost\r\n\r\n');
    await new Promise<void>((resolve) =>
      caller.socket.once('data', () => {
        resolve();
      }),
    );

    expect(caller.received()).toMatch(/^Keep-Alive: timeout=65\r$/m);
    caller.socket.destroy();
  });

  it('past maxConnections a new connection is dropped, and the cap is logged at most once a minute', async () => {
    const logger = recordingLogger();
    let now = 0;
    // Long head timeouts, so the two connections held open aren't closed while the test runs.
    const limits = { ...SMALL, headersTimeoutMs: 10_000, requestTimeoutMs: 10_000 };
    const server = await start({ limits, logger, monotonicNow: () => now });
    const first = await open(server.port, { halfOpen: false });
    const second = await open(server.port, { halfOpen: false });

    const dropped = await open(server.port, { halfOpen: false });
    await within(dropped.closed, 2_000);
    const droppedAgain = await open(server.port, { halfOpen: false });
    await within(droppedAgain.closed, 2_000);
    now += 60_000;
    const droppedLater = await open(server.port, { halfOpen: false });
    await within(droppedLater.closed, 2_000);

    expect(dropped.received()).toBe('');
    expect(droppedAgain.received()).toBe('');
    expect(logger.logged).toEqual([
      { level: 'warn', msg: 'connection cap reached', fields: { dropped: 1 } },
      { level: 'warn', msg: 'connection cap reached', fields: { dropped: 2 } },
    ]);
    for (const caller of [first, second]) {
      caller.socket.write('GET /health HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n');
      await within(caller.closed, 2_000);
      expect(caller.received()).toMatch(/^HTTP\/1\.1 200 /);
    }
  });

  it('drops counted inside the minute are logged when the minute ends, with no further drop', async () => {
    const logger = recordingLogger();
    let now = 0;
    // The drop log's timer, watched through its seam: the test fires it by hand.
    const armed: { readonly fire: () => void; readonly ms: number }[] = [];
    const dropLogTimer: Timer = {
      set: (fire, ms) => {
        armed.push({ fire, ms });
        return setTimeout(() => undefined, 0);
      },
      clear: (timer) => {
        clearTimeout(timer);
      },
    };
    const limits = {
      ...SMALL,
      maxConnections: 1,
      headersTimeoutMs: 10_000,
      requestTimeoutMs: 10_000,
    };
    const server = await start({ limits, logger, monotonicNow: () => now, dropLogTimer });
    const held = await open(server.port, { halfOpen: false });
    const drop = async (): Promise<void> => {
      const caller = await open(server.port, { halfOpen: false });
      await within(caller.closed, 2_000);
    };

    await drop();
    now = 20_000;
    await drop();
    now = 25_000;
    await drop();

    expect(logger.logged).toEqual([
      { level: 'warn', msg: 'connection cap reached', fields: { dropped: 1 } },
    ]);
    // One timer, armed by the first drop the line held back, for the rest of the minute.
    expect(armed.map(({ ms }) => ms)).toEqual([40_000]);

    now = 60_000;
    armed[0]?.fire();

    expect(logger.logged).toEqual([
      { level: 'warn', msg: 'connection cap reached', fields: { dropped: 1 } },
      { level: 'warn', msg: 'connection cap reached', fields: { dropped: 2 } },
    ]);
    held.socket.destroy();
  });
});
