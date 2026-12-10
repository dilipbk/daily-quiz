import { randomBytes } from 'node:crypto';
import { createServer, type Server, type Socket } from 'node:net';
import { Client, Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ConfigError } from '../src/env.ts';
import { createPools } from '../src/db/pool.ts';
import { checkApplicationRole } from '../src/db/role-check.ts';
import { useTestDatabase } from './db/harness.ts';

// The API's own role can read and write what migrations grant it and cannot change the schema
// (D2, BE-02). Every statement below is one a bug or an injected query might try.
const db = useTestDatabase();

/** Postgres's SQLSTATE for "permission denied". */
const INSUFFICIENT_PRIVILEGE = '42501';

/** Runs `sql` as the database's owner, the role migrations run as. */
async function asOwner<T extends object>(sql: string): Promise<T[]> {
  const client = new Client({ connectionString: db.ownerUrl });
  await client.connect();
  try {
    return (await client.query<T>(sql)).rows;
  } finally {
    await client.end();
  }
}

/** Runs each statement as the container's superuser, in this file's database. */
async function asAdmin(...statements: string[]): Promise<void> {
  const client = new Client({ connectionString: db.adminUrl });
  await client.connect();
  try {
    for (const sql of statements) await client.query(sql);
  } finally {
    await client.end();
  }
}

/**
 * A login role made for one test, given what `grant` gives it, and a pool connected as it.
 * Roles are cluster-wide and files run in parallel, so its name is unique, and it is dropped
 * with everything it owns when the test ends.
 */
async function withProbeRole(
  grant: (role: string) => string[],
  run: (pool: Pool) => Promise<void>,
): Promise<void> {
  const role = `probe_${randomBytes(6).toString('hex')}`;
  const password = randomBytes(16).toString('hex');
  await asAdmin(`CREATE ROLE ${role} LOGIN PASSWORD '${password}'`, ...grant(role));
  const url = new URL(db.appUrl);
  url.username = role;
  url.password = password;
  const pool = new Pool({ connectionString: url.toString() });
  try {
    await run(pool);
  } finally {
    await pool.end();
    await asAdmin(`DROP OWNED BY ${role}`, `DROP ROLE ${role}`);
  }
}

async function roleCheckRefusal(pool: Pool): Promise<unknown> {
  return checkApplicationRole(pool, 2_000).then(
    () => new Error('expected a ConfigError'),
    (error: unknown) => error,
  );
}

async function refusalCode(sql: string): Promise<unknown> {
  try {
    await db.pool.query(sql);
  } catch (error) {
    return (error as { code?: unknown }).code;
  }
  throw new Error('expected the statement to be refused');
}

describe("the application's role", () => {
  beforeAll(async () => {
    // A table to try to change, made and granted the way a migration makes and grants one.
    await asOwner('CREATE TABLE target (id int); GRANT SELECT, INSERT ON target TO app_runtime;');
  });

  it.each([
    ['create a table', 'CREATE TABLE intruder (id int)'],
    ['alter a table', 'ALTER TABLE target ADD COLUMN extra int'],
    ['create an index', 'CREATE INDEX target_id_idx ON target (id)'],
    ['drop a table', 'DROP TABLE target'],
    ['truncate a table', 'TRUNCATE target'],
    ['create a schema', 'CREATE SCHEMA intruder'],
    ['create an extension', 'CREATE EXTENSION pgcrypto'],
    ['create a role', 'CREATE ROLE intruder'],
    ['read the migration history', 'SELECT * FROM pgmigrations'],
  ])("the application's role cannot %s", async (_, sql) => {
    expect(await refusalCode(sql)).toBe(INSUFFICIENT_PRIVILEGE);
  });

  it("the application's role owns nothing and holds no CREATE", async () => {
    const owned = await asOwner<{ relname: string }>(
      `SELECT c.relname
         FROM pg_class c JOIN pg_roles r ON r.oid = c.relowner
        WHERE r.rolname IN ('app_api', 'app_runtime')`,
    );
    expect(owned).toEqual([]);

    const rights = await asOwner(
      `SELECT r.rolname,
              r.rolsuper, r.rolcreaterole, r.rolcreatedb, r.rolbypassrls,
              has_database_privilege(r.rolname, current_database(), 'CREATE') AS create_in_database,
              EXISTS (
                SELECT FROM pg_namespace n
                 WHERE n.nspname NOT LIKE 'pg\\_%' AND n.nspname <> 'information_schema'
                   AND has_schema_privilege(r.rolname, n.oid, 'CREATE')
              ) AS create_in_a_schema
         FROM pg_roles r
        WHERE r.rolname IN ('app_api', 'app_runtime')
        ORDER BY r.rolname`,
    );
    const none = {
      rolsuper: false,
      rolcreaterole: false,
      rolcreatedb: false,
      rolbypassrls: false,
      create_in_database: false,
      create_in_a_schema: false,
    };
    expect(rights).toEqual([
      { rolname: 'app_api', ...none },
      { rolname: 'app_runtime', ...none },
    ]);
  });

  it('the public schema is open to app_runtime and to no one by default', async () => {
    // Postgres lets every role use `public`; the base migration takes that back, so a role made
    // later sees nothing until a migration grants it.
    const usage = await asOwner(
      `SELECT has_schema_privilege('public', 'public', 'USAGE') AS everyone,
              has_schema_privilege('app_runtime', 'public', 'USAGE') AS app_runtime`,
    );
    expect(usage).toEqual([{ everyone: false, app_runtime: true }]);
  });
});

describe('checkApplicationRole', () => {
  const pools: Pool[] = [];
  afterAll(async () => {
    await Promise.all(pools.map((pool) => pool.end()));
  });

  it('checkApplicationRole passes app_api', async () => {
    expect(await checkApplicationRole(db.pool, 2_000)).toBe('ok');
  });

  it('checkApplicationRole refuses the owner', async () => {
    const owner = new Pool({ connectionString: db.ownerUrl });
    pools.push(owner);
    const url = new URL(db.ownerUrl);

    const refusal = await checkApplicationRole(owner, 2_000).then(
      () => new Error('expected a ConfigError'),
      (error: unknown) => error,
    );

    expect(refusal).toBeInstanceOf(ConfigError);
    const message = (refusal as Error).message;
    expect(message).toContain('DATABASE_URL');
    for (const part of [
      url.username,
      url.password,
      url.hostname,
      url.port,
      url.pathname.slice(1),
    ]) {
      expect(message).not.toContain(part);
    }
  });

  it('checkApplicationRole refuses a role that owns a table and holds nothing else', async () => {
    await withProbeRole(
      (role) => [
        `CREATE TABLE ${role}_table (id int)`,
        `ALTER TABLE ${role}_table OWNER TO ${role}`,
      ],
      async (pool) => {
        // Owning the table is all it has: no attribute, no CREATE anywhere, no membership.
        const rights = await pool.query<Record<string, boolean>>(
          `SELECT r.rolsuper OR r.rolcreaterole OR r.rolcreatedb OR r.rolbypassrls AS attribute,
                  has_database_privilege(current_database(), 'CREATE') AS create_in_database,
                  has_schema_privilege('public', 'CREATE') AS create_in_public,
                  EXISTS (SELECT FROM pg_auth_members m WHERE m.member = r.oid) AS a_member
             FROM pg_roles r WHERE r.rolname = current_user`,
        );
        expect(rights.rows).toEqual([
          { attribute: false, create_in_database: false, create_in_public: false, a_member: false },
        ]);

        expect(await roleCheckRefusal(pool)).toBeInstanceOf(ConfigError);
      },
    );
  });

  it('checkApplicationRole refuses a role that is a member of app_owner', async () => {
    await withProbeRole(
      (role) => [`GRANT app_owner TO ${role}`],
      async (pool) => {
        // It owns nothing and was granted nothing itself: what it can do comes from app_owner.
        const own = await pool.query<{ owned: number }>(
          `SELECT count(*)::int AS owned FROM pg_class WHERE relowner =
             (SELECT oid FROM pg_roles WHERE rolname = current_user)`,
        );
        expect(own.rows).toEqual([{ owned: 0 }]);

        expect(await roleCheckRefusal(pool)).toBeInstanceOf(ConfigError);
      },
    );
  });

  it('checkApplicationRole answers unreachable for a closed port within its timeout', async () => {
    const port = await closedPort();
    const pool = new Pool({
      connectionString: `postgresql://app_api:x@127.0.0.1:${String(port)}/app`,
    });
    pools.push(pool);

    const started = performance.now();
    expect(await checkApplicationRole(pool, 1_000)).toBe('unreachable');
    expect(performance.now() - started).toBeLessThan(1_000);
  });

  it('checkApplicationRole answers unreachable when the server never answers, at its timeout', async () => {
    const silent = await silentServer();
    const { port } = silent.server.address() as { port: number };
    const pool = new Pool({
      connectionString: `postgresql://app_api:x@127.0.0.1:${String(port)}/app`,
      // Longer than the check's own timeout, so the check's timer is what answers.
      connectionTimeoutMillis: 5_000,
    });
    pools.push(pool);

    try {
      const started = performance.now();
      expect(await checkApplicationRole(pool, 300)).toBe('unreachable');
      const elapsed = performance.now() - started;
      expect(elapsed).toBeGreaterThanOrEqual(290);
      expect(elapsed).toBeLessThan(1_500);
    } finally {
      silent.close();
    }
  });
});

describe('the pools', () => {
  it('each pool names the API, keeps time in UTC and bounds its statements', async () => {
    const pools = createPools(db.appUrl);
    try {
      const show = async (pool: Pool) =>
        (
          await pool.query<Record<string, string>>(
            `SELECT current_setting('application_name') AS application_name,
                    current_setting('TimeZone') AS time_zone,
                    current_setting('statement_timeout') AS statement_timeout,
                    current_setting('idle_in_transaction_session_timeout') AS idle_timeout`,
          )
        ).rows[0];

      expect(await show(pools.main)).toEqual({
        application_name: 'daily-quiz-api',
        time_zone: 'UTC',
        statement_timeout: '5s',
        idle_timeout: '10s',
      });
      expect(await show(pools.limiter)).toMatchObject({
        application_name: 'daily-quiz-api',
        time_zone: 'UTC',
        statement_timeout: '200ms',
      });
      expect(pools.main.options.max).toBe(10);
      expect(pools.limiter.options.max).toBe(2);
    } finally {
      await pools.end();
    }
  });

  it('a session the server ends does not crash the process, and the next query reconnects', async () => {
    const pools = createPools(db.appUrl);
    try {
      const pid = (await pools.main.query<{ pid: number }>('SELECT pg_backend_pid() AS pid'))
        .rows[0]?.pid;
      const ended = new Promise<void>((resolve) => {
        pools.main.once('error', () => {
          resolve();
        });
      });
      // An idle pooled client whose server ends it emits `error` on the pool: with no listener
      // Node would treat it as unhandled and stop the process. A role may end its own sessions.
      await db.pool.query('SELECT pg_terminate_backend($1)', [pid]);
      await ended;

      const after = await pools.main.query<{ one: number }>('SELECT 1 AS one');
      expect(after.rows).toEqual([{ one: 1 }]);
    } finally {
      await pools.end();
    }
  });
});

/** A port nothing listens on: bound, then closed. */
async function closedPort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as { port: number };
  await new Promise<void>((resolve) => {
    server.close(() => {
      resolve();
    });
  });
  return port;
}

/** A server that accepts connections and never says a word, as a hung database would. */
async function silentServer(): Promise<{ server: Server; close: () => void }> {
  const sockets: Socket[] = [];
  const server = createServer((socket) => sockets.push(socket));
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  return {
    server,
    close: () => {
      for (const socket of sockets) socket.destroy();
      server.close();
    },
  };
}
