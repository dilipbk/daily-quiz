import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Client } from 'pg';
import { describe, expect, it } from 'vitest';
import { runSeed } from '../seed/run.ts';
import { useTestDatabase } from './db/harness.ts';

// The seed against real Postgres (D6, BE-02): deterministic, safe to run again, and written as
// the application's role, so it needs no grant the API lacks.
const db = useTestDatabase();

const RUN = fileURLToPath(new URL('../seed/run.ts', import.meta.url));

/** The ids `--players <count>` seeds, written out by hand. */
function expectedIds(count: number): string[] {
  return Array.from(
    { length: count },
    (_, i) => `00000000-0000-7000-8000-${String(i + 1).padStart(12, '0')}`,
  );
}

async function query<T>(url: string, text: string): Promise<T[]> {
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    return (await client.query(text)).rows as T[];
  } finally {
    await client.end();
  }
}

async function playerIds(): Promise<string[]> {
  const rows = await query<{ id: string }>(db.ownerUrl, 'SELECT id FROM players ORDER BY id');
  return rows.map((row) => row.id);
}

/** Runs the seed in this process; its exit code and its lines, parsed. */
async function seed(argv: readonly string[]) {
  const lines: string[] = [];
  const code = await runSeed(
    argv,
    { DATABASE_URL: db.appUrl, ADMIN_DATABASE_URL: db.staffUrl },
    (line) => lines.push(line),
  );
  return { code, lines: lines.map((line) => JSON.parse(line) as Record<string, unknown>) };
}

/** Runs `node seed/run.ts` as the package script does; its exit code and output. */
function seedProcess(argv: readonly string[], databaseUrl: string) {
  const child = spawn(process.execPath, [RUN, ...argv], {
    env: { DATABASE_URL: databaseUrl, ADMIN_DATABASE_URL: db.staffUrl },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  child.stdout.on('data', (chunk: Buffer) => (output += chunk.toString()));
  child.stderr.on('data', (chunk: Buffer) => (output += chunk.toString()));
  return new Promise<{ code: number | null; output: string }>((resolve) => {
    child.on('close', (code) => {
      resolve({ code, output });
    });
  });
}

describe('the seed', () => {
  it('seeding twice leaves the same rows', async () => {
    const first = await seed(['--players', '5']);
    const afterFirst = await playerIds();
    const second = await seed(['--players', '5']);

    expect(first.code).toBe(0);
    expect(second.code).toBe(0);
    expect(first.lines).toEqual([
      expect.objectContaining({ msg: 'seeded', table: 'players', added: 5 }),
      expect.objectContaining({ msg: 'seeded', table: 'content_versions', added: 16 }),
    ]);
    expect(second.lines).toEqual([
      expect.objectContaining({ msg: 'seeded', table: 'players', added: 0 }),
      expect.objectContaining({ msg: 'seeded', table: 'content_versions', added: 0 }),
    ]);
    expect(await playerIds()).toEqual(afterFirst);
    // Every version is published, the daily's included.
    expect(
      await query(
        db.ownerUrl,
        'SELECT kind, count(*)::int AS n FROM content_publications GROUP BY kind ORDER BY kind',
      ),
    ).toEqual([
      { kind: 'collection', n: 1 },
      { kind: 'daily', n: 1 },
      { kind: 'question', n: 13 },
      { kind: 'quiz', n: 1 },
    ]);
  });

  it('seeded ids are the same on every run', async () => {
    await query(db.ownerUrl, 'DELETE FROM players');
    await seed(['--players', '3']);
    const first = await playerIds();
    await query(db.ownerUrl, 'DELETE FROM players');
    await seed(['--players', '3']);

    expect(first).toEqual(expectedIds(3));
    expect(await playerIds()).toEqual(expectedIds(3));
  });

  it('the seed runs as app_api', async () => {
    await query(db.ownerUrl, 'DELETE FROM players');
    // The premise: the test database's application URL is the API's role, not the owner.
    expect(await query(db.appUrl, 'SELECT current_user AS role')).toEqual([{ role: 'app_api' }]);

    // As the package script runs it, with the default count.
    const { code, output } = await seedProcess([], db.appUrl);

    expect(output).toContain('"added":20');
    expect(code).toBe(0);
    expect(await playerIds()).toEqual(expectedIds(20));
  });

  it('the seed refuses a host that is not local unless it is named', async () => {
    const url = 'postgres://seed-user:do-not-print-pw@db.example.com:6543/prod_db';

    const { code, output } = await seedProcess([], url);

    expect(code).toBe(1);
    expect(output).toContain('--allow-host');
    for (const part of ['seed-user', 'do-not-print-pw', 'db.example.com', '6543', 'prod_db']) {
      expect(output).not.toContain(part);
    }
  });
});
