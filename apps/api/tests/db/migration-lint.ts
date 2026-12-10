import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// The migration rules of ADR 0093 (D4, BE-02). squawk checks rules 1 to 4 on each file's
// `-- Up Migration` section; this file checks the contract note, rule 5's names, rule 6's order
// and edits, and the shape of a `.ts` migration, which squawk cannot read.

export interface MigrationFinding {
  readonly file: string;
  readonly rule: string;
  /** 1-based, in the file. */
  readonly line: number;
}

/** Rule 1: the contract steps. Ignoring one needs a contract note. */
const CONTRACT_RULES: readonly string[] = [
  'ban-drop-column',
  'ban-drop-table',
  'renaming-column',
  'renaming-table',
  'changing-column-type',
  'adding-not-nullable-field',
];

/**
 * The squawk rules D4 names, and only these: a squawk upgrade that adds a rule changes nothing
 * here, and one that drops or renames a rule fails the test that each must refuse a fixture.
 */
export const SQUAWK_RULES: readonly string[] = [
  ...CONTRACT_RULES,
  'require-concurrent-index-creation', // rule 2
  'adding-foreign-key-constraint', // rule 3
  'constraint-missing-not-valid',
  'adding-required-field',
  'require-lock-timeout', // rule 4
];

/** What squawk reports for a statement it cannot parse. Never dropped: D4 wants a written ignore. */
const SYNTAX_ERROR = 'syntax-error';

/** node-pg-migrate's UTC prefix, `YYYYMMDDHHMMSSmmm_<slug>` (ADR 0080). */
const FILE_NAME = /^\d{17}_[a-z0-9][a-z0-9-]*\.(sql|ts)$/;
/** The library's own SQL (ADR 0092): squawk and the naming rule skip it; rule 6 does not. */
const VENDOR_MARKER = /^-- vendor: pg-boss \d+\.\d+\.\d+$/m;
const UP = /^-- Up Migration\s*$/m;
const DOWN = /^-- Down Migration\s*$/m;
const IGNORE = /^\s*-- squawk-ignore\s+(.+)$/;
const CONTRACT_NOTE = /^\s*-- contract: last reader gone in \S.*$/;
const LOCK_TIMEOUT_FIRST = /^SET\s+(LOCAL\s+)?lock_timeout\s*(=|TO)\s*'5s'$/i;

const repoRoot = fileURLToPath(new URL('../../../../', import.meta.url));
const MIGRATIONS_PATH = 'apps/api/migrations';

interface SquawkViolation {
  readonly line: number;
  readonly rule_name: string;
}

/** squawk's launcher, run with this process's Node: the system's may be older than the pinned one. */
function squawkBinary(): string {
  const require = createRequire(import.meta.url);
  const manifest = require.resolve('squawk-cli/package.json');
  const { bin } = JSON.parse(readFileSync(manifest, 'utf8')) as { bin: { squawk: string } };
  return join(dirname(manifest), bin.squawk);
}

/** Runs squawk on one Up section; its lines are 0-based within `sql`. */
function squawk(binary: string, file: string, sql: string): SquawkViolation[] {
  const result = spawnSync(
    process.execPath,
    [
      binary,
      '--reporter',
      'json',
      '--assume-in-transaction',
      '--pg-version',
      '18',
      '--stdin-filepath',
      file,
    ],
    { input: sql, encoding: 'utf8' },
  );
  // 0: nothing found; 1: something found. Anything else is squawk failing, not the migration.
  if (result.status !== 0 && result.status !== 1) {
    throw new Error(`squawk exited with ${String(result.status)} on ${file}; run it by hand.`);
  }
  return JSON.parse(result.stdout) as SquawkViolation[];
}

/**
 * The text with comments and the insides of string literals, dollar-quoted bodies and quoted
 * identifiers blanked to spaces. Lengths and line breaks are kept, so an offset is a position.
 */
function mask(sql: string): string {
  const out = sql.split('');
  const blank = (from: number, to: number): void => {
    for (let i = from; i < to; i += 1) if (out[i] !== '\n') out[i] = ' ';
  };
  let i = 0;
  while (i < sql.length) {
    const rest = sql.slice(i);
    if (rest.startsWith('--')) {
      const end = sql.indexOf('\n', i);
      const stop = end === -1 ? sql.length : end;
      blank(i, stop);
      i = stop;
    } else if (rest.startsWith('/*')) {
      const end = sql.indexOf('*/', i + 2);
      const stop = end === -1 ? sql.length : end + 2;
      blank(i, stop);
      i = stop;
    } else if (rest.startsWith("'") || rest.startsWith('"')) {
      const quote = rest.charAt(0);
      let j = i + 1;
      while (j < sql.length && !(sql[j] === quote && sql[j + 1] !== quote)) {
        j += sql[j] === quote ? 2 : 1;
      }
      blank(i + 1, j);
      i = j + 1;
    } else {
      const tag = /^\$[A-Za-z_]*\$/.exec(rest)?.[0];
      if (tag === undefined) {
        i += 1;
      } else {
        const end = sql.indexOf(tag, i + tag.length);
        const stop = end === -1 ? sql.length : end + tag.length;
        blank(i, stop);
        i = stop;
      }
    }
  }
  return out.join('');
}

function lineAt(text: string, offset: number): number {
  let line = 1;
  for (let i = 0; i < offset; i += 1) if (text[i] === '\n') line += 1;
  return line;
}

interface Statement {
  readonly text: string;
  /** Offset of the statement's first non-blank character. */
  readonly start: number;
}

function statements(masked: string): Statement[] {
  const found: Statement[] = [];
  let from = 0;
  for (const part of masked.split(';')) {
    const lead = part.length - part.trimStart().length;
    if (part.trim() !== '') found.push({ text: part.trim(), start: from + lead });
    from += part.length + 1;
  }
  return found;
}

/** Keywords that make a constraint, and the name that must stand right before each. */
const CONSTRAINT_KEYWORD = /\b(PRIMARY\s+KEY|UNIQUE|CHECK|REFERENCES|FOREIGN\s+KEY|EXCLUDE)\b/gi;
const NAMED = /\bCONSTRAINT\s+("\s*"|"[^"]*"|\w+)\s*$/i;
const AFTER_FOREIGN_KEY = /\bFOREIGN\s+KEY\s*\([^)]*\)\s*$/i;
const UNNAMED_INDEX =
  /^CREATE\s+(UNIQUE\s+)?INDEX\s+(CONCURRENTLY\s+)?(IF\s+NOT\s+EXISTS\s+)?ON\b/i;

/** Rule 5: offsets, within `masked`, of every constraint or index that is not given a name. */
function unnamed(masked: string): number[] {
  const offsets: number[] = [];
  for (const statement of statements(masked)) {
    if (UNNAMED_INDEX.test(statement.text)) offsets.push(statement.start);
    if (!/^(CREATE|ALTER)\s+TABLE\b/i.test(statement.text)) continue;
    for (const match of statement.text.matchAll(CONSTRAINT_KEYWORD)) {
      const before = statement.text.slice(0, match.index);
      // A table constraint's REFERENCES belongs to its FOREIGN KEY, which carries the name.
      if (/^REFERENCES$/i.test(match[0]) && AFTER_FOREIGN_KEY.test(before)) continue;
      if (!NAMED.test(before)) offsets.push(statement.start + match.index);
    }
  }
  return offsets;
}

function lintSql(file: string, text: string, binary: string): MigrationFinding[] {
  const up = UP.exec(text);
  if (up === null) return [{ file, rule: 'up-section', line: 1 }];
  const upStart = up.index + up[0].length + 1;
  const downAt = DOWN.exec(text.slice(upStart))?.index;
  const upText = text.slice(upStart, downAt === undefined ? undefined : upStart + downAt);
  /** Lines before the Up section's first, to turn a line in it into a line in the file. */
  const offset = lineAt(text, upStart) - 1;
  const findings: MigrationFinding[] = [];

  for (const violation of squawk(binary, file, upText)) {
    if (violation.rule_name === SYNTAX_ERROR || SQUAWK_RULES.includes(violation.rule_name)) {
      findings.push({ file, rule: violation.rule_name, line: offset + violation.line + 1 });
    }
  }

  // Rule 1: a contract step names the release in which its last reader went away, on the line
  // above its ignore (squawk honours an ignore only on the line right above the statement).
  const lines = upText.split('\n');
  lines.forEach((line, index) => {
    const rules = IGNORE.exec(line)?.[1]?.split(/[\s,]+/) ?? [];
    const contract = rules.some((rule) => CONTRACT_RULES.includes(rule));
    if (contract && !CONTRACT_NOTE.test(lines[index - 1] ?? '')) {
      findings.push({ file, rule: 'contract-note', line: offset + index + 1 });
    }
  });

  const masked = mask(upText);
  // Rule 4: squawk wants a lock_timeout before a slow lock; ADR 0093 wants 5 s, and first.
  const first = statements(masked)[0];
  const firstText =
    first === undefined ? '' : upText.slice(first.start, first.start + first.text.length);
  if (!LOCK_TIMEOUT_FIRST.test(firstText)) {
    findings.push({
      file,
      rule: 'lock-timeout-first',
      line: offset + lineAt(masked, first?.start ?? 0),
    });
  }

  for (const at of unnamed(masked)) {
    findings.push({ file, rule: 'explicit-name', line: offset + lineAt(masked, at) });
  }
  return findings;
}

const DROP_FIRST = /^DROP INDEX CONCURRENTLY IF EXISTS (\w+)$/i;
const CREATE_SECOND = /^CREATE (UNIQUE )?INDEX CONCURRENTLY (\w+) ON .+$/is;

/**
 * Rule 2 for a `.ts` migration: `up` calls `pgm.noTransaction()`, then drops and builds one
 * concurrent index of one explicit, static name, and does nothing else.
 */
function lintTs(file: string, text: string): MigrationFinding[] {
  const up = /export\s+(async\s+)?function\s+up\b/.exec(text);
  const down = /export\s+(async\s+)?function\s+down\b/.exec(text);
  const body = up === null ? '' : text.slice(up.index, down?.index);
  const calls = [...body.matchAll(/\bpgm\.(\w+)\(/g)].map((match) => match[1]);
  const sql = [...body.matchAll(/\bpgm\.sql\(\s*('[^']*'|"[^"]*"|`[^`$]*`)\s*,?\s*\)/g)].map(
    (match) => (match[1] ?? '').slice(1, -1).trim().replace(/;$/, '').replace(/\s+/g, ' '),
  );
  const dropped = DROP_FIRST.exec(sql[0] ?? '')?.[1];
  const built = CREATE_SECOND.exec(sql[1] ?? '')?.[2];
  const shaped =
    calls.join(',') === 'noTransaction,sql,sql' &&
    sql.length === 2 &&
    dropped !== undefined &&
    dropped === built;
  return shaped ? [] : [{ file, rule: 'ts-migration-shape', line: 1 }];
}

/**
 * Every finding in `dir`'s migrations, sorted by file and line; empty when all pass. `mainFiles`
 * are the file names on `origin/main` and `readMainFile` gives one's text there, so fixtures can
 * test rule 6 without git.
 */
export async function lintMigrations(
  dir: string,
  mainFiles: readonly string[],
  readMainFile: (file: string) => string = mainMigration,
): Promise<readonly MigrationFinding[]> {
  const files = (await readdir(dir)).filter(isMigration).sort();
  const binary = squawkBinary();
  const latestOnMain = [...mainFiles].sort().at(-1);
  const findings: MigrationFinding[] = [];

  for (const file of files) {
    const text = await readFile(join(dir, file), 'utf8');
    if (!FILE_NAME.test(file)) findings.push({ file, rule: 'file-name', line: 1 });

    // Rule 6.
    if (mainFiles.includes(file)) {
      if (readMainFile(file) !== text) findings.push({ file, rule: 'edited-after-merge', line: 1 });
    } else if (latestOnMain !== undefined && file < latestOnMain) {
      findings.push({ file, rule: 'sorts-after-main', line: 1 });
    }

    if (VENDOR_MARKER.test(text)) continue;
    findings.push(...(file.endsWith('.ts') ? lintTs(file, text) : lintSql(file, text, binary)));
  }
  for (const file of mainFiles) {
    if (!files.includes(file)) findings.push({ file, rule: 'edited-after-merge', line: 1 });
  }

  const order = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
  return findings.sort((a, b) => order(a.file, b.file) || a.line - b.line || order(a.rule, b.rule));
}

/** What node-pg-migrate reads; a `.gitkeep` and the like are not migrations. */
function isMigration(name: string): boolean {
  return /\.(sql|ts)$/.test(name);
}

function git(...args: string[]): string {
  return execFileSync('git', args, { cwd: repoRoot, encoding: 'utf8', stdio: 'pipe' });
}

/** The migration file names on `origin/main`, or `undefined` when the ref cannot be resolved. */
export function mainMigrations(): readonly string[] | undefined {
  try {
    git('rev-parse', '--verify', '--quiet', 'origin/main');
  } catch {
    return undefined;
  }
  return git('ls-tree', '-r', '--name-only', 'origin/main', MIGRATIONS_PATH)
    .split('\n')
    .map((path) => path.slice(MIGRATIONS_PATH.length + 1))
    .filter(isMigration);
}

/** A migration's text as `origin/main` has it. */
function mainMigration(file: string): string {
  return git('show', `origin/main:${MIGRATIONS_PATH}/${file}`);
}
