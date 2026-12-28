// `pnpm --filter @repo/api db:dump <pg_dump arguments>`: `pg_dump` that always leaves out the
// rows of the tables below (BE-23, ADR 0105). Every dump or backup made from this repository goes
// through it. `rate_limit_windows.key_hash` is pseudonymised personal data kept in an ops table by
// an exception (ADR 0092 decision 6, PRIV-08): the table's definition is dumped, its rows never.
//
// Connection settings are `pg_dump`'s own (`PGHOST`, `PGUSER`, `PGDATABASE`, a service file or a
// `.pgpass`); a password on the command line would show in the process list. Write the dump to
// an absolute path outside the repository (`--file=/path/out.sql`): it holds personal data.
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

/**
 * Tables whose rows a dump must never hold, schema-qualified: `pg_dump` resolves an unqualified
 * pattern under the session's `search_path`, so a role, a `PGOPTIONS` or a conninfo that changes
 * it would make the exclusion match nothing, and the dump would still exit 0. A new entry needs
 * a ruling as these had. A restore needs no session: a device starts one from its secret
 * (ADRs 0106, 0140).
 */
const EXCLUDED_TABLE_DATA: readonly string[] = [
  'public.rate_limit_windows',
  'public.auth_sessions',
];

/**
 * The exclusions, then the caller's arguments with a leading `--` dropped (pnpm passes the one in
 * `pnpm db:dump -- ...` on). The exclusions come first because everything after a `--` is
 * positional to `pg_dump`.
 */
export function dumpArgs(args: readonly string[]): string[] {
  const rest = args[0] === '--' ? args.slice(1) : args;
  return [...EXCLUDED_TABLE_DATA.map((table) => `--exclude-table-data=${table}`), ...rest];
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const result = spawnSync('pg_dump', dumpArgs(process.argv.slice(2)), { stdio: 'inherit' });
  // A fixed text and the error's code: a message could quote an argument (CS-26).
  if (result.error)
    console.error(`could not run pg_dump: ${String((result.error as NodeJS.ErrnoException).code)}`);
  process.exitCode = result.status ?? 1;
}
