import { EventEmitter } from 'node:events';
import { Agent, request } from 'node:http';
import { Hono } from 'hono';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.ts';
import { SERVER_LIMITS, startServer, stopOnSignals, type RunningServer } from '../src/server.ts';
import { open, within } from './sockets.ts';

// The platform stops a machine with a signal and expects it gone within its kill timeout
// (Fly: 5 s). The process must finish what it is doing, drop idle connections and exit.

interface Response {
  status: number;
  body: string;
}

function get(port: number, path: string, agent?: Agent): Promise<Response> {
  return new Promise((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port, path, agent }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (chunk: string) => (body += chunk));
      res.on('end', () => {
        resolve({ status: res.statusCode ?? 0, body });
      });
    });
    req.on('error', reject);
    req.end();
  });
}

/** An app whose `/slow` route waits until the test releases it. */
function testApp() {
  let entered!: () => void;
  let release!: () => void;
  const inside = new Promise<void>((resolve) => (entered = resolve));
  const released = new Promise<void>((resolve) => (release = resolve));
  const app = new Hono();
  app.get('/fast', (c) => c.text('fast'));
  app.get('/slow', async (c) => {
    entered();
    await released;
    return c.text('slow');
  });
  return { app, inside, release };
}

const running: RunningServer[] = [];

async function start(app: Hono): Promise<RunningServer> {
  const server = await startServer(app.fetch, { port: 0, hostname: '127.0.0.1' });
  running.push(server);
  return server;
}

afterEach(async () => {
  await Promise.all(running.splice(0).map((server) => server.stop(0)));
});

describe('startServer', () => {
  it('serves the app on the port it reports', async () => {
    const server = await start(testApp().app);

    expect(server.port).toBeGreaterThan(0);
    expect(await get(server.port, '/fast')).toEqual({ status: 200, body: 'fast' });
  });

  it('refuses to start when the port is taken', async () => {
    const first = await start(testApp().app);

    await expect(
      startServer(testApp().app.fetch, { port: first.port, hostname: '127.0.0.1' }),
    ).rejects.toThrow(/EADDRINUSE/);
  });
});

describe('RunningServer.stop', () => {
  it('stops at once, "clean", with nothing in flight, and refuses new connections', async () => {
    const server = await start(testApp().app);
    const started = performance.now();

    expect(await server.stop(4_000)).toBe('clean');
    expect(performance.now() - started).toBeLessThan(500);
    await expect(get(server.port, '/fast')).rejects.toThrow(/ECONNREFUSED/);
  });

  it('closes an idle keep-alive connection instead of waiting for it', async () => {
    const server = await start(testApp().app);
    const agent = new Agent({ keepAlive: true });
    await get(server.port, '/fast', agent);
    const started = performance.now();

    expect(await server.stop(4_000)).toBe('clean');
    expect(performance.now() - started).toBeLessThan(500);
    agent.destroy();
  });

  it('lets a request already in flight finish before it stops', async () => {
    const { app, inside, release } = testApp();
    const server = await start(app);
    const agent = new Agent({ keepAlive: true });
    const response = get(server.port, '/slow', agent);
    await inside;
    const started = performance.now();

    const stopping = server.stop(4_000);
    release();

    expect(await response).toEqual({ status: 200, body: 'slow' });
    expect(await stopping).toBe('clean');
    expect(performance.now() - started).toBeLessThan(500);
    agent.destroy();
  });

  it('closes what is left after the deadline and says "forced"', async () => {
    const { app, inside } = testApp();
    const server = await start(app);
    const response = get(server.port, '/slow');
    response.catch(() => undefined);
    await inside;
    const started = performance.now();

    expect(await server.stop(100)).toBe('forced');
    expect(performance.now() - started).toBeGreaterThanOrEqual(90);
    await expect(response).rejects.toThrow();
  });
});

describe('RunningServer.stop with connections that have no response in progress (BE-07)', () => {
  it('a connection that has sent half a request head does not hold the stop: it resolves clean well before the deadline', async () => {
    const server = await start(testApp().app);
    const caller = await open(server.port, { halfOpen: false });
    caller.socket.write('GET /fast HTTP/1.1\r\nHost: loc');
    // Let the server read the bytes before it stops.
    await new Promise((resolve) => setTimeout(resolve, 50));
    const started = performance.now();

    expect(await server.stop(4_000)).toBe('clean');
    expect(performance.now() - started).toBeLessThan(500);
    expect(await within(caller.closed, 1_000)).not.toBe(Number.POSITIVE_INFINITY);
  });

  it('a connection lingering after a refusal is closed by the stop', async () => {
    // A linger that would outlast the deadline, so only the stop can close it.
    const server = await startServer(createApp({ commit: 'abc1234' }).fetch, {
      port: 0,
      hostname: '127.0.0.1',
      lingerTimer: {
        set: (close) => setTimeout(close, 60_000),
        clear: (timer) => {
          clearTimeout(timer);
        },
      },
    });
    running.push(server);
    const caller = await open(server.port, { halfOpen: true });
    caller.socket.write(
      'POST /sessions HTTP/1.1\r\nHost: localhost\r\nContent-Type: application/json\r\n' +
        `Content-Length: 1048576\r\n\r\n${' '.repeat(1000)}`,
    );
    await new Promise<void>((resolve) =>
      caller.socket.once('data', () => {
        resolve();
      }),
    );
    const started = performance.now();

    expect(await server.stop(4_000)).toBe('clean');
    expect(performance.now() - started).toBeLessThan(500);
  });

  it('two pipelined requests are both answered before the stop closes their connection', async () => {
    // A caller may send its next request before the first is answered; the connection has a
    // response in progress until the last of them is done.
    const app = new Hono();
    app.get('/wait/:ms', async (c) => {
      await new Promise((resolve) => setTimeout(resolve, Number(c.req.param('ms'))));
      return c.text(c.req.param('ms'));
    });
    const server = await start(app);
    const caller = await open(server.port, { halfOpen: false });
    caller.socket.write(
      'GET /wait/200 HTTP/1.1\r\nHost: localhost\r\n\r\n' +
        'GET /wait/800 HTTP/1.1\r\nHost: localhost\r\n\r\n',
    );
    await new Promise((resolve) => setTimeout(resolve, 100));
    const started = performance.now();

    expect(await server.stop(4_000)).toBe('clean');
    const stoppedIn = performance.now() - started;
    await within(caller.closed, 1_000);

    expect(caller.received().match(/HTTP\/1\.1 \d+/g)).toEqual(['HTTP/1.1 200', 'HTTP/1.1 200']);
    expect(stoppedIn).toBeGreaterThanOrEqual(600);
    expect(stoppedIn).toBeLessThan(2_000);
  });

  it('a request still uploading its body at the deadline is waited for, then forced', async () => {
    const app = new Hono();
    app.post('/echo', async (c) => c.text(await c.req.text()));
    const server = await start(app);
    const caller = await open(server.port, { halfOpen: false });
    caller.socket.write('POST /echo HTTP/1.1\r\nHost: localhost\r\nContent-Length: 100\r\n\r\na');
    await new Promise((resolve) => setTimeout(resolve, 50));
    const started = performance.now();

    expect(await server.stop(300)).toBe('forced');
    expect(performance.now() - started).toBeGreaterThanOrEqual(290);
  });
});

describe('stopOnSignals', () => {
  it.each([
    ['SIGTERM', 'clean', 0],
    ['SIGINT', 'clean', 0],
    ['SIGTERM', 'forced', 1],
  ] as const)(
    'on %s stops once and exits with the code for %s (%i)',
    async (signal, outcome, code) => {
      const signals = new EventEmitter();
      const stops: number[] = [];
      const exits: number[] = [];
      const lines: string[] = [];
      const server: RunningServer = {
        port: 0,
        limits: SERVER_LIMITS,
        stop: (deadlineMs) => {
          stops.push(deadlineMs);
          return Promise.resolve(outcome);
        },
      };

      stopOnSignals(server, {
        on: (name, listener) => signals.on(name, listener),
        deadlineMs: 4_000,
        exit: (exitCode) => exits.push(exitCode),
        log: (line) => lines.push(line),
      });
      signals.emit(signal);
      signals.emit('SIGTERM');
      signals.emit('SIGINT');
      await new Promise((resolve) => setImmediate(resolve));

      expect(stops).toEqual([4_000]);
      expect(exits).toEqual([code]);
      expect(lines.join('\n')).toContain(signal);
      expect(lines.join('\n')).toContain(outcome);
    },
  );

  it.each([
    ['clean', 1],
    ['forced', 1],
  ] as const)(
    'a stop the API asks for itself drains the same way and exits 1 (%s)',
    async (outcome, code) => {
      const signals = new EventEmitter();
      const stops: number[] = [];
      const exits: number[] = [];
      const lines: string[] = [];
      const server: RunningServer = {
        port: 0,
        limits: SERVER_LIMITS,
        stop: (deadlineMs) => {
          stops.push(deadlineMs);
          return Promise.resolve(outcome);
        },
      };

      const control = stopOnSignals(server, {
        on: (name, listener) => signals.on(name, listener),
        deadlineMs: 4_000,
        exit: (exitCode) => exits.push(exitCode),
        log: (line) => lines.push(line),
      });
      expect(control.stopping()).toBe(false);
      control.stop('a refused database role', 1);
      expect(control.stopping()).toBe(true);
      // A signal during the stop starts no second one.
      signals.emit('SIGTERM');
      await new Promise((resolve) => setImmediate(resolve));

      expect(stops).toEqual([4_000]);
      expect(exits).toEqual([code]);
      expect(lines[0]).toBe('stopping on a refused database role');
    },
  );
});
