// Raw connections to a running server, for tests that need what a client library hides: a head
// sent in part, a body that never ends, the server's side of a connection and when it closes.
import { subscribe, unsubscribe } from 'node:diagnostics_channel';
import { connect } from 'node:net';
import type { Socket } from 'node:net';

export const MiB = 1024 * 1024;

export interface Answer {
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

/** Starts watching the answers servers in this process finish; call it in `beforeAll`. */
export function watchAnswers(): void {
  subscribe('http.server.response.finish', onAnswer);
}

/** Stops watching; call it in `afterAll`. */
export function unwatchAnswers(): void {
  unsubscribe('http.server.response.finish', onAnswer);
  forgetAnswers();
}

/** Drops the waiters a test left behind, so the next test's answers aren't taken by them. */
export function forgetAnswers(): void {
  waiting.length = 0;
}

/** The next answer a server in this process finishes. */
export function nextAnswer(): Promise<Answer> {
  return new Promise((resolve) => waiting.push(resolve));
}

export interface Caller {
  readonly socket: Socket;
  /** Everything the server sent, as text. */
  readonly received: () => string;
  /** Resolves with when the caller's socket closed. */
  readonly closed: Promise<number>;
}

/**
 * A raw connection. A half-open one goes on sending after the server's FIN, as a caller set on
 * pushing its body would; it learns the server has closed only when a write fails.
 */
export async function open(port: number, { halfOpen }: { halfOpen: boolean }): Promise<Caller> {
  const socket = connect({ port, host: '127.0.0.1', allowHalfOpen: halfOpen });
  // Writing once the server has closed fails with EPIPE or ECONNRESET: expected here.
  socket.on('error', () => undefined);
  let received = '';
  socket.setEncoding('latin1');
  socket.on('data', (chunk: string) => (received += chunk));
  const closed = new Promise<number>((resolve) => {
    socket.once('close', () => {
      resolve(performance.now());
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
export async function flood(socket: Socket, limit: number): Promise<void> {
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
export async function within(closed: Promise<number>, ms: number): Promise<number> {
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
export function answersIn(caller: Caller): { statuses: string[]; connection: string[] } {
  // A body ends without a line break, so the next status line follows it on the same line.
  return {
    statuses: caller.received().match(/HTTP\/1\.1 \d+/g) ?? [],
    connection: caller.received().match(/^connection: \S+/gim) ?? [],
  };
}

/** A request head whose body follows in chunked frames. */
export const chunkedHead = (head: string): string =>
  `${head} HTTP/1.1\r\nHost: localhost\r\nContent-Type: application/json\r\n` +
  'Transfer-Encoding: chunked\r\n\r\n';
