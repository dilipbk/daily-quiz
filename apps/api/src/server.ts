import { AsyncLocalStorage } from 'node:async_hooks';
import { IncomingMessage, createServer } from 'node:http';
import type { Server, ServerResponse } from 'node:http';
import { Socket } from 'node:net';
import { RequestError, getRequestListener } from '@hono/node-server';
import type { Http2Bindings, HttpBindings } from '@hono/node-server';
import { markRefusedByAdapter, wasRefusedByAdapter } from './http/refused-target.ts';
import { silentLogger } from './observability/log.ts';
import type { Logger } from './observability/log.ts';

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

/** The limits the server sets itself, where Node's defaults would apply (ADR 0095). */
export interface ServerLimits {
  /** How long a request head may take to arrive. Node's default: 60 s. */
  readonly headersTimeoutMs: number;
  /** How long a whole request, head and body, may take to arrive. Node's default: 300 s. */
  readonly requestTimeoutMs: number;
  /** How long an idle keep-alive connection is kept. Node's default: 5 s. */
  readonly keepAliveTimeoutMs: number;
  /** How often Node checks the two request timeouts. Node's default: 30 s. */
  readonly connectionsCheckingIntervalMs: number;
  /** The most connections open at once; Node drops a new one past it. Node's default: none. */
  readonly maxConnections: number;
}

/**
 * A head is well under 16 KiB and the body cap is 64 KiB, so 10 s and 30 s admit a poor mobile
 * link. Fly's proxy closes an idle pooled connection after 60 s, so the server keeps one 65 s and
 * the proxy always closes first. The cap is a backstop under memory; Fly's own `hard_limit`
 * should bind well before it (ADR 0095).
 */
export const SERVER_LIMITS: ServerLimits = {
  headersTimeoutMs: 10_000,
  requestTimeoutMs: 30_000,
  keepAliveTimeoutMs: 65_000,
  connectionsCheckingIntervalMs: 1_000,
  maxConnections: 1_000,
};

/** How often, at most, a full connection cap is logged. */
const DROP_LOG_INTERVAL_MS = 60_000;

/** The most one read from a socket takes in: libuv reads into buffers of 64 KiB. */
const READ_BYTES = 65_536;

/** How the linger and the drop log arm and clear a timer: Node's own, unless a test watches. */
export interface Timer {
  readonly set: (fire: () => void, ms: number) => NodeJS.Timeout;
  readonly clear: (timer: NodeJS.Timeout) => void;
}

const nodeTimer: Timer = {
  set: (fire, ms) => setTimeout(fire, ms),
  clear: (timer) => {
    clearTimeout(timer);
  },
};

export type StopOutcome = 'clean' | 'forced';

export interface RunningServer {
  readonly port: number;
  /** The limits as the Node server holds them (it has no property for the check interval). */
  readonly limits: Omit<ServerLimits, 'connectionsCheckingIntervalMs'>;
  /**
   * Stops accepting connections, closes every connection with no response in progress (idle,
   * part-way through a head, lingering) and lets responses in progress finish. After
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
 * that body. A request with no body, or whose body was read, keeps its connection, unless the
 * adapter refused it: nothing after an unparsable target is worth parsing (ADR 0095).
 */
function closingOnUnreadBody(fetch: Fetch, timer: Timer): Fetch {
  return async (request, env) => {
    try {
      return await fetch(request, env);
    } finally {
      // Before @hono/node-server writes the answer's head, so the head carries the field.
      if (
        env.incoming instanceof IncomingMessage &&
        (!env.incoming.complete || wasRefusedByAdapter(env))
      ) {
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
function lingerOnClose(request: IncomingMessage, timer: Timer): void {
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

export interface ServerOptions {
  readonly port: number;
  readonly hostname: string;
  readonly lingerTimer?: Timer | undefined;
  /** Arms the line for drops held back until the end of their minute. */
  readonly dropLogTimer?: Timer | undefined;
  readonly limits?: ServerLimits | undefined;
  readonly logger?: Logger | undefined;
  /** ms on a clock that never steps back, for the drop log's interval. */
  readonly monotonicNow?: (() => number) | undefined;
}

/** The request being handled, for the adapter's error handler, which is given only the error. */
const handling = new AsyncLocalStorage<HttpBindings>();

/** Headers a stand-in never carries: it has no body, and its Host is the one refused. */
const STAND_IN_DROPS: readonly string[] = ['host', 'content-length', 'transfer-encoding'];

/**
 * What the app is sent in place of a request the adapter refused to build: the same method where
 * a `Request` takes it (`TRACE` and `TRACK` it doesn't), the same headers less those above, no
 * body, and a target of its own. The app sees the mark, never this target (ADR 0095).
 */
function standInFor(incoming: IncomingMessage): Request {
  const headers = new Headers();
  const raw = incoming.rawHeaders;
  for (let index = 0; index + 1 < raw.length; index += 2) {
    const name = raw[index] ?? '';
    if (STAND_IN_DROPS.includes(name.toLowerCase())) continue;
    try {
      headers.append(name, raw[index + 1] ?? '');
    } catch {
      // A name or value `Headers` refuses is left out; the request is refused either way.
    }
  }
  const url = 'http://refused.invalid/';
  try {
    return new Request(url, { method: incoming.method ?? 'GET', headers });
  } catch {
    return new Request(url, { method: 'GET', headers });
  }
}

/**
 * The adapter calls this when it can't build a request (a `RequestError`), and the app gets a
 * marked stand-in, so the refusal is counted, logged and answered as a problem. Anything else
 * would be a synchronous throw from the app's fetch, which is async and so never throws: it gets
 * the adapter's own answer all the same, 504 for a `TimeoutError` and 500 otherwise.
 */
function refusalThroughApp(fetch: Fetch): (error: unknown) => Response | Promise<Response> {
  return (error) => {
    const bindings = handling.getStore();
    if (!(error instanceof RequestError) || bindings === undefined) {
      const timedOut = error instanceof Error && error.name === 'TimeoutError';
      return new Response(null, { status: timedOut ? 504 : 500 });
    }
    markRefusedByAdapter(bindings.incoming);
    return fetch(standInFor(bindings.incoming), bindings);
  };
}

/** Listens on `hostname:port` (port 0 picks a free one) and resolves once it accepts connections. */
export function startServer(fetch: Fetch, options: ServerOptions): Promise<RunningServer> {
  const limits = options.limits ?? SERVER_LIMITS;
  return new Promise((resolve, reject) => {
    let stopping = false;
    const guarded = closingOnUnreadBody(fetch, options.lingerTimer ?? nodeTimer);
    const listener = getRequestListener(guarded, {
      hostname: options.hostname,
      errorHandler: refusalThroughApp(guarded),
    });
    // Built here rather than by the adapter's `serve()`, which sets none of these limits.
    const server = createServer(
      {
        headersTimeout: limits.headersTimeoutMs,
        requestTimeout: limits.requestTimeoutMs,
        keepAliveTimeout: limits.keepAliveTimeoutMs,
        connectionsCheckingInterval: limits.connectionsCheckingIntervalMs,
      },
      (incoming, outgoing) => {
        // The adapter answers its own failures, but not a rejection from our error handler, such
        // as the stand-in's fetch failing: that would be an unhandled rejection, and a crash.
        handling
          .run({ incoming, outgoing }, () => listener(incoming, outgoing))
          .catch(() => {
            outgoing.destroy();
          });
      },
    );
    server.maxConnections = limits.maxConnections;
    const closeWithoutResponse = trackResponses(server);
    logDrops(
      server,
      options.logger ?? silentLogger,
      options.monotonicNow ?? (() => performance.now()),
      options.dropLogTimer ?? nodeTimer,
    );
    server.once('error', reject);
    server.once('listening', () => {
      server.off('error', reject);
      const address = server.address();
      resolve({
        port: typeof address === 'object' && address !== null ? address.port : options.port,
        limits: {
          headersTimeoutMs: server.headersTimeout,
          requestTimeoutMs: server.requestTimeout,
          keepAliveTimeoutMs: server.keepAliveTimeout,
          maxConnections: server.maxConnections,
        },
        stop: (deadlineMs) => {
          stopping = true;
          return stop(server, deadlineMs, closeWithoutResponse);
        },
      });
    });
    server.listen(options.port, options.hostname);

    // A connection carrying a response is closed once that response is done. A stop closes the
    // rest at once (`closeWithoutResponse`), and closes each one again as its response ends.
    server.on('request', (_request, response) => {
      response.once('close', () => {
        if (stopping) {
          setImmediate(closeWithoutResponse);
        }
      });
    });
  });
}

/**
 * Node drops a connection past `maxConnections` before it is read. A full cap is logged at warn at
 * most once a minute, with the count dropped since the last line: a flood must not flood the log.
 * Drops held back are written when their minute ends, or when the server closes, so the last of a
 * burst is never lost.
 */
function logDrops(server: Server, logger: Logger, monotonicNow: () => number, timer: Timer): void {
  let dropped = 0;
  let loggedAt: number | undefined;
  let pending: NodeJS.Timeout | undefined;
  const flush = (): void => {
    if (pending !== undefined) timer.clear(pending);
    pending = undefined;
    if (dropped === 0) return;
    loggedAt = monotonicNow();
    logger.warn('connection cap reached', { dropped });
    dropped = 0;
  };
  server.on('drop', () => {
    dropped += 1;
    const now = monotonicNow();
    if (loggedAt === undefined || now - loggedAt >= DROP_LOG_INTERVAL_MS) {
      flush();
      return;
    }
    if (pending === undefined) {
      pending = timer.set(flush, loggedAt + DROP_LOG_INTERVAL_MS - now);
      // A line still to write never keeps the process alive.
      pending.unref();
    }
  });
  server.once('close', flush);
}

/**
 * Tracks which connections have a response in progress: from the request's head, when Node
 * emits `request`, until that response closes. Returns what closes every other connection: idle
 * ones, one part-way through a request head, one lingering after a refusal (ADR 0095).
 * `closeIdleConnections` alone leaves a half-sent head open, which held a stop to its deadline.
 */
function trackResponses(server: Server): () => void {
  const connections = new Set<Socket>();
  const inProgress = new Map<Socket, number>();
  server.on('connection', (socket: Socket) => {
    connections.add(socket);
    socket.once('close', () => {
      connections.delete(socket);
      inProgress.delete(socket);
    });
  });
  server.on('request', (request: IncomingMessage, response: ServerResponse) => {
    const socket = request.socket;
    // A count, since a caller may pipeline a request behind one still being answered.
    inProgress.set(socket, (inProgress.get(socket) ?? 0) + 1);
    response.once('close', () => {
      const left = (inProgress.get(socket) ?? 1) - 1;
      if (left > 0) inProgress.set(socket, left);
      else inProgress.delete(socket);
    });
  });
  return () => {
    for (const socket of connections) {
      if (!inProgress.has(socket)) socket.destroy();
    }
  };
}

function stop(
  server: Server,
  deadlineMs: number,
  closeWithoutResponse: () => void,
): Promise<StopOutcome> {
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
    closeWithoutResponse();
  });
}

export interface SignalOptions {
  readonly on: (signal: 'SIGTERM' | 'SIGINT', listener: () => void) => void;
  readonly deadlineMs: number;
  readonly exit: (code: number) => void;
  readonly log: (line: string) => void;
}

/** The stop, for the API to begin itself, and whether it has begun. */
export interface StopControl {
  /** Begins the stop once, logged as `stopping on <reason>`; exits `exitCode`, or 1 if forced. */
  stop(reason: string, exitCode: number): void;
  stopping(): boolean;
}

/**
 * Stops the server on SIGTERM (Docker's stop signal) or SIGINT (Fly's default `kill_signal`),
 * once, then exits 0 when the stop was clean and 1 when it was forced. Node runs as PID 1 in
 * the container, where a signal with no handler does nothing. The API begins the same stop
 * itself, with code 1, when it finds a fault it cannot serve through (a refused database role).
 */
export function stopOnSignals(server: RunningServer, options: SignalOptions): StopControl {
  let stopping = false;
  const stop = (reason: string, exitCode: number): void => {
    if (stopping) return;
    stopping = true;
    const started = performance.now();
    options.log(`stopping on ${reason}`);
    void server.stop(options.deadlineMs).then((outcome) => {
      options.log(`stopped (${outcome}) in ${String(Math.round(performance.now() - started))} ms`);
      options.exit(outcome === 'clean' ? exitCode : 1);
    });
  };
  options.on('SIGTERM', () => {
    stop('SIGTERM', 0);
  });
  options.on('SIGINT', () => {
    stop('SIGINT', 0);
  });
  return { stop, stopping: () => stopping };
}
