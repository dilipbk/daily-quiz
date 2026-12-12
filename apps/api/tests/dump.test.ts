import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// `db:dump` as a command (BE-23): it runs `pg_dump` with the caller's arguments and the
// exclusion, and ends with its exit code. A stand-in `pg_dump` on the PATH reports what it got.
const SCRIPT = fileURLToPath(new URL('../scripts/dump.ts', import.meta.url));

function run(args: string[], standIn: string) {
  const dir = mkdtempSync(join(tmpdir(), 'pg-dump-'));
  writeFileSync(join(dir, 'pg_dump'), `#!/bin/sh\n${standIn}\n`);
  chmodSync(join(dir, 'pg_dump'), 0o755);
  return spawnSync(process.execPath, [SCRIPT, ...args], {
    encoding: 'utf8',
    env: { PATH: `${dir}:${process.env.PATH ?? ''}` },
  });
}

describe('pnpm db:dump (PRIV-08)', () => {
  it('runs pg_dump with the caller’s arguments and the exclusion of the limiter’s rows', () => {
    const result = run(['--schema-only', 'app'], 'echo "$@"');

    expect(result.stdout.trim()).toBe(
      '--exclude-table-data=public.rate_limit_windows --exclude-table-data=public.auth_sessions --schema-only app',
    );
    expect(result.status).toBe(0);
  });

  it('puts the exclusion before the caller’s arguments and drops the leading -- that pnpm passes on', () => {
    // Everything after a `--` is positional to pg_dump, so the exclusion must not follow one.
    const result = run(['--', '-U', 'postgres', 'app'], 'echo "$@"');

    expect(result.stdout.trim()).toBe(
      '--exclude-table-data=public.rate_limit_windows --exclude-table-data=public.auth_sessions -U postgres app',
    );
  });

  it('names the table with its schema, so a changed search_path cannot make the exclusion match nothing', () => {
    expect(run([], 'echo "$@"').stdout).toContain('--exclude-table-data=public.rate_limit_windows');
  });

  it('ends with the exit code of pg_dump', () => {
    expect(run([], 'exit 3').status).toBe(3);
  });
});
