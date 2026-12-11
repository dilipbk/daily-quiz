import { readFileSync } from 'node:fs';
import { Client } from 'pg';
import { describe, expect, it } from 'vitest';
import { POSTGRES_IMAGE } from './db/server.ts';
import { inParallel, useTestDatabase } from './db/harness.ts';

// The harness itself (D5, BE-02): what every other database test rests on.
const first = useTestDatabase();
const second = useTestDatabase();

/** Runs `sql` as the database's owner, the role migrations run as. */
async function asOwner(url: string, sql: string): Promise<void> {
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    await client.query(sql);
  } finally {
    await client.end();
  }
}

describe('the database test harness', () => {
  it('a test file gets its own database', async () => {
    const names = await Promise.all(
      [first, second].map(async (db) => {
        const result = await db.pool.query<{ name: string }>('SELECT current_database() AS name');
        return result.rows[0]?.name;
      }),
    );
    expect(names[0]).toBeDefined();
    expect(names[0]).not.toBe(names[1]);

    // The same table in each, made as the owner and granted the way a migration grants it.
    const table = 'CREATE TABLE marker (id int); GRANT SELECT, INSERT ON marker TO app_runtime;';
    await asOwner(first.ownerUrl, table);
    await asOwner(second.ownerUrl, table);
    await first.pool.query('INSERT INTO marker (id) VALUES (1)');

    const seen = await second.pool.query('SELECT id FROM marker');
    expect(seen.rowCount).toBe(0);
    const own = await first.pool.query('SELECT id FROM marker');
    expect(own.rowCount).toBe(1);
  });

  it('the database is Postgres 18.7 and the image is the one compose pins', async () => {
    const version = await first.pool.query<{ server_version_num: string }>(
      'SHOW server_version_num',
    );
    expect(version.rows[0]?.server_version_num).toBe('180007');

    const compose = readFileSync(new URL('../compose.yaml', import.meta.url), 'utf8');
    const pinned = /^\s+image:\s+(postgres:\S+)\s*$/m.exec(compose)?.[1];
    expect(pinned).toMatch(/^postgres:18\.7-trixie@sha256:[0-9a-f]{64}$/);
    expect(POSTGRES_IMAGE).toBe(pinned);
  });

  it('tests connect as app_api and migrations ran as a role that is not a superuser', async () => {
    const user = await first.pool.query<{ name: string }>('SELECT current_user AS name');
    expect(user.rows[0]?.name).toBe('app_api');

    const owner = await first.pool.query<{ rolname: string; rolsuper: boolean }>(
      `SELECT r.rolname, r.rolsuper
         FROM pg_class c JOIN pg_roles r ON r.oid = c.relowner
        WHERE c.oid = 'public.pgmigrations'::regclass`,
    );
    expect(owner.rows).toEqual([{ rolname: 'app_owner', rolsuper: false }]);
  });

  it("the harness's pools open the session the API's main pool has: UTC and its timeouts (D3)", async () => {
    for (const pool of [first.pool, first.createPool()]) {
      const { rows } = await pool.query(
        `SELECT current_setting('TimeZone') AS time_zone,
                current_setting('statement_timeout') AS statement_timeout,
                current_setting('idle_in_transaction_session_timeout') AS idle_in_transaction`,
      );
      expect(rows).toEqual([
        { time_zone: 'UTC', statement_timeout: '5s', idle_in_transaction: '10s' },
      ]);
    }
  });

  it('createPool gives another connection as app_api to the same database', async () => {
    const pool = first.createPool();
    const result = await pool.query<{ name: string; db: string }>(
      'SELECT current_user AS name, current_database() AS db',
    );
    const expected = await first.pool.query<{ db: string }>('SELECT current_database() AS db');
    expect(result.rows[0]).toEqual({ name: 'app_api', db: expected.rows[0]?.db });

    // Independently of the code under test: a per-file database, and not the second handle's.
    expect(result.rows[0]?.db).toMatch(/^test_[0-9a-f]{16}$/);
    const other = await second.pool.query<{ db: string }>('SELECT current_database() AS db');
    expect(result.rows[0]?.db).not.toBe(other.rows[0]?.db);
  });

  it('inParallel starts every call before any finishes', async () => {
    const n = 5;
    let started = 0;
    let release = (): void => undefined;
    const everyoneStarted = new Promise<void>((resolve) => (release = resolve));
    const results = await inParallel(n, async (i) => {
      started += 1;
      if (started === n) release();
      // A call that ran alone would wait here forever, so the race turns that into a failure.
      await Promise.race([
        everyoneStarted,
        new Promise<never>((_, reject) =>
          setTimeout(() => {
            reject(new Error(`call ${String(i)} finished waiting with ${String(started)} started`));
          }, 1_000),
        ),
      ]);
      return i;
    });
    expect(results).toEqual([0, 1, 2, 3, 4]);
  });
});
