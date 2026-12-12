import { execFileSync, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { chmodSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { dumpArgs } from '../scripts/dump.ts';
import { useTestDatabase } from './db/harness.ts';

// BE-23: a database dump leaves out the limiter's rows, which hold pseudonymised personal data
// (ADR 0092 decision 6, PRIV-08). `pnpm --filter @repo/api db:dump` is the one place a dump is
// made from this repository; this runs the same arguments through the `pg_dump` the server's own
// image ships, since a host's may be older than the server.
const db = useTestDatabase();
const SCRIPT = fileURLToPath(new URL('../scripts/dump.ts', import.meta.url));

/** The dump `args` ask for, as text, made inside the Postgres container as the owner. */
function pgDump(args: readonly string[]): string {
  const url = new URL(db.ownerUrl);
  return execFileSync(
    'docker',
    [
      'exec',
      '--env',
      `PGPASSWORD=${decodeURIComponent(url.password)}`,
      db.containerId,
      'pg_dump',
      '--host=127.0.0.1',
      `--username=${decodeURIComponent(url.username)}`,
      `--dbname=${url.pathname.slice(1)}`,
      ...args,
    ],
    { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
  );
}

/**
 * `scripts/dump.ts` run as an operator runs it: as a command, with `pg_dump` found on the PATH.
 * The `pg_dump` on this PATH is a shim that runs the server container's own, as the owner, and
 * hands `PGOPTIONS` on, since a host's `pg_dump` may be older than the server.
 */
function runWrapper(args: readonly string[], env: Record<string, string> = {}) {
  const url = new URL(db.ownerUrl);
  const dir = mkdtempSync(join(tmpdir(), 'pg-dump-shim-'));
  const shim = join(dir, 'pg_dump');
  writeFileSync(
    shim,
    `#!/bin/sh
exec docker exec -e PGPASSWORD -e PGOPTIONS ${db.containerId} pg_dump --host=127.0.0.1 \
  --username=${decodeURIComponent(url.username)} --dbname=${url.pathname.slice(1)} "$@"
`,
  );
  chmodSync(shim, 0o755);
  return spawnSync(process.execPath, [SCRIPT, ...args], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    env: {
      PATH: `${dir}:${process.env.PATH ?? ''}`,
      HOME: process.env.HOME ?? '',
      PGPASSWORD: decodeURIComponent(url.password),
      ...env,
    },
  });
}

/** A row whose hash is `hash`, and a player: what a dump holds and what it must not. */
async function insertRows(hash: Buffer): Promise<void> {
  await db.pool.query(
    `INSERT INTO rate_limit_windows (key_hash, window_start, window_end, hits)
     VALUES ($1, now(), now() + interval '1 minute', 7)`,
    [hash],
  );
  await db.pool.query('INSERT INTO players DEFAULT VALUES');
}

describe('the database dump (PRIV-08)', () => {
  it('holds no rate_limit_windows row, and every other table’s rows are still there', async () => {
    const hash = randomBytes(32);
    await insertRows(hash);
    const marker = hash.toString('hex');

    // The control: without the exclusion the hash is in the dump, so the test can fail.
    expect(pgDump([])).toContain(marker);

    const dump = pgDump(dumpArgs([]));
    expect(dump).not.toContain(marker);
    expect(dump).not.toMatch(/COPY public\.rate_limit_windows .* FROM stdin;\n.+/);
    // The table itself is in the dump: only its rows are left out.
    expect(dump).toContain('CREATE UNLOGGED TABLE public.rate_limit_windows');
    expect(dump).toMatch(/COPY public\.players .* FROM stdin;\n.+/);
  });

  it('SEC-02: holds no session token, and does hold the device credential a restore needs', async () => {
    const token = randomBytes(24).toString('hex');
    const deviceId = `device-${randomBytes(8).toString('hex')}`;
    await db.pool.query(
      `WITH player AS (INSERT INTO players DEFAULT VALUES RETURNING id),
            auth_user AS (
              INSERT INTO auth_users (name, email, email_verified, is_anonymous, player_id)
              SELECT 'Anonymous', id || '@guest.invalid', false, true, id FROM player RETURNING id),
            credential AS (
              INSERT INTO device_credentials (device_id, player_id, secret_hash)
              SELECT $2, id, sha256('x') FROM player)
       INSERT INTO auth_sessions (token, user_id, expires_at)
       SELECT $1, id, now() + interval '7 days' FROM auth_user`,
      [token, deviceId],
    );

    expect(pgDump([])).toContain(token);

    const dump = pgDump(dumpArgs([]));
    expect(dump).not.toContain(token);
    expect(dump).toContain(deviceId);
  });

  it('holds no row of it when only that table is asked for, or only data', async () => {
    const hash = randomBytes(32);
    await insertRows(hash);
    const marker = hash.toString('hex');

    expect(pgDump(dumpArgs(['--data-only', '--table=rate_limit_windows']))).not.toContain(marker);
    expect(pgDump(dumpArgs(['--data-only']))).not.toContain(marker);
    expect(pgDump(dumpArgs(['--format=plain', '--inserts']))).not.toContain(marker);
  });

  it.each([
    ['as documented, with pnpm’s leading --', ['--', '--format=plain'], {}],
    ['without it', ['--format=plain'], {}],
    [
      'under a session whose search_path finds no public schema',
      ['--format=plain'],
      { PGOPTIONS: '-c search_path=pg_catalog' },
    ],
    [
      'under a search_path that names no schema at all',
      ['--', '--format=plain'],
      { PGOPTIONS: '-c search_path=nowhere' },
    ],
  ] as const)(
    'the command %s: exit 0, no rate_limit_windows row, the other tables’ rows kept',
    async (_name, args, env) => {
      const hash = randomBytes(32);
      await insertRows(hash);

      const result = runWrapper(args, env);

      expect(result.stderr).not.toMatch(
        /too many command-line arguments|invalid connection option/,
      );
      expect(result.status).toBe(0);
      expect(result.stdout).not.toContain(hash.toString('hex'));
      expect(result.stdout).toMatch(/COPY public\.players .* FROM stdin;\n.+/);
    },
  );
});
