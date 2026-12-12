// `pnpm --filter @repo/api db:dump -- <pg_dump arguments>`: `pg_dump` that always leaves out the
// rows of the tables below (BE-23). Every dump or backup made from this repository goes through
// it. `rate_limit_windows.key_hash` is pseudonymised personal data kept in an ops table by an
// exception (ADR 0092 decision 6, PRIV-08): the table's definition is dumped, its rows never.
//
// Connection settings are `pg_dump`'s own (`PGHOST`, `PGUSER`, `PGDATABASE`, a service file or a
// `.pgpass`); a password on the command line would show in the process list.
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

/** Tables whose rows a dump must never hold. A new entry needs the same ruling as this one. */
const EXCLUDED_TABLE_DATA: readonly string[] = ['rate_limit_windows'];

/** `args` with one `--exclude-table-data` per table above added. The caller's come first. */
export function dumpArgs(args: readonly string[]): string[] {
  return [...args, ...EXCLUDED_TABLE_DATA.map((table) => `--exclude-table-data=${table}`)];
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const result = spawnSync('pg_dump', dumpArgs(process.argv.slice(2)), { stdio: 'inherit' });
  // A fixed text and the error's code: a message could quote an argument (CS-26).
  if (result.error)
    console.error(`could not run pg_dump: ${String((result.error as NodeJS.ErrnoException).code)}`);
  process.exitCode = result.status ?? 1;
}
