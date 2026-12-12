import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { dumpArgs, EXCLUDED_TABLE_DATA } from '../scripts/dump.ts';
import { useTestDatabase } from './db/harness.ts';

// BE-23: a database dump leaves out the limiter's rows, which hold pseudonymised personal data
// (ADR 0092 decision 6, PRIV-08). `pnpm --filter @repo/api db:dump` is the one place a dump is
// made from this repository; this runs the same arguments through the `pg_dump` the server's own
// image ships, since a host's may be older than the server.
const db = useTestDatabase();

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

/** A row whose hash is `hash`, and a player: what a dump holds and what it must not. */
async function insertRows(hash: Buffer): Promise<void> {
  await db.pool.query(
    `INSERT INTO rate_limit_windows (key_hash, window_start, window_end, hits)
     VALUES ($1, now(), now() + interval '1 minute', 7)`,
    [hash],
  );
  await db.pool.query('INSERT INTO players DEFAULT VALUES');
}

describe('the database dump', () => {
  it('names the limiter table among the tables whose data it leaves out, after the caller’s own arguments', () => {
    expect(EXCLUDED_TABLE_DATA).toEqual(['rate_limit_windows']);
    expect(dumpArgs(['--data-only', '--format=plain'])).toEqual([
      '--data-only',
      '--format=plain',
      '--exclude-table-data=rate_limit_windows',
    ]);
  });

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

  it('holds no row of it when only that table is asked for, or only data', async () => {
    const hash = randomBytes(32);
    await insertRows(hash);
    const marker = hash.toString('hex');

    expect(pgDump(dumpArgs(['--data-only', '--table=rate_limit_windows']))).not.toContain(marker);
    expect(pgDump(dumpArgs(['--data-only']))).not.toContain(marker);
    expect(pgDump(dumpArgs(['--format=plain', '--inserts']))).not.toContain(marker);
  });
});
