import { createServer, type Server, type Socket } from 'node:net';
import { Pool } from 'pg';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app.ts';
import { createDb, inTransaction } from '../src/db/client.ts';
import { createPools } from '../src/db/pool.ts';
import { checkApplicationRole } from '../src/db/role-check.ts';
import { createPostgresStore } from '../src/rate-limit/postgres-store.ts';
import { recordingLogger, recordingReporter, testDeps } from './support.ts';

// A connection that goes silent after connecting holds a query until TCP gives up, unless the
// client bounds it (ADR 0094 decision 4, D1 of the BE-02 review). No Docker: a server that
// speaks just enough of Postgres's protocol to finish the start-up, then never answers again.

/** AuthenticationOk, then ReadyForQuery (idle): all pg needs to call a connection made. */
const STARTUP_ANSWER = Buffer.from([0x52, 0, 0, 0, 8, 0, 0, 0, 0, 0x5a, 0, 0, 0, 5, 0x49]);
/** CommandComplete `BEGIN`, then ReadyForQuery (in a transaction): the answer to a BEGIN. */
const BEGIN_ANSWER = Buffer.concat([
  Buffer.from([0x43, 0, 0, 0, 10]),
  Buffer.from('BEGIN\0'),
  Buffer.from([0x5a, 0, 0, 0, 5, 0x54]),
]);

interface SilentServer {
  readonly url: string;
  close(): Promise<void>;
}

const servers: SilentServer[] = [];

/** A server that answers what it is sent with `answers` in turn, then nothing at all. */
async function silentPostgres(
  answers: readonly Buffer[] = [STARTUP_ANSWER],
): Promise<SilentServer> {
  const sockets = new Set<Socket>();
  const server: Server = createServer((socket) => {
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
    socket.on('error', () => undefined);
    const replies = [...answers];
    socket.on('data', () => {
      const reply = replies.shift();
      if (reply !== undefined) socket.write(reply);
    });
    // The rest is read and never answered; a Terminate closes our side.
    socket.on('end', () => socket.end());
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (typeof address !== 'object' || address === null) throw new Error('no port');
  const silent: SilentServer = {
    url: `postgresql://app_api@127.0.0.1:${String(address.port)}/app`,
    close: async () => {
      for (const socket of sockets) socket.destroy();
      await new Promise((resolve) => server.close(resolve));
    },
  };
  servers.push(silent);
  return silent;
}

afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => server.close()));
});

const STILL_WAITING = 'still waiting';

/** How `work` settled within `ms`: 'answered', 'rejected', or still waiting. */
async function within(work: Promise<unknown>, ms: number): Promise<unknown> {
  let timer: NodeJS.Timeout | undefined;
  const late = new Promise((resolve) => {
    timer = setTimeout(() => {
      resolve(STILL_WAITING);
    }, ms);
  });
  try {
    return await Promise.race([
      work.then(
        (value) => value,
        (error: unknown) => (error instanceof Error ? error.name : 'rejected'),
      ),
      late,
    ]);
  } finally {
    clearTimeout(timer);
  }
}

describe('a database that goes silent after the connection is made', () => {
  it("a limiter hit rejects within the limiter pool's client timeout", async () => {
    const server = await silentPostgres();
    const pools = createPools(server.url, recordingLogger());
    const store = createPostgresStore({
      pool: pools.limiter,
      hashKey: Buffer.alloc(32, 0x5a),
      logger: recordingLogger(),
    });
    try {
      const started = performance.now();
      expect(await within(store.hit('caller', 60_000, Date.now(), 'overflow'), 2_000)).not.toBe(
        STILL_WAITING,
      );
      expect(performance.now() - started).toBeLessThan(1_000);
    } finally {
      await within(pools.end(), 1_000);
    }
  });

  it('the role check answers unreachable within its own timeout and closes the connection', async () => {
    const server = await silentPostgres();
    const pools = createPools(server.url, recordingLogger());
    try {
      const started = performance.now();
      expect(await within(checkApplicationRole(pools.main, 300), 2_000)).toBe('unreachable');
      expect(performance.now() - started).toBeLessThan(1_000);
      // The connection is not handed out again: its query may still be waiting on the server.
      expect(pools.main.idleCount).toBe(0);
    } finally {
      await within(pools.end(), 1_000);
    }
  });

  // A short client timeout of the test's own: the main pool's is above its 5 s statement_timeout.
  it.each([
    ['its BEGIN', [STARTUP_ANSWER]],
    ['a statement in it', [STARTUP_ANSWER, BEGIN_ANSWER]],
  ])(
    'a transaction gets no answer to %s: it rejects, and its connection is closed, not kept',
    async (_, answers) => {
      const server = await silentPostgres(answers);
      const pool = new Pool({ connectionString: server.url, query_timeout: 100 });
      try {
        const outcome = await within(
          inTransaction(createDb(pool), (tx) => tx.execute('SELECT 1')),
          2_000,
        );
        expect(outcome).not.toBe(STILL_WAITING);
        await vi.waitFor(() => {
          expect(pool.totalCount).toBe(0);
        });
      } finally {
        await within(pool.end(), 1_000);
      }
    },
  );

  it.each([
    ['a new connection', 'connection_timeout', [], { connectionTimeoutMillis: 100 }],
    ['a statement', 'statement_timeout', [STARTUP_ANSWER], { query_timeout: 100 }],
  ])(
    'a request that gets no answer to %s answers 503, unreported (BE-24)',
    async (_, timeout, answers, limit) => {
      const server = await silentPostgres(answers);
      const pool = new Pool({ connectionString: server.url, ...limit });
      const logger = recordingLogger();
      const reporter = recordingReporter();
      const app = buildApp(testDeps({ logger, reporter }), {}, {});
      app.get('/run', async (c) => {
        await createDb(pool).execute('SELECT 1');
        return c.body(null, 204);
      });
      try {
        const response = await app.request('/run');

        expect(response.status).toBe(503);
        expect(response.headers.get('retry-after')).toBe('5');
        expect(reporter.reported).toEqual([]);
        expect(logger.logged).toMatchObject([{ level: 'warn', fields: { timeout } }]);
      } finally {
        await within(pool.end(), 1_000);
      }
    },
  );
});
