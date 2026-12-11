import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Client } from 'pg';
import type { PoolClient } from 'pg';
import { getConstructionPlans } from 'pg-boss';
import type { PgBoss } from 'pg-boss';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { checkDataMap, dataMap } from '../src/db/data-map.ts';
import { createBoss } from '../src/jobs/boss.ts';
import { readCatalog } from './db/catalog.ts';
import { useTestDatabase } from './db/harness.ts';

// pg-boss's schema, installed by a migration and pinned to the library's version (D8, ADR 0055,
// BE-02): the application's role runs it and cannot change it.
const db = useTestDatabase();

const migrations = fileURLToPath(new URL('../migrations', import.meta.url));
/** The comment line our grants follow in the migration; everything after it is ours. */
const GRANTS_MARKER = '-- Grants for the application (pgboss.io/install#runtime-roles):';
const LOCK_TIMEOUT = "SET LOCAL lock_timeout = '5s';";
/** Postgres's SQLSTATE for a privilege the role does not hold. */
const INSUFFICIENT_PRIVILEGE = '42501';

let boss: PgBoss;
const errors: unknown[] = [];

beforeAll(async () => {
  boss = createBoss(db.pool);
  boss.on('error', (error: unknown) => errors.push(error));
  await boss.start();
});

afterAll(async () => {
  await boss.stop({ graceful: false });
});

async function asOwner<T extends object>(sql: string): Promise<T[]> {
  const client = new Client({ connectionString: db.ownerUrl });
  await client.connect();
  try {
    return (await client.query<T>(sql)).rows;
  } finally {
    await client.end();
  }
}

/** The SQLSTATE `sql` fails with as the application's role, or `undefined` when it succeeds. */
async function sqlstateAsApp(sql: string): Promise<unknown> {
  try {
    await db.pool.query(sql);
    return undefined;
  } catch (error) {
    return (error as { code?: unknown }).code;
  }
}

/** The Up section of the pg-boss migration file. */
function migrationUp(): string {
  const files = readdirSync(migrations).filter((file) => file.endsWith('_pgboss-schema.sql'));
  expect(files).toHaveLength(1);
  const text = readFileSync(`${migrations}/${String(files[0])}`, 'utf8');
  const up = text.split('-- Up Migration\n')[1]?.split('-- Down Migration\n')[0];
  if (up === undefined) throw new Error('The migration has no Up section.');
  return up;
}

describe("pg-boss's schema", () => {
  it('pg-boss starts as app_api with its own migrations off', () => {
    // beforeAll started it: it throws when the schema is missing or older than this version.
    expect(errors).toEqual([]);
  });

  it("the migration is the pinned pg-boss's own install plan", () => {
    // The plan wraps itself in BEGIN and COMMIT; node-pg-migrate's transaction holds it instead.
    const plan = getConstructionPlans('pgboss')
      .replace(/^\s*BEGIN;\n/, '')
      .replace(/\n\s*COMMIT;\s*$/, '');
    const up = migrationUp();
    const [ours, grants] = up.split(`${GRANTS_MARKER}\n`);

    expect(grants).toMatch(/^GRANT /m);
    expect(ours?.trimStart().startsWith(LOCK_TIMEOUT)).toBe(true);
    expect(ours?.trimStart().slice(LOCK_TIMEOUT.length).trim()).toBe(plan.trim());
  });

  it('a queue is created without DDL', async () => {
    const countObjects = async () =>
      (
        await asOwner<{ n: number }>(
          `SELECT count(*)::int AS n FROM pg_catalog.pg_class c
             JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'pgboss'`,
        )
      )[0]?.n;
    const before = await countObjects();

    await boss.createQueue(`queue-${randomUUID()}`);

    expect(await countObjects()).toBe(before);
  });

  it('a job sent inside a business transaction exists after commit and not after rollback', async () => {
    const queue = `queue-${randomUUID()}`;
    await boss.createQueue(queue);

    /** A player and a job, written in one transaction that ends with `end`. */
    const inTransaction = async (end: 'COMMIT' | 'ROLLBACK') => {
      const client: PoolClient = await db.pool.connect();
      try {
        await client.query('BEGIN');
        const player = await client.query<{ id: string }>(
          'INSERT INTO players DEFAULT VALUES RETURNING id',
        );
        const jobId = await boss.send(queue, null, {
          db: { executeSql: (text, values) => client.query(text, values) },
        });
        await client.query(end);
        return { playerId: player.rows[0]?.id ?? '', jobId: jobId ?? '' };
      } finally {
        client.release();
      }
    };
    const playerExists = async (id: string) =>
      (await db.pool.query('SELECT 1 FROM players WHERE id = $1', [id])).rowCount === 1;

    const committed = await inTransaction('COMMIT');
    const rolledBack = await inTransaction('ROLLBACK');

    expect(await boss.findJobs(queue, { id: committed.jobId })).toMatchObject([
      { state: 'created' },
    ]);
    expect(await playerExists(committed.playerId)).toBe(true);
    expect(await boss.findJobs(queue, { id: rolledBack.jobId })).toEqual([]);
    expect(await playerExists(rolledBack.playerId)).toBe(false);
  });

  it('a sent job can be fetched and completed', async () => {
    const queue = `queue-${randomUUID()}`;
    await boss.createQueue(queue);
    const id = await boss.send(queue, { n: 1 });

    const [job] = await boss.fetch(queue);
    expect(job?.id).toBe(id);
    await boss.complete(queue, job?.id ?? '');

    expect(await boss.findJobs(queue, { id: id ?? '' })).toMatchObject([{ state: 'completed' }]);
  });

  it('one round of supervision as app_api raises no error', async () => {
    await boss.supervise();

    expect(errors).toEqual([]);
  });

  it("the application's role cannot alter pg-boss's tables", async () => {
    expect(await sqlstateAsApp('ALTER TABLE pgboss.job ADD COLUMN extra int')).toBe(
      INSUFFICIENT_PRIVILEGE,
    );
    expect(await sqlstateAsApp('DROP TABLE pgboss.queue')).toBe(INSUFFICIENT_PRIVILEGE);
    expect(await sqlstateAsApp('TRUNCATE pgboss.version')).toBe(INSUFFICIENT_PRIVILEGE);
    expect(await sqlstateAsApp('CREATE TABLE pgboss.extra (id int)')).toBe(INSUFFICIENT_PRIVILEGE);
  });
});

describe("the data map's exception for pg-boss", () => {
  it('pgboss tables pass the gate with exactly the runtime grants', async () => {
    const findings = checkDataMap(await readCatalog(db.ownerUrl), dataMap);

    expect(findings).toEqual([]);
  });

  it('a grant beyond the runtime grants on a pgboss table is a finding', async () => {
    await asOwner(`
      GRANT INSERT ON pgboss.bam TO app_runtime;
      GRANT UPDATE (version) ON pgboss.version TO app_runtime`);
    try {
      const findings = checkDataMap(await readCatalog(db.ownerUrl), dataMap);

      expect(findings).toEqual([
        'pgboss.bam grants the application INSERT, SELECT but its entry says SELECT; change the migration or the entry',
        'pgboss.version.version grants the application UPDATE on the column but its entry says nothing; change the migration or the entry',
      ]);
    } finally {
      await asOwner(`
        REVOKE INSERT ON pgboss.bam FROM app_runtime;
        REVOKE UPDATE (version) ON pgboss.version FROM app_runtime`);
    }
  });

  it('a new table in public still needs an entry', async () => {
    await asOwner('CREATE TABLE unlisted (id int CONSTRAINT unlisted_pkey PRIMARY KEY)');
    try {
      expect(checkDataMap(await readCatalog(db.ownerUrl), dataMap)).toEqual([
        "public.unlisted is in the database but has no entry in the data map; add one to its module's tables.ts",
      ]);
    } finally {
      await asOwner('DROP TABLE unlisted');
    }
  });
});
