import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { seedPlayers } from '../seed/players.ts';
import { createDb, inTransaction } from '../src/db/client.ts';
import { insertPlayer } from '../src/players/index.ts';
import { players } from '../src/players/tables.ts';
import {
  countQueries,
  expectIndexUsed,
  expectQueryBudget,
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
    const result = await expectQueryBudget(db, 1, () => db.pool.query('SELECT 7 AS seven'));
    expect(result.rows).toEqual([{ seven: 7 }]);
  });

  it('an N+1 goes over its budget and the failure lists the statements', async () => {
    const app = createDb(db.pool);
    const ids: string[] = [];
    for (let i = 0; i < 5; i += 1) ids.push((await insertPlayer(app)).id);

    const reading = expectQueryBudget(db, 2, async () => {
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
