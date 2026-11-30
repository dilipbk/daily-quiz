import { runner } from 'node-pg-migrate';
import { Client } from 'pg';
import { ConfigError, readMigrationUrl } from './env.ts';

/** node-pg-migrate's history table, in the `public` schema (ADR 0080). */
export const MIGRATIONS_TABLE = 'pgmigrations';

export interface MigrateOptions {
  readonly env: NodeJS.ProcessEnv;
  /** The folder of migrations to apply: `apps/api/migrations` in the image. */
  readonly dir: string;
  readonly log: (line: string) => void;
  /** Aborted with the signal's name, `SIGTERM` or `SIGINT`, when the platform stops the run. */
  readonly signal?: AbortSignal;
}

/** Exit codes for a run stopped by a signal: 128 plus the signal's number, as a shell reports. */
const EXIT_ON_SIGNAL: Readonly<Record<string, number>> = { SIGINT: 130, SIGTERM: 143 };

/**
 * Applies every pending migration in `dir` and returns the process's exit code: 0 when the
 * database is up to date, 1 when it failed, 143 or 130 when SIGTERM or SIGINT stopped it. It
 * reads only `MIGRATION_DATABASE_URL`, and nothing it prints contains the connection string.
 */
export async function runMigrate({ env, dir, log, signal }: MigrateOptions): Promise<number> {
  let connectionString: string;
  try {
    connectionString = readMigrationUrl(env);
  } catch (error) {
    if (!(error instanceof ConfigError)) throw error;
    log(error.message);
    return 1;
  }

  let client: Client | undefined;
  let backendPid: number | undefined;
  let stoppedBy: string | undefined;
  let announceStopped = (): void => undefined;
  const stopped = new Promise<void>((resolve) => (announceStopped = resolve));
  const stop = (): void => {
    stoppedBy = typeof signal?.reason === 'string' ? signal.reason : 'abort';
    log(`migrate stopping on ${stoppedBy}`);
    // Ending the session from the server's side rolls its open transaction back and releases
    // the advisory lock at once, even in the middle of a long statement. The run doesn't wait
    // for its own connection to close: pg can't interrupt a connection attempt in progress.
    void terminateBackend(connectionString, backendPid).finally(() => {
      void client?.end().catch(() => undefined);
      announceStopped();
    });
  };
  if (signal?.aborted === true) stop();
  else signal?.addEventListener('abort', stop, { once: true });

  const apply = async (): Promise<number> => {
    try {
      // Inside the try, so even a connection string the driver can't read fails the same way.
      client = new Client({
        connectionString,
        connectionTimeoutMillis: 10_000,
        application_name: 'daily-quiz-migrate',
      });
      // A session the server ends (a restart, pg_terminate_backend) is reported by the query it
      // breaks. Without a listener the same 'error' event would crash the process instead.
      client.on('error', () => undefined);
      await client.connect();
      const pid = await client.query<{ pid: number }>('SELECT pg_backend_pid() AS pid');
      backendPid = pid.rows[0]?.pid;
      const applied = await runner({
        dbClient: client,
        dir,
        direction: 'up',
        migrationsTable: MIGRATIONS_TABLE,
        // Each set explicitly: node-pg-migrate's docs and source disagree on some defaults.
        // A run's migrations commit together, except that one calling `pgm.noTransaction()`
        // (CREATE INDEX CONCURRENTLY) commits those before it and runs on its own.
        singleTransaction: true,
        checkOrder: true,
        // A second run while one holds the lock fails at once and changes nothing.
        advisoryLockMode: 'fail',
        log,
      });
      log(`migrate done: ${String(applied.length)} applied`);
      return 0;
    } catch (error) {
      if (stoppedBy === undefined) {
        log(`migrate failed: ${redacted(describe(error), connectionString)}`);
      }
      return 1;
    } finally {
      await client?.end().catch(() => undefined);
    }
  };

  try {
    const outcome = stoppedBy === undefined ? await Promise.race([apply(), stopped]) : undefined;
    if (stoppedBy === undefined && outcome !== undefined) return outcome;
    log(`migrate stopped on ${stoppedBy ?? 'abort'}; what it had not committed was rolled back`);
    return EXIT_ON_SIGNAL[stoppedBy ?? ''] ?? 1;
  } finally {
    signal?.removeEventListener('abort', stop);
  }
}

/** Ends the migration's session from a second connection. Best effort: it never throws. */
async function terminateBackend(connectionString: string, pid: number | undefined): Promise<void> {
  if (pid === undefined) return;
  const stopper = new Client({
    connectionString,
    connectionTimeoutMillis: 3_000,
    application_name: 'daily-quiz-migrate-stop',
  });
  stopper.on('error', () => undefined);
  try {
    await stopper.connect();
    await stopper.query('SELECT pg_terminate_backend($1)', [pid]);
  } catch {
    // The database is out of reach too: closing our own connection is all that is left.
  } finally {
    await stopper.end().catch(() => undefined);
  }
}

function describe(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  const code = (error as { code?: unknown }).code;
  return error.message || (typeof code === 'string' ? code : error.name);
}

/** Belt and braces: no message the driver or the tool writes may carry the password. */
function redacted(message: string, connectionString: string): string {
  const password = URL.parse(connectionString)?.password ?? '';
  if (password === '') return message;
  let decoded = password;
  try {
    decoded = decodeURIComponent(password);
  } catch {
    // A malformed escape: the raw form is the only one that could appear.
  }
  return message.replaceAll(password, '***').replaceAll(decoded, '***');
}
