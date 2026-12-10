import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  lintMigrations,
  mainMigrations,
  SQUAWK_RULES,
  type MigrationFinding,
} from './db/migration-lint.ts';

// The migration rules of ADR 0093 (D4, BE-02), each shown to refuse a fixture that breaks it
// (CS-30), and the real migrations held to them.

const fixtures = fileURLToPath(new URL('fixtures/migrations-lint/', import.meta.url));
const migrations = fileURLToPath(new URL('../migrations', import.meta.url));

/** Lints one fixture folder as a branch whose `main` has none of its files. */
async function lint(
  fixture: string,
  mainFiles: readonly string[] = [],
): Promise<MigrationFinding[]> {
  const dir = join(fixtures, fixture);
  return [
    ...(await lintMigrations(dir, mainFiles, (file) => readFileSync(join(dir, file), 'utf8'))),
  ];
}

async function rulesOf(fixture: string): Promise<string[]> {
  return [...new Set((await lint(fixture)).map((finding) => finding.rule))].sort();
}

describe('the migration lint (ADR 0093)', () => {
  it('the real migrations pass', async () => {
    const main = mainMigrations();
    if (main === undefined) {
      // A local clone may have no origin/main; CI always has it.
      if (process.env.CI !== undefined) throw new Error('origin/main cannot be resolved in CI.');
      console.log(
        'migration lint: origin/main not found, so the order and edit checks did not run',
      );
    }
    expect(await lintMigrations(migrations, main ?? [])).toEqual([]);
  });

  it('squawk runs exactly the rules D4 names', () => {
    expect([...SQUAWK_RULES].sort()).toEqual(
      [
        'ban-drop-column',
        'ban-drop-table',
        'renaming-column',
        'renaming-table',
        'changing-column-type',
        'adding-not-nullable-field',
        'require-concurrent-index-creation',
        'adding-foreign-key-constraint',
        'constraint-missing-not-valid',
        'adding-required-field',
        'require-lock-timeout',
      ].sort(),
    );
  });

  it('every rule squawk runs refuses at least one fixture, so an upgrade cannot drop one', async () => {
    const seen = new Set<string>();
    for (const fixture of [
      'drop-column',
      'drop-table',
      'rename-column',
      'rename-table',
      'change-type',
      'add-not-null',
      'add-required-column',
      'index-on-existing-table',
      'foreign-key-without-not-valid',
      'no-lock-timeout',
    ]) {
      for (const rule of await rulesOf(fixture)) seen.add(rule);
    }
    for (const rule of SQUAWK_RULES) expect(seen, rule).toContain(rule);
  });

  describe('rule 1: expand, then contract', () => {
    it('a column dropped without a contract note', async () => {
      expect(await lint('drop-column')).toEqual([
        { file: '20261211000000000_drop-column.sql', rule: 'ban-drop-column', line: 4 },
      ]);
    });

    it('a contract step whose ignore comment has no contract note above it', async () => {
      expect(await lint('contract-without-note')).toEqual([
        { file: '20261211000000000_drop-column.sql', rule: 'contract-note', line: 4 },
      ]);
    });

    it('a table dropped', async () => {
      expect(await rulesOf('drop-table')).toEqual(['ban-drop-table']);
    });

    it('a column renamed', async () => {
      expect(await rulesOf('rename-column')).toEqual(['renaming-column']);
    });

    it('a table renamed', async () => {
      expect(await rulesOf('rename-table')).toEqual(['renaming-table']);
    });

    it("a column's type changed", async () => {
      expect(await rulesOf('change-type')).toEqual(['changing-column-type']);
    });

    it('NOT NULL added to an existing column', async () => {
      expect(await rulesOf('add-not-null')).toEqual(['adding-not-nullable-field']);
    });

    it('a contract step with its note passes', async () => {
      expect(await lint('contract-with-note')).toEqual([]);
    });
  });

  describe('rule 2: indexes on an existing table are built concurrently', () => {
    it('an index on an existing table built without CONCURRENTLY', async () => {
      expect(await rulesOf('index-on-existing-table')).toEqual([
        'require-concurrent-index-creation',
      ]);
    });

    it('a plain index on a table created in the same file passes', async () => {
      expect(await lint('index-on-new-table')).toEqual([]);
    });

    it('a concurrent index alone in a .ts migration passes', async () => {
      expect(await lint('concurrent-index')).toEqual([]);
    });

    it('a concurrent index without DROP INDEX CONCURRENTLY IF EXISTS first', async () => {
      expect(await lint('concurrent-index-without-drop')).toEqual([
        {
          file: '20261211000000000_players-created-at-idx.ts',
          rule: 'ts-migration-shape',
          line: 1,
        },
      ]);
    });

    it('a .ts migration that does more than one concurrent index', async () => {
      expect(await rulesOf('two-concurrent-indexes')).toEqual(['ts-migration-shape']);
    });
  });

  describe('rule 3: constraints NOT VALID, new columns nullable or with a constant default', () => {
    it('a foreign key added without NOT VALID', async () => {
      expect(await rulesOf('foreign-key-without-not-valid')).toEqual([
        'adding-foreign-key-constraint',
        'constraint-missing-not-valid',
      ]);
    });

    it('a new column that is NOT NULL with no default', async () => {
      expect(await rulesOf('add-required-column')).toEqual(['adding-required-field']);
    });

    it('a new column with a constant default passes', async () => {
      expect(await lint('column-with-constant-default')).toEqual([]);
    });
  });

  describe('rule 4: lock_timeout first', () => {
    it('no lock_timeout', async () => {
      expect(await rulesOf('no-lock-timeout')).toEqual([
        'lock-timeout-first',
        'require-lock-timeout',
      ]);
    });
  });

  describe('rule 5: every constraint and index is named', () => {
    it('an unnamed constraint', async () => {
      const file = '20261211000000000_unnamed.sql';
      expect(await lint('unnamed-constraint')).toEqual([
        { file, rule: 'explicit-name', line: 5 },
        { file, rule: 'explicit-name', line: 7 },
        { file, rule: 'explicit-name', line: 9 },
      ]);
    });
  });

  describe('rule 6: a merged file is never edited, and a new file sorts after main', () => {
    it('a file that sorts before one on main', async () => {
      expect(await lint('sorts-before-main', ['20261212000000000_on-main.sql'])).toEqual([
        { file: '20261211000000000_older.sql', rule: 'sorts-after-main', line: 1 },
      ]);
    });

    it('a file on main that was edited', async () => {
      const dir = join(fixtures, 'edited-on-main');
      const file = '20261211000000000_on-main.sql';
      const asMerged = readFileSync(join(dir, file), 'utf8').replace('answers', 'replies');
      expect(await lintMigrations(dir, [file], () => asMerged)).toEqual([
        { file, rule: 'edited-after-merge', line: 1 },
      ]);
      // The same file as main has it passes.
      expect(await lint('edited-on-main', [file])).toEqual([]);
    });

    it('a file on main that was removed', async () => {
      const gone = '20261210000000000_gone.sql';
      expect(await lint('edited-on-main', [gone])).toEqual([
        { file: gone, rule: 'edited-after-merge', line: 1 },
      ]);
    });

    it("a file name without node-pg-migrate's 17-digit UTC prefix", async () => {
      expect(await rulesOf('bad-file-name')).toEqual(['file-name']);
    });
  });

  describe("the library's own SQL", () => {
    it('a pg-boss file skips squawk and the naming rule', async () => {
      expect(await lint('vendor')).toEqual([]);
    });

    it('a pg-boss file is still held to the order on main', async () => {
      expect(await lint('vendor', ['20261212000000000_on-main.sql'])).toEqual([
        { file: '20261211000000000_pg-boss.sql', rule: 'sorts-after-main', line: 1 },
        // Main's file is not in the fixture, so it reads as removed.
        { file: '20261212000000000_on-main.sql', rule: 'edited-after-merge', line: 1 },
      ]);
    });
  });
});
