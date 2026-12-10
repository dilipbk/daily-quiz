// What `migrate` prints. A migration's error can quote a row (a cast's message quotes the value,
// a unique violation's detail quotes the key), and roadmap §7 keeps personal data out of logs, so
// nothing here prints an error's message: a failure names its SQLSTATE, the migration it stopped
// in and the schema objects involved, and node-pg-migrate's own output passes only where its
// text is fixed (BE-20, ADR 0097).
import type { RunnerOption } from 'node-pg-migrate';
import { CODE_NAME } from './observability/crash.ts';

type RunnerLogger = NonNullable<RunnerOption['logger']>;

/** A migration's name as node-pg-migrate gives it: its file name without the extension. */
const MIGRATION_NAME = /^[\w.-]{1,200}$/;
/** An unquoted Postgres identifier, as the table, column and constraint names of our DDL are. */
const PG_IDENTIFIER = /^[A-Za-z_][\w$]{0,62}$/;
/** A Postgres error code. */
const SQLSTATE = /^[0-9A-Z]{5}$/;
/** A Node system error's code, such as `ECONNREFUSED` or `ERR_INVALID_URL`. */
const NODE_CODE = /^E[A-Z0-9_]{1,40}$/;

/** node-pg-migrate's lines that hold nothing but fixed text and a migration's name. */
const FIXED_LINES: readonly RegExp[] = [
  /^No migrations to run!$/,
  /^> Migrating files:$/,
  /^> - [\w.-]{1,200}$/,
  /^### MIGRATION [\w.-]{1,200} \((?:UP|DOWN)\) ###$/,
  /^> Rolling back attempted migration \.\.\.$/,
  /^#> WARNING: Need to break single transaction! <$/,
  /^#> WARNING: This migration is not wrapped in a transaction! <$/,
];

// node-pg-migrate 9's own refusals, recognised by their text. Each is rewritten from what was
// matched, never printed: its loader's message, for one, quotes whatever the loader threw.
const LOCK_TAKEN = "Another migration is already running. Advisory lock mode is set to 'fail'.";
const OUT_OF_ORDER =
  /^Not run migration ([\w.-]{1,200}) is preceding already run migration ([\w.-]{1,200})$/;
const NOT_LOADED = 'Error loading migration files: ';

export interface RunWatch {
  /** The logger node-pg-migrate writes to: it passes the fixed lines and withholds the rest. */
  readonly logger: RunnerLogger;
  /** Told each statement that succeeded, to see which migrations have been recorded. */
  readonly succeeded: (sql: string) => void;
  /** Where the run is: `before any migration ran`, `in migration <name>` or `at commit, …`. */
  readonly where: () => string;
}

/**
 * Follows a node-pg-migrate run through its output and its statements. The migrations it will
 * apply come from its `> - <name>` lines; each one is done once its history row is written, its
 * last statement. The first that is not done is the one a failure stopped in, even when the
 * failure comes from a query inside a TypeScript migration, before node-pg-migrate's
 * `### MIGRATION` line for it.
 */
export function watchRun(log: (line: string) => void, migrationsTable: string): RunWatch {
  const listed: string[] = [];
  const recorded = new Set<string>();
  const historyRow = new RegExp(
    `^INSERT INTO "[^"]*"\\."${migrationsTable}" \\(name, run_on\\) VALUES \\('(.*)', NOW\\(\\)\\);$`,
    's',
  );
  const pass =
    (level: string) =>
    (line: string): void => {
      const name = /^> - (.*)$/s.exec(line)?.[1];
      if (name !== undefined) listed.push(name);
      log(
        FIXED_LINES.some((fixed) => fixed.test(line))
          ? line
          : `migrate: a line of node-pg-migrate output was withheld (${level})`,
      );
    };
  return {
    logger: { debug: pass('debug'), info: pass('info'), warn: pass('warn'), error: pass('error') },
    succeeded: (sql) => {
      const name = historyRow.exec(sql)?.[1];
      if (name !== undefined) recorded.add(name);
    },
    where: () => {
      if (listed.length === 0) return 'before any migration ran';
      const stoppedIn = listed.find((name) => !recorded.has(name));
      if (stoppedIn === undefined) return 'at commit, after the last migration';
      return `in migration ${MIGRATION_NAME.test(stoppedIn) ? stoppedIn : '[name withheld]'}`;
    },
  };
}

/** A string property of an error, or undefined. */
function field(error: Error, key: string): string | undefined {
  const value: unknown = (error as unknown as Record<string, unknown>)[key];
  return typeof value === 'string' ? value : undefined;
}

/**
 * `migrate failed: <what> <where> (<objects>; message withheld)`. What failed is the SQLSTATE
 * of a Postgres error, otherwise the error's name and its Node code. Never the message, the
 * detail, the hint, the context or a name that is not a plain identifier. It never throws.
 */
export function failureLine(thrown: unknown, where: string): string {
  try {
    if (!(thrown instanceof Error)) {
      return `migrate failed: a value that is not an Error ${where} (withheld)`;
    }
    if (thrown.message === LOCK_TAKEN) {
      return 'migrate failed: another run holds the migration lock (advisory lock mode is fail)';
    }
    const order = OUT_OF_ORDER.exec(thrown.message);
    if (order !== null) {
      const [, notRun, ran] = order;
      return `migrate failed: migration ${String(notRun)} has not run but sorts before ${String(ran)}, which has`;
    }
    if (thrown.message.startsWith(NOT_LOADED)) {
      return 'migrate failed: the migration files could not be loaded (message withheld)';
    }
    const code = field(thrown, 'code');
    const name = CODE_NAME.test(thrown.name) ? thrown.name : '[name withheld]';
    const what =
      code !== undefined && SQLSTATE.test(code)
        ? `SQLSTATE ${code}`
        : code !== undefined && NODE_CODE.test(code)
          ? `${name} ${code}`
          : name;
    const objects = ['table', 'column', 'constraint'].flatMap((key) => {
      const value = field(thrown, key);
      return value !== undefined && PG_IDENTIFIER.test(value) ? [`${key} ${value}`] : [];
    });
    const notes = objects.length === 0 ? '' : `${objects.join(', ')}; `;
    return `migrate failed: ${what} ${where} (${notes}message withheld)`;
  } catch {
    // A getter that throws, a revoked proxy.
    return `migrate failed: an error that could not be described ${where}`;
  }
}
