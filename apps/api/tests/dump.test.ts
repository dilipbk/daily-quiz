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

    expect(result.stdout.trim()).toBe('--schema-only app --exclude-table-data=rate_limit_windows');
    expect(result.status).toBe(0);
  });

  it('ends with the exit code of pg_dump', () => {
    expect(run([], 'exit 3').status).toBe(3);
  });
});
