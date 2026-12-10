import { IncomingMessage, Server } from 'node:http';
import { Socket } from 'node:net';
import { serve } from '@hono/node-server';
import type { Http2Bindings, HttpBindings } from '@hono/node-server';

/**
 * How long a stop waits for requests in flight before it closes their connections. It stays
 * under Fly's default `kill_timeout` of 5 s, so the platform never has to kill the process.
 */
export const SHUTDOWN_DEADLINE_MS = 4_000;

/**
 * After an answer that left its request's body unread, the most of that body the server reads and
 * drops, and how long after the answer it closes the connection (RFC 9112 §9.6).
 */
export const LINGER_MAX_BYTES = 1_048_576;
export const LINGER_MAX_MS = 500;

/** The most one read from a socket takes in: libuv reads into buffers of 64 KiB. */
const READ_BYTES = 65_536;

/** How the linger arms and clears its timer: Node's own timers, unless a test watches them. */
export interface LingerTimer {
  readonly set: (close: () => void, ms: number) => NodeJS.Timeout;
  readonly clear: (timer: NodeJS.Timeout) => void;
}

const nodeTimer: LingerTimer = {
  set: (close, ms) => setTimeout(close, ms),
  clear: (timer) => {
    clearTimeout(timer);
  },
};

export type StopOutcome = 'clean' | 'forced';

export interface RunningServer {
  readonly port: number;
  /**
   * Stops accepting connections, closes idle ones and lets requests in flight finish. After
   * `deadlineMs` it closes whatever is left and resolves `forced`.
   */
  stop(deadlineMs: number): Promise<StopOutcome>;
}

/** An app's fetch. @hono/node-server passes Node's request and response as its second argument. */
export type Fetch = (
  request: Request,
  env: HttpBindings | Http2Bindings,
) => Response | Promise<Response>;

/**
 * An answer given before its request's body was read (a refusal: 401, 403, 413, 429) says
 * `Connection: close`, and its connection lingers before it closes. That includes a small body
 * sent with the head when the app answers at once: Node runs the answer before its parser reaches
 * that body. A request with no body, or whose body was read, keeps its connection.
 */
function closingOnUnreadBody(fetch: Fetch, timer: LingerTimer): Fetch {
  return async (request, env) => {
    try {
      return await fetch(request, env);
    } finally {
      // Before @hono/node-server writes the answer's head, so the head carries the field.
      if (env.incoming instanceof IncomingMessage && !env.incoming.complete) {
        env.outgoing.setHeader('Connection', 'close');
        lingerOnClose(env.incoming, timer);
      }
    }
  };
}

/**
 * Node closes a connection after a `Connection: close` answer with `socket.destroySoon()`, as
 * soon as the answer is written. With the caller's body still arriving, that close is a reset,
 * which can discard the answer before the caller reads it (RFC 9112 §9.6). Left alone, Node and
 * @hono/node-server read the rest of the body instead: 500 ms of it at the link's speed on a POST,
 * and with no limit on a GET or HEAD. So the close is staged: the answer is followed by a FIN, then
 * the rest is read and dropped, unparsed, up to LINGER_MAX_BYTES, and the connection closes when
 * the caller closes its side or LINGER_MAX_MS after the answer.
 */
function lingerOnClose(request: IncomingMessage, timer: LingerTimer): void {
  const socket = request.socket;
  let lingering = false;
  socket.destroySoon = () => {
    // Its parser has seen the whole body: nothing of it is left to arrive.
    if (request.complete) {
      Socket.prototype.destroySoon.call(socket);
      return;
    }
    if (lingering) return;
    lingering = true;
    const close = (): void => {
      socket.destroy();
    };
    const lingered = timer.set(close, LINGER_MAX_MS);
    socket.once('close', () => {
      timer.clear(lingered);
    });
    // Nothing more on this connection is a request to answer: its bytes bypass the HTTP parser.
    // Nor is its end the end of a request, which the parser would call a body cut short, and
    // destroy the socket with a parse error. (Net's own listener acts only on a socket that
    // isn't half-open, and an HTTP server's are.)
    socket.removeAllListeners('data');
    socket.removeAllListeners('end');
    socket.once('end', close);
    socket.end();
    // A pause stops the reading only once the socket's buffer is full, so it comes early enough
    // for what is read after it: the rest of the read that crosses the line, a buffer's worth and
    // the read that overfills it. The drain then stays within LINGER_MAX_BYTES.
    const pauseAt = LINGER_MAX_BYTES - (2 * READ_BYTES + socket.readableHighWaterMark);
    let read = 0;
    socket.on('data', (chunk: Buffer) => {
      read += chunk.length;
      // Its allowance read, the rest waits in TCP's buffers. Closing at once instead would reset
      // the connection, and a reset can overtake the answer on a fast link.
      if (read >= pauseAt) socket.pause();
    });
    socket.resume();
  };
}

/** Listens on `hostname:port` (port 0 picks a free one) and resolves once it accepts connections. */
export function startServer(
  fetch: Fetch,
  options: { port: number; hostname: string; lingerTimer?: LingerTimer | undefined },
): Promise<RunningServer> {
  return new Promise((resolve, reject) => {
    let stopping = false;
    const server = serve({
      fetch: closingOnUnreadBody(fetch, options.lingerTimer ?? nodeTimer),
      port: options.port,
      hostname: options.hostname,
    });
    if (!(server instanceof Server)) {
      reject(new TypeError('Expected an HTTP/1.1 server.'));
      return;
    }
    server.once('error', reject);
    server.once('listening', () => {
      server.off('error', reject);
      const address = server.address();
      resolve({
        port: typeof address === 'object' && address !== null ? address.port : options.port,
        stop: (deadlineMs) => {
          stopping = true;
          return stop(server, deadlineMs);
        },
      });
    });

    // close() drops the keep-alive connections that are idle when it is called. One that is
    // carrying a request turns idle when its response finishes, so it is dropped then.
    server.on('request', (_request, response) => {
      response.once('finish', () => {
        if (stopping) {
          setImmediate(() => {
            server.closeIdleConnections();
          });
        }
      });
    });
  });
}

function stop(server: Server, deadlineMs: number): Promise<StopOutcome> {
  return new Promise((resolve) => {
    let outcome: StopOutcome = 'clean';
    const deadline = setTimeout(() => {
      outcome = 'forced';
      server.closeAllConnections();
    }, deadlineMs);
    server.close(() => {
      clearTimeout(deadline);
      resolve(outcome);
    });
  });
}

export interface SignalOptions {
  readonly on: (signal: 'SIGTERM' | 'SIGINT', listener: () => void) => void;
  readonly deadlineMs: number;
  readonly exit: (code: number) => void;
  readonly log: (line: string) => void;
}

/**
 * Stops the server on SIGTERM (Docker's stop signal) or SIGINT (Fly's default `kill_signal`),
 * once, then exits 0 when the stop was clean and 1 when it was forced. Node runs as PID 1 in
 * the container, where a signal with no handler does nothing.
 */
export function stopOnSignals(server: RunningServer, options: SignalOptions): void {
  let stopping = false;
  const handle = (signal: 'SIGTERM' | 'SIGINT'): void => {
    if (stopping) return;
    stopping = true;
    const started = performance.now();
    options.log(`stopping on ${signal}`);
    void server.stop(options.deadlineMs).then((outcome) => {
      options.log(`stopped (${outcome}) in ${String(Math.round(performance.now() - started))} ms`);
      options.exit(outcome === 'clean' ? 0 : 1);
    });
  };
  options.on('SIGTERM', () => {
    handle('SIGTERM');
  });
  options.on('SIGINT', () => {
    handle('SIGINT');
  });
}
