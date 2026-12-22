import { randomBytes } from 'node:crypto';
import { createServer, type Server, type Socket } from 'node:net';
import { Client, Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ConfigError } from '../src/env.ts';
import { createPools } from '../src/db/pool.ts';
import type { LogFields, Logger } from '../src/observability/log.ts';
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
  let created = false;
  let pool: Pool | undefined;
  // Started before the first statement, so a grant that fails still drops the role it made.
  try {
    await asAdmin(`CREATE ROLE ${role} LOGIN PASSWORD '${password}'`);
    created = true;
    await asAdmin(...grant(role));
    const url = new URL(db.appUrl);
    url.username = role;
    url.password = password;
    pool = new Pool({ connectionString: url.toString() });
    await run(pool);
  } finally {
    await pool?.end();
    if (created) await asAdmin(`DROP OWNED BY ${role}`, `DROP ROLE ${role}`);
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

  it('there are no default privileges (ADR 0092 decision 3)', async () => {
    expect(await asOwner(`SELECT count(*)::int AS entries FROM pg_default_acl`)).toEqual([
      { entries: 0 },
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

  it('checkApplicationRole refuses a member of app_owner that does not inherit its rights', async () => {
    // It must SET ROLE app_owner to use them, which it may: the has_*_privilege functions and
    // pg_has_role(…, 'USAGE') see nothing for it.
    await withProbeRole(
      (role) => [`GRANT app_owner TO ${role} WITH INHERIT FALSE`],
      async (pool) => {
        const inherited = await pool.query<{ create_in_database: boolean }>(
          `SELECT has_database_privilege(current_database(), 'CREATE') AS create_in_database`,
        );
        expect(inherited.rows).toEqual([{ create_in_database: false }]);

        expect(await roleCheckRefusal(pool)).toBeInstanceOf(ConfigError);
      },
    );
  });

  it('checkApplicationRole refuses a login that can RESET ROLE to the owner, whatever its current role', async () => {
    // Finding 4: the login is a member of the owner and of app_api, and its role setting makes
    // current_user app_api. One RESET ROLE gives the owner back.
    const table = `probe_made_${randomBytes(4).toString('hex')}`;
    try {
      await withProbeRole(
        (role) => [
          `GRANT app_owner TO ${role}`,
          `GRANT app_api TO ${role}`,
          `ALTER ROLE ${role} SET role = 'app_api'`,
        ],
        async (pool) => {
          const who = await pool.query<{ current: string; login_is_current: boolean }>(
            `SELECT current_user AS current, session_user = current_user AS login_is_current`,
          );
          expect(who.rows).toEqual([{ current: 'app_api', login_is_current: false }]);

          expect(await roleCheckRefusal(pool)).toBeInstanceOf(ConfigError);

          // The control: the same pool can in fact change the schema.
          const client = await pool.connect();
          try {
            await client.query(`RESET ROLE; SET ROLE app_owner; CREATE TABLE ${table} (id int)`);
          } finally {
            client.release(true);
          }
          expect(
            await asOwner(`SELECT count(*)::int AS made FROM pg_class WHERE relname = '${table}'`),
          ).toEqual([{ made: 1 }]);
        },
      );
    } finally {
      await asAdmin(`DROP TABLE IF EXISTS ${table}`);
    }
  });

  it('checkApplicationRole passes a login that is only a member of app_runtime', async () => {
    // The control for the three below: membership alone is what app_api has.
    await withProbeRole(
      (role) => [`GRANT app_runtime TO ${role}`],
      async (pool) => {
        expect(await checkApplicationRole(pool, 2_000)).toBe('ok');
      },
    );
  });

  // Nit 7: rights on a table that empty it, run code on its writes or pin it with a foreign key.
  it.each(['TRUNCATE', 'TRIGGER', 'REFERENCES'])(
    'checkApplicationRole refuses a member of app_runtime that holds %s on a table',
    async (privilege) => {
      await withProbeRole(
        (role) => [`GRANT app_runtime TO ${role}`, `GRANT ${privilege} ON players TO ${role}`],
        async (pool) => {
          expect(await roleCheckRefusal(pool)).toBeInstanceOf(ConfigError);
        },
      );
    },
  );

  it('checkApplicationRole refuses a role that owns a schema, even without CREATE on it', async () => {
    // An owner can drop its schema, and grant itself CREATE back, whatever its ACL says.
    await withProbeRole(
      (role) => [
        `CREATE SCHEMA ${role}_schema AUTHORIZATION ${role}`,
        `REVOKE CREATE ON SCHEMA ${role}_schema FROM ${role}`,
      ],
      async (pool) => {
        expect(await roleCheckRefusal(pool)).toBeInstanceOf(ConfigError);
      },
    );
  });

  it('checkApplicationRole refuses a role that owns a type', async () => {
    // An owner can DROP TYPE … CASCADE, and the columns of that type go with it.
    await withProbeRole(
      (role) => [
        `CREATE TYPE public.${role}_kind AS ENUM ('a', 'b')`,
        `ALTER TYPE public.${role}_kind OWNER TO ${role}`,
      ],
      async (pool) => {
        expect(await roleCheckRefusal(pool)).toBeInstanceOf(ConfigError);
      },
    );
  });

  it('checkApplicationRole refuses a role that owns a function', async () => {
    // An owner can replace a function that a default or a trigger calls.
    await withProbeRole(
      (role) => [
        `CREATE FUNCTION public.${role}_fn() RETURNS int LANGUAGE sql AS 'SELECT 1'`,
        `ALTER FUNCTION public.${role}_fn() OWNER TO ${role}`,
      ],
      async (pool) => {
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

  it("checkApplicationRole answers unreachable when the pool's own connect timeout fires first", async () => {
    // At start the main pool's connectionTimeoutMillis (2 s) can end a new connection before the
    // check's timer does: pg-pool then fails it with its own error, which is still an outage.
    const silent = await silentServer();
    const { port } = silent.server.address() as { port: number };
    const pool = new Pool({
      connectionString: `postgresql://app_api:x@127.0.0.1:${String(port)}/app`,
      connectionTimeoutMillis: 200,
    });
    pools.push(pool);

    try {
      expect(await checkApplicationRole(pool, 1_000)).toBe('unreachable');
    } finally {
      silent.close();
    }
  });
});

interface LoggedLine {
  readonly level: string;
  readonly msg: string;
  readonly fields: LogFields | undefined;
}

/** A logger that keeps its lines, and resolves `next` on the next one. */
function recordingLogger(): Logger & { lines: LoggedLine[]; next: () => Promise<LoggedLine> } {
  const lines: LoggedLine[] = [];
  let waiting: ((line: LoggedLine) => void) | undefined;
  const record =
    (level: string) =>
    (msg: string, fields?: LogFields): void => {
      const line = { level, msg, fields };
      lines.push(line);
      waiting?.(line);
      waiting = undefined;
    };
  return {
    lines,
    info: record('info'),
    warn: record('warn'),
    error: record('error'),
    next: () =>
      new Promise((resolve) => {
        waiting = resolve;
      }),
  };
}

describe('the pools', () => {
  it('each pool names the API, keeps time in UTC and bounds its statements', async () => {
    const pools = createPools(db.appUrl, recordingLogger());
    try {
      // Building them opened nothing.
      expect([pools.main.totalCount, pools.limiter.totalCount]).toEqual([0, 0]);
      expect(pools.main.options).toMatchObject({ max: 10, connectionTimeoutMillis: 2_000 });
      expect(pools.limiter.options).toMatchObject({ max: 2, connectionTimeoutMillis: 200 });
      // Opening a connection can take longer than the limiter's 200 ms on a busy machine.
      pools.limiter.options.connectionTimeoutMillis = 20_000;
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
    } finally {
      await pools.end();
    }
  });

  it('the pools listen for errors themselves, on the pool and on every client', async () => {
    const pools = createPools(db.appUrl, recordingLogger());
    try {
      const client = await pools.main.connect();
      try {
        // pg-pool takes its own listener off a client it hands out, so this one is the module's.
        expect(client.listenerCount('error')).toBe(1);
      } finally {
        client.release();
      }
      expect(pools.main.listenerCount('error')).toBe(1);
      expect(pools.limiter.listenerCount('error')).toBe(1);
    } finally {
      await pools.end();
    }
  });

  it('an idle session the server ends is logged without its message, and the pool reconnects', async () => {
    const logger = recordingLogger();
    const pools = createPools(db.appUrl, logger);
    try {
      const pid = (await pools.main.query<{ pid: number }>('SELECT pg_backend_pid() AS pid'))
        .rows[0]?.pid;
      const logged = logger.next();
      await asAdmin(`SELECT pg_terminate_backend(${String(pid)})`);

      // 57P01: the session was ended by an administrator's command.
      expect(await logged).toEqual({
        level: 'warn',
        msg: 'database connection lost',
        fields: { pool: 'main', sqlstate: '57P01' },
      });
      expect(logger.lines).toHaveLength(1);
      const after = await pools.main.query<{ one: number }>('SELECT 1 AS one');
      expect(after.rows).toEqual([{ one: 1 }]);
    } finally {
      await pools.end();
    }
  });

  it('a session ended inside a transaction does not crash the process, and its next statement fails', async () => {
    const logger = recordingLogger();
    const pools = createPools(db.appUrl, logger);
    try {
      const client = await pools.main.connect();
      let failure: unknown;
      try {
        await client.query('BEGIN');
        const pid = (await client.query<{ pid: number }>('SELECT pg_backend_pid() AS pid')).rows[0]
          ?.pid;
        const logged = logger.next();
        // As idle_in_transaction_session_timeout or a failover would: between two statements.
        await asAdmin(`SELECT pg_terminate_backend(${String(pid)})`);
        expect(await logged).toMatchObject({ msg: 'database connection lost' });

        failure = await client.query('SELECT 1').then(
          () => new Error('expected the statement to fail'),
          (error: unknown) => error,
        );
        expect(failure).toBeInstanceOf(Error);
      } finally {
        client.release(failure instanceof Error ? failure : undefined);
      }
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
