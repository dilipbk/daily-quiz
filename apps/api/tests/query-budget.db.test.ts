import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { seedPlayers } from '../seed/players.ts';
import { createApp } from '../src/app.ts';
import { createConfigService } from '../src/config/service.ts';
import { defaultConfigValues } from '../src/config/values.ts';
import { createDb, inTransaction } from '../src/db/client.ts';
import type { Pool } from '../src/db/pool.ts';
import { silentLogger } from '../src/observability/log.ts';
import { insertPlayer } from '../src/players/index.ts';
import { players } from '../src/players/tables.ts';
import { createPostgresStore } from '../src/rate-limit/postgres-store.ts';
import type { PostgresStore } from '../src/rate-limit/postgres-store.ts';
import type { RateLimitStore } from '../src/rate-limit/store.ts';
import { handlersOf } from '../src/routes.ts';
import { NOW } from './support.ts';
import {
  countQueries,
  expectIndexUsed,
  expectAtMostQueries,
  expectExactQueries,
  explainOf,
  useTestDatabase,
} from './db/harness.ts';

// Every round trip to the database is counted, so a handler's cost is a number a test holds, and
// an index the planner should use is asserted on the real plan (D6, BE-02; roadmap §7).
const db = useTestDatabase();

const SEEDED = 100_000;

describe('query counts and budgets', () => {
  it('the counter counts every statement, BEGIN and COMMIT included', async () => {
    const marker = randomUUID();
    const { queries } = await countQueries(db, () =>
      inTransaction(createDb(db.pool), async (tx) => {
        await insertPlayer(tx);
        await tx.insert(players).values({ id: marker });
      }),
    );

    expect(queries.count).toBe(4);
    expect(queries.statements).toHaveLength(4);
    expect(queries.statements[0]).toMatch(/^begin$/i);
    expect(queries.statements[1]).toMatch(/^insert into "players"/);
    expect(queries.statements[2]).toMatch(/^insert into "players".*\$1/);
    expect(queries.statements[3]).toMatch(/^commit$/i);
    // The text with its placeholders, never a value.
    expect(queries.statements.join('\n')).not.toContain(marker);
  });

  it('pool.query is counted once, though it goes through a client', async () => {
    const { result, queries } = await countQueries(db, () => db.pool.query('SELECT 1 AS one'));
    expect(result.rows).toEqual([{ one: 1 }]);
    expect(queries).toEqual({ count: 1, statements: ['SELECT 1 AS one'] });
  });

  it('a statement on a second pool of the same database is counted', async () => {
    const second = db.createPool();
    const { queries } = await countQueries(db, async () => {
      await db.pool.query('SELECT 1');
      const client = await second.connect();
      try {
        await client.query('SELECT 2');
        await client.query({ text: 'SELECT $1::int', values: [3] });
      } finally {
        client.release();
      }
    });
    expect(queries.statements).toEqual(['SELECT 1', 'SELECT 2', 'SELECT $1::int']);
  });

  it('nothing is counted outside countQueries', async () => {
    await db.pool.query('SELECT 1');
    const { queries } = await countQueries(db, () => Promise.resolve());
    expect(queries).toEqual({ count: 0, statements: [] });
  });

  it('a run within its budget returns its result', async () => {
    const result = await expectAtMostQueries(db, 1, () => db.pool.query('SELECT 7 AS seven'));
    expect(result.rows).toEqual([{ seven: 7 }]);
  });

  it('an N+1 goes over its budget and the failure lists the statements', async () => {
    const app = createDb(db.pool);
    const ids: string[] = [];
    for (let i = 0; i < 5; i += 1) ids.push((await insertPlayer(app)).id);

    const reading = expectAtMostQueries(db, 2, async () => {
      for (const id of ids) await app.select().from(players).where(eq(players.id, id));
    });

    await expect(reading).rejects.toThrow('5 statements against a budget of 2');
    const message = await reading.then(
      () => '',
      (error: unknown) => (error as Error).message,
    );
    for (let n = 1; n <= 5; n += 1) {
      expect(message).toMatch(new RegExp(`^${String(n)}\\. select .*\\$1`, 'm'));
    }
    expect(message).not.toContain(ids[0]);
  });

  it('seeding 100,000 players is one statement, and a second run adds none', async () => {
    const app = createDb(db.pool);
    const { result, queries } = await countQueries(db, () => seedPlayers(app, SEEDED));
    expect(result).toBe(SEEDED);
    expect(queries.count).toBe(1);
    expect(await seedPlayers(app, SEEDED)).toBe(0);

    const first = await app
      .select({ id: players.id })
      .from(players)
      .where(eq(players.id, '00000000-0000-7000-8000-000000000001'));
    expect(first).toHaveLength(1);
    const last = await app
      .select({ id: players.id })
      .from(players)
      .where(eq(players.id, '00000000-0000-7000-8000-000000100000'));
    expect(last).toHaveLength(1);
  });

  it('a primary-key lookup on 100,000 players uses players_pkey', async () => {
    // Seeded by the test before; the call is safe to repeat.
    await seedPlayers(createDb(db.pool), SEEDED);
    const plan = await explainOf(db, {
      sql: 'SELECT id, created_at FROM players WHERE id = $1',
      params: ['00000000-0000-7000-8000-000000054321'],
    });
    expectIndexUsed(plan, 'players_pkey');
  });

  it('expectIndexUsed fails on a plan that cannot use the index, naming its nodes', async () => {
    const plan = await explainOf(db, {
      sql: 'SELECT id FROM players WHERE created_at > $1',
      params: [new Date(0)],
    });
    expect(() => {
      expectIndexUsed(plan, 'players_pkey');
    }).toThrow(/players_pkey.*Seq Scan/);
  });
});

/**
 * The round trips of one request through the whole pipeline, the limiter's one statement
 * included (D6), by handler name. A handler with no row here fails the first test below.
 */
const HANDLER_BUDGETS: Readonly<Record<string, number>> = {
  getConfig: 1,
};

/** The budgets of what is served outside the registry's handlers. */
const NOT_MODIFIED_BUDGET = 1;
const OPENAPI_BUDGET = 1;
const UNMATCHED_BUDGET = 1;
const HEALTH_BUDGET = 0;

/** What @hono/node-server gives a request beside it: the socket it came in on. */
const fromCaller = { incoming: { socket: { remoteAddress: '203.0.113.40' } } };

/** The real app on the counted pool, with the Postgres store the API wires. */
/**
 * The Postgres store the API wires, after its first hit: a process's first hit starts a sweep
 * (ADR 0094), which is not a request's cost, so it is run and settled before anything is counted.
 * The clock stays at NOW, so no other sweep is due.
 */
async function sweptStore(pool: Pool, hashKey: Buffer): Promise<PostgresStore> {
  const store = createPostgresStore({ pool, hashKey, logger: silentLogger });
  await store.hit('warm-up', 60_000, NOW, 'overflow:address:default');
  await store.idle();
  return store;
}

/** The real app on the counted pool, with the given store. */
function appOn(rateLimitStore: RateLimitStore) {
  const app = createApp({ commit: 'abc1234', now: () => NOW, rateLimitStore });
  return (path: string, headers: Record<string, string> = {}) =>
    Promise.resolve(app.request(path, { headers }, fromCaller));
}

/** The handlers whose budget a test below has measured; the last test compares it with the rows. */
const measured = new Set<string>();

describe('the budget of every request', () => {
  it('every handler has a query budget', () => {
    const handlers = handlersOf({ config: createConfigService(defaultConfigValues) });

    expect(Object.keys(handlers).filter((name) => !(name in HANDLER_BUDGETS))).toEqual([]);
  });

  it("getConfig is exactly one statement: the limiter's upsert", async () => {
    const get = appOn(await sweptStore(db.pool, Buffer.alloc(32, 0x33)));
    const { result, queries } = await countQueries(db, () => get('/config'));

    expect(result.status).toBe(200);
    expect(queries.count).toBe(HANDLER_BUDGETS.getConfig);
    measured.add('getConfig');
    expect(queries.statements[0]).toMatch(
      /^insert into "rate_limit_windows" .* on conflict \("key_hash","window_start"\) do update .* returning "hits"$/,
    );
  });

  it('a 304 from getConfig, /openapi.json, an unmatched path and /health keep their budgets', async () => {
    const get = appOn(await sweptStore(db.pool, Buffer.alloc(32, 0x33)));
    const first = await get('/config');
    const etag = first.headers.get('etag') ?? '';
    expect(etag).not.toBe('');

    expect(
      (
        await expectExactQueries(db, NOT_MODIFIED_BUDGET, () =>
          get('/config', { 'If-None-Match': etag }),
        )
      ).status,
    ).toBe(304);
    expect((await expectExactQueries(db, OPENAPI_BUDGET, () => get('/openapi.json'))).status).toBe(
      200,
    );
    expect(
      (await expectExactQueries(db, UNMATCHED_BUDGET, () => get('/no-such-path'))).status,
    ).toBe(404);
    expect((await expectExactQueries(db, HEALTH_BUDGET, () => get('/health'))).status).toBe(200);
  });

  it('negative control: a second statement in getConfig breaks its budget', async () => {
    const store = await sweptStore(db.pool, Buffer.alloc(32, 0x34));
    // A store that sends one statement more, as an N+1 in a handler would.
    const chatty: RateLimitStore = {
      hit: async (...args) => {
        await db.pool.query('SELECT 1');
        return store.hit(...args);
      },
    };
    const get = appOn(chatty);
    const budget = HANDLER_BUDGETS.getConfig ?? 0;

    await expect(expectExactQueries(db, budget, () => get('/config'))).rejects.toThrow(
      `a budget of ${String(budget)}: expected [ 'SELECT 1', …(1) ] to have a length of 1 but got 2`,
    );
  });

  // Last in the file: a row that no test above measured is a budget nobody holds.
  it('every handler budget is measured by a test in this file', () => {
    expect(Object.keys(HANDLER_BUDGETS).filter((name) => !measured.has(name))).toEqual([]);
  });
});
