import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  lintBase,
  lintIgnores,
  lintMigrations,
  migrationAt,
  migrationsAt,
  SQUAWK_RULES,
  type MigrationFinding,
} from './db/migration-lint.ts';

// The migration rules of ADR 0093 (D4, BE-02), each shown to refuse a fixture that breaks it
// (CS-30), and the real migrations held to them.

const fixtures = fileURLToPath(new URL('fixtures/migrations-lint/', import.meta.url));
const migrations = fileURLToPath(new URL('../migrations', import.meta.url));

/** Lints one fixture folder as a branch whose `main` has none of its files and no vendor file. */
async function lint(
  fixture: string,
  mainFiles: readonly string[] = [],
  vendorMigrations: readonly string[] = [],
): Promise<MigrationFinding[]> {
  const dir = join(fixtures, fixture);
  return [
    ...(await lintMigrations(dir, mainFiles, {
      readMainFile: (file) => readFileSync(join(dir, file), 'utf8'),
      vendorMigrations,
    })),
  ];
}

/** The environment of CI's run on a push to main. */
const pushToMain: NodeJS.ProcessEnv = {
  CI: 'true',
  GITHUB_EVENT_NAME: 'push',
  GITHUB_REF: 'refs/heads/main',
  GITHUB_EVENT_PATH: '/home/runner/work/_temp/_github_workflow/event.json',
};

async function rulesOf(
  fixture: string,
  vendorMigrations: readonly string[] = [],
): Promise<string[]> {
  return [
    ...new Set((await lint(fixture, [], vendorMigrations)).map((finding) => finding.rule)),
  ].sort();
}

describe('BE-02 done-when: migrations are expand-then-contract (the migration lint, ADR 0093)', () => {
  it('the real migrations pass', async () => {
    const base = lintBase(process.env);
    const main = migrationsAt(base.ref);
    if (main === undefined) {
      // A local clone may have no origin/main; CI always has it, and a push's base commit too.
      if (base.required) throw new Error(`${base.label} cannot be resolved in CI.`);
      console.log(
        `migration lint: ${base.label} not found, so the order and edit checks did not run`,
      );
    }
    expect(
      await lintMigrations(migrations, main ?? [], {
        readMainFile: (file) => migrationAt(base.ref, file),
      }),
    ).toEqual([]);
  });

  it('squawk runs exactly the fourteen rules D4 and the review name', () => {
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
        'adding-field-with-default',
        'disallowed-unique-constraint',
        'require-concurrent-index-deletion',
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
      'volatile-default',
      'unique-constraint',
      'drop-index',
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

    it('a contract note with nothing after it is no note', async () => {
      expect(await rulesOf('contract-empty-note')).toEqual(['contract-note']);
    });

    it('a contract step with its note passes', async () => {
      expect(await lint('contract-with-note')).toEqual([]);
    });

    // Statements squawk does not refuse, which break the previous release's code (finding 2).
    it.each([
      ['DROP SCHEMA', 'drop-schema'],
      ['TRUNCATE', 'truncate'],
      ['REVOKE', 'revoke'],
      ['ALTER COLUMN … DROP DEFAULT', 'drop-default'],
    ])('%s without a contract note directly above it', async (_, rule) => {
      expect(await lint(rule)).toEqual([{ file: `20261211000000000_${rule}.sql`, rule, line: 4 }]);
    });

    it('each of those statements with its contract note passes', async () => {
      expect(await lint('contract-statements-with-note')).toEqual([]);
    });
  });

  describe('statements no note lets through (finding 2, ADR 0092 decisions 3 and 4)', () => {
    it('a DO block, whose body no rule can read', async () => {
      expect(await lint('do-block')).toEqual([
        { file: '20261211000000000_do-block.sql', rule: 'do-block', line: 4 },
      ]);
    });

    it('ALTER DEFAULT PRIVILEGES', async () => {
      expect(await rulesOf('default-privileges')).toEqual(['default-privileges']);
    });

    it('OWNER TO', async () => {
      expect(await rulesOf('owner-to')).toEqual(['owner-to']);
    });

    it('GRANT of CREATE or ALL on a schema or a database', async () => {
      const file = '20261211000000000_grant-create.sql';
      expect(await lint('grant-create')).toEqual([
        { file, rule: 'grant-create', line: 4 },
        { file, rule: 'grant-create', line: 5 },
        { file, rule: 'grant-create', line: 6 },
      ]);
    });

    it('a contract or reason note above them changes nothing', async () => {
      const file = '20261211000000000_refused.sql';
      expect(await lint('refused-with-note')).toEqual([
        { file, rule: 'do-block', line: 5 },
        { file, rule: 'default-privileges', line: 7 },
        { file, rule: 'owner-to', line: 9 },
        { file, rule: 'grant-create', line: 11 },
      ]);
    });

    it('a column named owner renamed is a rename, not OWNER TO', async () => {
      expect(await rulesOf('rename-owner-column')).toEqual(['renaming-column']);
    });

    it('the words inside a string or a dollar-quoted body fire no rule', async () => {
      expect(await lint('keywords-in-strings')).toEqual([]);
    });
  });

  describe('every file node-pg-migrate would load is linted (finding 1)', () => {
    it.each([
      ['file-type-js', '20261212000000000_drop.js'],
      ['file-type-mts', '20261212000000000_drop.mts'],
    ])('%s: a migration that is neither .sql nor .ts', async (fixture, file) => {
      expect(await lint(fixture)).toEqual([{ file, rule: 'file-type', line: 1 }]);
    });
  });

  describe('every form of squawk-ignore is seen (C1)', () => {
    it('squawk-ignore-file anywhere in an ordinary file', async () => {
      expect(await lint('ignore-file-anywhere')).toEqual([
        { file: '20261211000000000_drop-column.sql', rule: 'ignore-file', line: 5 },
      ]);
    });

    it('squawk-ignore-file naming a rule', async () => {
      expect(await rulesOf('ignore-file-with-rule')).toEqual(['ignore-file']);
    });

    it('--squawk-ignore with no space', async () => {
      expect(await rulesOf('ignore-no-space')).toEqual(['contract-note']);
    });

    it('a squawk-ignore in a block comment', async () => {
      expect(await rulesOf('ignore-block-comment')).toEqual(['contract-note']);
    });

    it('a squawk-ignore after the statement on its line', async () => {
      expect(await rulesOf('ignore-trailing')).toEqual(['contract-note']);
    });

    it('a squawk-ignore in capitals, which squawk does not honour, still needs its note', async () => {
      expect(await rulesOf('ignore-upper-case')).toEqual(['ban-drop-column', 'contract-note']);
    });

    it('a squawk-ignore that names no rule', async () => {
      expect(await rulesOf('ignore-without-rules')).toEqual([
        'ban-drop-column',
        'ignore-without-rules',
      ]);
    });

    it('an ignore of a rule outside rule 1 without a reason', async () => {
      expect(await lint('ignore-without-reason')).toEqual([
        { file: '20261211000000000_index.sql', rule: 'ignore-reason', line: 4 },
      ]);
    });

    it('a squawk-ignore after a dollar-quoted body whose tag has a digit', async () => {
      // squawk 2.75.0 honours this ignore, so the drop passes squawk; the note is still missing.
      expect(await rulesOf('ignore-dollar-digit-tag')).toEqual(['contract-note']);
    });

    it('a squawk-ignore after a dollar-quoted body whose tag is not ASCII', async () => {
      expect(await rulesOf('ignore-dollar-unicode-tag')).toEqual(['contract-note']);
    });

    it('a squawk-ignore the lint cannot read as a comment is refused, whatever fooled its lexer', () => {
      // A scanner that sees no comments stands in for any lexer bug: the raw count still finds it.
      const text = '-- squawk-ignore ban-drop-column\nALTER TABLE players DROP COLUMN nickname;\n';
      expect(lintIgnores('x.sql', text, false, () => [])).toEqual([
        { file: 'x.sql', rule: 'ignore-unplaced', line: 1 },
      ]);
    });

    it('a squawk-ignore after a nested block comment is read as a comment and needs its note', async () => {
      expect(await lint('ignore-nested-comment')).toEqual([
        { file: '20261211000000000_drop-column.sql', rule: 'contract-note', line: 5 },
      ]);
    });

    it('the words squawk-ignore inside a string literal are refused too, the safe direction', async () => {
      expect(await rulesOf('ignore-in-string')).toEqual(['ignore-unplaced']);
    });

    it('an ignore naming a rule-1 rule and another needs both notes', async () => {
      expect(await rulesOf('ignore-two-rules-one-note')).toEqual(['ignore-reason']);
      expect(await lint('ignore-two-rules-both-notes')).toEqual([]);
    });

    it('the two notes may come in either order', async () => {
      expect(await lint('ignore-two-rules-contract-first')).toEqual([]);
    });

    it('a note two lines up is too far when only one note is due', async () => {
      expect(await lint('ignore-note-too-far')).toEqual([
        { file: '20261211000000000_drop-column.sql', rule: 'contract-note', line: 6 },
      ]);
    });

    it('an ignore of a rule outside rule 1 with its reason passes', async () => {
      expect(await lint('ignore-with-reason')).toEqual([]);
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

    it('a .ts migration that runs anything besides its concurrent index', async () => {
      expect(await rulesOf('ts-extra-statement')).toEqual(['ts-migration-shape']);
    });

    it('a well-shaped up in a comment above the real one, which drops a table', async () => {
      expect(await rulesOf('ts-commented-up')).toEqual(['ts-migration-shape']);
    });

    it('an import and a top-level call above a well-shaped up', async () => {
      expect(await rulesOf('ts-import-exec')).toEqual(['ts-migration-shape']);
    });

    it('an index dropped without CONCURRENTLY', async () => {
      expect(await rulesOf('drop-index')).toEqual(['require-concurrent-index-deletion']);
    });

    it('a unique constraint added to an existing table without an index built first', async () => {
      expect(await rulesOf('unique-constraint')).toEqual(['disallowed-unique-constraint']);
    });

    it('a unique constraint added USING INDEX passes', async () => {
      expect(await lint('unique-using-index')).toEqual([]);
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

    it('a new column with a volatile default', async () => {
      expect(await rulesOf('volatile-default')).toEqual(['adding-field-with-default']);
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

  describe('rule 5: names follow the convention', () => {
    it('a name that does not start with its table or end in its kind', async () => {
      const file = '20261211000000000_names.sql';
      expect(await lint('name-convention')).toEqual([
        { file, rule: 'explicit-name', line: 5 },
        { file, rule: 'explicit-name', line: 7 },
        { file, rule: 'explicit-name', line: 9 },
      ]);
    });

    it('a table copied with LIKE … INCLUDING, which names its indexes itself', async () => {
      expect(await rulesOf('like-including')).toEqual(['explicit-name']);
    });

    it("an E-string's escaped quote does not end the string", async () => {
      expect(await lint('e-string')).toEqual([]);
    });

    // The lint reads spans as Postgres does, or a misread span hides statements from this rule,
    // which squawk does not back up. Each fixture hides an unnamed primary key behind one shape.
    const hidden = [{ file: '20261211000000000_hidden.sql', rule: 'explicit-name', line: 5 }];

    it('a block comment nested in another ends where the outer one does', async () => {
      expect(await lint('lexer-nested-comment')).toEqual(hidden);
    });

    it('a line comment ends at a bare carriage return', async () => {
      expect(await lint('lexer-carriage-return')).toEqual([{ ...hidden[0], line: 6 }]);
    });

    it('a dollar-quote tag may start with any character at or above U+0080', async () => {
      expect(await lint('lexer-dollar-tag')).toEqual(hidden);
    });

    it('a $ inside an identifier does not open a dollar quote', async () => {
      expect(await lint('lexer-dollar-in-identifier')).toEqual(hidden);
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
      expect(await lintMigrations(dir, [file], { readMainFile: () => asMerged })).toEqual([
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

    it('finding 3: BE-04 merged first, then BE-03 with an older file and no rebase, turns main red', async () => {
      const be03 = '20261212000000000_be-03.sql';
      const be04 = '20261213000000000_be-04.sql';
      const before = 'b'.repeat(40);
      // The push of BE-03's merge to main: its base is main as it was before the push.
      const base = lintBase(pushToMain, () => JSON.stringify({ before }));
      const filesAt: Record<string, readonly string[]> = {
        [before]: [be04],
        // After the push, origin/main holds both files, so it sees no order to check.
        'origin/main': [be03, be04],
      };
      expect(await lint('push-to-main', filesAt['origin/main'])).toEqual([]);
      expect(await lint('push-to-main', filesAt[base.ref])).toEqual([
        { file: be03, rule: 'sorts-after-main', line: 1 },
      ]);
    });
  });

  describe("rule 6's base: what a run compares with (finding 3)", () => {
    const unreadable = (): string => {
      throw new Error('ENOENT');
    };

    it("a push to main compares with the push's before commit, and must resolve it", () => {
      const before = '0123456789abcdef0123456789abcdef01234567';
      expect(lintBase(pushToMain, () => JSON.stringify({ before }))).toEqual({
        ref: before,
        label: "the push's before commit",
        required: true,
      });
    });

    it('a pull request compares with origin/main, and must resolve it', () => {
      expect(
        lintBase(
          { CI: 'true', GITHUB_EVENT_NAME: 'pull_request', GITHUB_REF: 'refs/pull/41/merge' },
          unreadable,
        ),
      ).toEqual({ ref: 'origin/main', label: 'origin/main', required: true });
    });

    it('a push to another branch compares with origin/main', () => {
      expect(lintBase({ ...pushToMain, GITHUB_REF: 'refs/heads/feat/x' }, unreadable).ref).toBe(
        'origin/main',
      );
    });

    it('a local run compares with origin/main, and may go without it', () => {
      expect(lintBase({}, unreadable)).toEqual({
        ref: 'origin/main',
        label: 'origin/main',
        required: false,
      });
    });

    it.each([
      ['a before of all zeros, a new branch', () => JSON.stringify({ before: '0'.repeat(40) })],
      ['no before', () => JSON.stringify({})],
      ['a before that is not a commit id', () => JSON.stringify({ before: 'main' })],
      ['an event file that is not JSON', () => 'not json'],
      ['an event file that cannot be read', unreadable],
    ])('a push to main with %s fails loudly', (_, readEvent) => {
      expect(() => lintBase(pushToMain, readEvent)).toThrow(/before/);
    });

    it('a push to main with no event file fails loudly', () => {
      const env = { ...pushToMain, GITHUB_EVENT_PATH: undefined };
      expect(() => lintBase(env, unreadable)).toThrow(/GITHUB_EVENT_PATH/);
    });
  });

  describe("the library's own SQL", () => {
    it('a listed pg-boss file skips squawk and the naming rule', async () => {
      expect(await lint('vendor', [], ['pg-boss'])).toEqual([]);
    });

    it('a vendor marker on a file that is not listed', async () => {
      expect(await rulesOf('vendor')).toEqual(['explicit-name', 'ignore-file', 'vendor-marker']);
    });

    it('a vendor marker on an ordinary drop-column file', async () => {
      // squawk reads only the Up section, so the header's squawk-ignore-file hides nothing from it.
      expect(await rulesOf('vendor-marker-on-drop')).toEqual([
        'ban-drop-column',
        'ignore-file',
        'vendor-marker',
      ]);
    });

    it('a vendor marker on a .ts migration', async () => {
      expect(await rulesOf('vendor-marker-in-ts', ['players-created-at-idx'])).toEqual([
        'vendor-marker',
      ]);
    });

    it('a listed vendor slug belongs to one file only', async () => {
      expect(await lint('vendor-slug-twice', [], ['pg-boss'])).toEqual([
        { file: '20261212000000000_pg-boss.sql', rule: 'ignore-file', line: 1 },
        { file: '20261212000000000_pg-boss.sql', rule: 'vendor-slug-reused', line: 1 },
        { file: '20261212000000000_pg-boss.sql', rule: 'ban-drop-column', line: 6 },
      ]);
    });

    it('a listed vendor file still sets lock_timeout first', async () => {
      expect(await rulesOf('vendor-without-lock-timeout', ['pg-boss'])).toEqual([
        'lock-timeout-first',
      ]);
    });

    it('a pg-boss file is still held to the order on main', async () => {
      expect(await lint('vendor', ['20261212000000000_on-main.sql'], ['pg-boss'])).toEqual([
        { file: '20261211000000000_pg-boss.sql', rule: 'sorts-after-main', line: 1 },
        // Main's file is not in the fixture, so it reads as removed.
        { file: '20261212000000000_on-main.sql', rule: 'edited-after-merge', line: 1 },
      ]);
    });
  });
});
