import { createServer, type AddressInfo, type Socket } from 'node:net';
import { fileURLToPath } from 'node:url';
import { DatabaseError, type Client, type ClientConfig } from 'pg';
import { afterEach, describe, expect, it } from 'vitest';
import { runMigrate } from '../src/migrate.ts';

// These need no database. The smoke script proves the rest against real Postgres (ADR 0080).
const migrations = fileURLToPath(new URL('../migrations', import.meta.url));

async function migrate(
  env: NodeJS.ProcessEnv,
  signal?: AbortSignal,
): Promise<{ code: number; output: string }> {
  const lines: string[] = [];
  const code = await runMigrate({ env, dir: migrations, log: (line) => lines.push(line), signal });
  return { code, output: lines.join('\n') };
}

/** A row's value, as a server error quotes it: it must never reach the output. */
const MARKER = 'BE20-row-value-7f3a';

/** A Postgres error as the driver builds it, with the marker in every field that can quote a row. */
function rowError(code: string, fields: Partial<DatabaseError> = {}): DatabaseError {
  const error = new DatabaseError(`invalid input syntax for type uuid: "${MARKER}"`, 0, 'error');
  Object.assign(error, {
    severity: 'ERROR',
    code,
    detail: `Key (ref)=(${MARKER}) already exists.`,
    hint: MARKER,
    where: `SQL statement "SELECT '${MARKER}'::uuid"`,
    ...fields,
  });
  return error;
}

interface Script {
  /** The error the query `sql` fails with, or undefined when it succeeds. */
  readonly fail?: (sql: string) => Error | undefined;
  readonly lockObtained?: boolean;
  /** The migrations the history table says have run. */
  readonly ran?: readonly string[];
}

/**
 * A client that answers node-pg-migrate's own queries as an empty database would, so the real
 * runner and the real driver's error class run without a server.
 */
function fakeDatabase(script: Script): (config: ClientConfig) => Client {
  const rowsFor = (sql: string): unknown[] => {
    if (sql.includes('pg_backend_pid')) return [{ pid: 1 }];
    if (sql.includes('pg_try_advisory_lock'))
      return [{ lockObtained: script.lockObtained ?? true }];
    if (sql.includes('pg_advisory_unlock')) return [{ lockReleased: true }];
    if (sql.startsWith('SELECT name FROM')) return (script.ran ?? []).map((name) => ({ name }));
    return [];
  };
  return () => {
    const fake = {
      connect: () => Promise.resolve(),
      end: () => Promise.resolve(),
      on: () => fake,
      query: (query: string | { text: string }) => {
        const sql = typeof query === 'string' ? query : query.text;
        const failure = script.fail?.(sql);
        if (failure !== undefined) return Promise.reject(failure);
        const rows = rowsFor(sql);
        return Promise.resolve({ rows, rowCount: rows.length, command: '', oid: 0, fields: [] });
      },
    };
    return fake as unknown as Client;
  };
}

async function migrateFixture(
  fixture: string,
  script: Script,
): Promise<{ code: number; output: string }> {
  const lines: string[] = [];
  const code = await runMigrate({
    env: { MIGRATION_DATABASE_URL: 'postgresql://smoke:do-not-print@127.0.0.1:1/none' },
    dir: fileURLToPath(new URL(`fixtures/${fixture}`, import.meta.url)),
    log: (line) => lines.push(line),
    newClient: fakeDatabase(script),
  });
  return { code, output: lines.join('\n') };
}

/** A database that accepts connections and never answers, so a run waits on it. */
interface SilentDatabase {
  readonly url: string;
  connections(): number;
  close(): Promise<void>;
}

const opened: SilentDatabase[] = [];

async function silentDatabase(): Promise<SilentDatabase> {
  const sockets = new Set<Socket>();
  const server = createServer((socket) => sockets.add(socket));
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  const database: SilentDatabase = {
    url: `postgresql://smoke:do-not-print@127.0.0.1:${String(port)}/none?sslmode=disable`,
    connections: () => sockets.size,
    close: () => {
      for (const socket of sockets) socket.destroy();
      return new Promise((resolve) => {
        server.close(() => {
          resolve();
        });
      });
    },
  };
  opened.push(database);
  return database;
}

async function until(condition: () => boolean): Promise<void> {
  const deadline = performance.now() + 2_000;
  while (!condition()) {
    if (performance.now() > deadline) throw new Error('timed out');
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

afterEach(async () => {
  await Promise.all(opened.splice(0).map((database) => database.close()));
});

describe('runMigrate', () => {
  it('refuses to start without MIGRATION_DATABASE_URL, even when DATABASE_URL is set', async () => {
    const { code, output } = await migrate({
      DATABASE_URL: 'postgresql://app:do-not-print@127.0.0.1:1/app?sslmode=disable',
    });

    expect(code).toBe(1);
    expect(output).toContain('MIGRATION_DATABASE_URL');
    expect(output).not.toContain('do-not-print');
  });

  it('exits 1 when the database is unreachable and never prints the connection string', async () => {
    const { code, output } = await migrate({
      MIGRATION_DATABASE_URL: 'postgresql://smoke:do-not-print@127.0.0.1:1/none?sslmode=disable',
    });

    expect(code).toBe(1);
    expect(output).toMatch(
      /^migrate failed: Error ECONNREFUSED before any migration ran \(message withheld\)$/m,
    );
    expect(output).not.toContain('do-not-print');
  });
});

// A data migration's error can quote a row, and roadmap §7 keeps personal data out of logs: the
// failure line names the SQLSTATE and the migration, never the driver's message (BE-20, ADR 0097).
describe('runMigrate when a migration fails', () => {
  it('PRIV-08: a cast that fails on a row prints the SQLSTATE and the migration, not the row', async () => {
    const { code, output } = await migrateFixture('migrations-cast', {
      fail: (sql) => (sql.includes('::uuid') ? rowError('22P02') : undefined),
    });

    expect(code).toBe(1);
    expect(output).toContain(
      'migrate failed: SQLSTATE 22P02 in migration 2_cast_refs (message withheld)',
    );
    expect(output).toContain('> Rolling back attempted migration ...');
    expect(output).not.toContain(MARKER);
    expect(output).not.toContain('invalid input syntax');
  });

  it("PRIV-08: node-pg-migrate's own failure output holds neither the message nor the SQL", async () => {
    const { output } = await migrateFixture('migrations-cast', {
      fail: (sql) => (sql.includes('::uuid') ? rowError('22P02') : undefined),
    });

    // node-pg-migrate 9 logs `Error executing:`, the statement and the driver's message.
    expect(output).not.toContain('Error executing');
    expect(output).not.toContain('ALTER TABLE');
    expect(output).toContain('migrate: a line of node-pg-migrate output was withheld (error)');
  });

  it('PRIV-08: a query inside a TypeScript migration is put on that migration', async () => {
    const { code, output } = await migrateFixture('migrations-in-action', {
      fail: (sql) => (sql.includes('::uuid') ? rowError('22P02') : undefined),
    });

    expect(code).toBe(1);
    expect(output).toContain(
      'migrate failed: SQLSTATE 22P02 in migration 2_backfill (message withheld)',
    );
    expect(output).not.toContain(MARKER);
  });

  it('PRIV-08: a constraint that fails at commit names the commit, the table and the constraint', async () => {
    const { code, output } = await migrateFixture('migrations-cast', {
      fail: (sql) =>
        sql === 'COMMIT'
          ? rowError('23505', { table: 'fixture_rows', constraint: 'fixture_rows_ref_key' })
          : undefined,
    });

    expect(code).toBe(1);
    expect(output).toContain(
      'migrate failed: SQLSTATE 23505 at commit, after migration 2_cast_refs (table fixture_rows, constraint fixture_rows_ref_key; message withheld)',
    );
    expect(output).not.toContain(MARKER);
  });

  it('PRIV-08: a table or constraint name that is not a plain identifier is withheld', async () => {
    const { output } = await migrateFixture('migrations-cast', {
      fail: (sql) =>
        sql.includes('::uuid')
          ? rowError('23505', { table: `rows of ${MARKER}`, constraint: `"${MARKER}"` })
          : undefined,
    });

    expect(output).toContain(
      'migrate failed: SQLSTATE 23505 in migration 2_cast_refs (message withheld)',
    );
    expect(output).not.toContain(MARKER);
  });

  it('PRIV-08: a failure to release the lock after a good run is reported without its message', async () => {
    const { code, output } = await migrateFixture('migrations-cast', {
      fail: (sql) => (sql.includes('pg_advisory_unlock') ? new Error(MARKER) : undefined),
    });

    expect(code).toBe(0);
    expect(output).toContain('migrate done: 2 applied');
    expect(output).toContain('migrate: a line of node-pg-migrate output was withheld (warn)');
    expect(output).not.toContain(MARKER);
  });

  it('says another run holds the lock when the advisory lock is taken', async () => {
    const { code, output } = await migrateFixture('migrations-cast', { lockObtained: false });

    expect(code).toBe(1);
    expect(output).toContain(
      'migrate failed: another run holds the migration lock (advisory lock mode is fail)',
    );
  });
});

// Node is PID 1 in the container, where a signal with no handler does nothing: a platform
// stopping a release would wait out its kill timeout and SIGKILL the run (ADR 0080).
describe('runMigrate when the platform stops it', () => {
  it.each([
    ['SIGTERM', 143],
    ['SIGINT', 130],
  ] as const)(
    'on %s while it waits for the database, stops at once and exits %i',
    async (signal, code) => {
      const database = await silentDatabase();
      const controller = new AbortController();
      const started = performance.now();

      const run = migrate({ MIGRATION_DATABASE_URL: database.url }, controller.signal);
      await until(() => database.connections() === 1);
      controller.abort(signal);
      const { code: exitCode, output } = await run;

      expect(exitCode).toBe(code);
      expect(performance.now() - started).toBeLessThan(2_000);
      expect(output).toContain(`migrate stopped on ${signal}`);
      expect(output).not.toContain('do-not-print');
    },
  );

  it('does not connect when the signal arrived first', async () => {
    const database = await silentDatabase();
    const controller = new AbortController();
    controller.abort('SIGTERM');

    const { code } = await migrate({ MIGRATION_DATABASE_URL: database.url }, controller.signal);

    expect(code).toBe(143);
    expect(database.connections()).toBe(0);
  });

  it('names both migrations when one that has not run sorts before one that has', async () => {
    const { code, output } = await migrateFixture('migrations-cast', { ran: ['2_cast_refs'] });

    expect(code).toBe(1);
    expect(output).toContain(
      'migrate failed: migration 1_rows has not run but sorts before 2_cast_refs, which has',
    );
  });

  it('says the migration files could not be loaded, without the loader message', async () => {
    const { code, output } = await migrateFixture('missing', {});

    expect(code).toBe(1);
    expect(output).toContain(
      'migrate failed: the migration files could not be loaded (message withheld)',
    );
  });

  it('PRIV-08: a commit before a migration that runs outside the transaction is put on the commit', async () => {
    const { code, output } = await migrateFixture('migrations-no-transaction', {
      fail: (sql) =>
        sql === 'COMMIT;'
          ? rowError('23505', { table: 'fixture_rows', constraint: 'fixture_rows_ref_key' })
          : undefined,
    });

    expect(code).toBe(1);
    expect(output).toContain(
      'migrate failed: SQLSTATE 23505 at commit, after migration 1_rows (table fixture_rows, constraint fixture_rows_ref_key; message withheld)',
    );
    expect(output).not.toContain(MARKER);
  });

  it('PRIV-08: a Node error code of five letters is not called a SQLSTATE', async () => {
    const { output } = await migrateFixture('migrations-cast', {
      fail: (sql) =>
        sql.includes('::uuid') ? Object.assign(new Error(MARKER), { code: 'EPIPE' }) : undefined,
    });

    expect(output).toContain(
      'migrate failed: Error EPIPE in migration 2_cast_refs (message withheld)',
    );
    expect(output).not.toContain(MARKER);
  });

  it('PRIV-08: a history table that cannot be created is said in fixed words', async () => {
    const { code, output } = await migrateFixture('migrations-cast', {
      fail: (sql) => (sql.includes('information_schema.tables') ? rowError('42501') : undefined),
    });

    expect(code).toBe(1);
    expect(output).toContain(
      'migrate failed: the migrations table could not be checked or created (message withheld)',
    );
    expect(output).not.toContain(MARKER);
  });
});
