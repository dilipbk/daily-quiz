import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// The migration rules of ADR 0093 (D4, BE-02). squawk checks rules 1 to 4 on each file's
// `-- Up Migration` section; this file checks every squawk-ignore and its note, lock_timeout
// first, rule 5's names, rule 6's order and edits, the vendor exemption, and the shape of a `.ts`
// migration, which squawk cannot read.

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
  'disallowed-unique-constraint', // rule 2: add UNIQUE USING INDEX on an index built concurrently
  'adding-foreign-key-constraint', // rule 3
  'constraint-missing-not-valid',
  'adding-required-field',
  'adding-field-with-default', // rule 3: a new column's default is a constant
  'require-lock-timeout', // rule 4
];

/**
 * The slugs (file name without its prefix and extension) of the libraries' own migrations that
 * may skip squawk and the naming rule (ADR 0092, ADR 0093). Listing one is a reviewed change.
 */
export const VENDOR_MIGRATIONS: readonly string[] = ['pgboss-schema'];

export interface LintOptions {
  /** A file's text on `origin/main`; git by default. */
  readonly readMainFile?: (file: string) => string;
  /** VENDOR_MIGRATIONS by default. */
  readonly vendorMigrations?: readonly string[];
}

/** What squawk reports for a statement it cannot parse. Never dropped: D4 wants a written ignore. */
const SYNTAX_ERROR = 'syntax-error';

/** node-pg-migrate's UTC prefix, `YYYYMMDDHHMMSSmmm_<slug>` (ADR 0080). */
const FILE_NAME = /^\d{17}_[a-z0-9][a-z0-9-]*\.(sql|ts)$/;
/** A vendor marker in any comment form, wherever it sits; only one in the right place counts. */
const VENDOR_MARKER = /^\s*(--|\/\/)\s*(--\s*)?vendor:/m;
const VENDOR_LINE = /^--\s*vendor:\s*\S+\s+\S+\s*$/;
const IGNORE_FILE_LINE = /^--\s*squawk-ignore-file\s*$/;
const UP = /^-- Up Migration\s*$/m;
const DOWN = /^-- Down Migration\s*$/m;
/** Any squawk-ignore in a comment, any case, any spacing, `-file` included. */
const IGNORE = /squawk-ignore(-file)?([^\n]*)/gi;
const CONTRACT_NOTE = /^\s*-- contract: last reader gone in \S.*$/;
const REASON_NOTE = /^\s*-- reason: \S.*$/;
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

interface Span {
  readonly start: number;
  readonly end: number;
}

/**
 * The text with comments and the insides of string literals (E-strings' backslash escapes
 * included), dollar-quoted bodies and quoted identifiers blanked to spaces, and where each
 * comment was. Lengths and line breaks are kept, so an offset is a position in both.
 */
function scan(sql: string): { masked: string; comments: Span[] } {
  const out = sql.split('');
  const comments: Span[] = [];
  const blank = (from: number, to: number): void => {
    for (let i = from; i < to; i += 1) if (out[i] !== '\n') out[i] = ' ';
  };
  let i = 0;
  while (i < sql.length) {
    const rest = sql.slice(i);
    if (rest.startsWith('--')) {
      // Postgres ends a line comment at a newline or a bare carriage return.
      const end = /[\n\r]/.exec(rest)?.index;
      const stop = end === undefined ? sql.length : i + end;
      comments.push({ start: i, end: stop });
      blank(i, stop);
      i = stop;
    } else if (rest.startsWith('/*')) {
      // Block comments nest in Postgres: the comment ends where its depth returns to zero.
      let depth = 1;
      let j = i + 2;
      while (j < sql.length && depth > 0) {
        if (sql.startsWith('/*', j)) {
          depth += 1;
          j += 2;
        } else if (sql.startsWith('*/', j)) {
          depth -= 1;
          j += 2;
        } else {
          j += 1;
        }
      }
      comments.push({ start: i, end: j });
      blank(i, j);
      i = j;
    } else if (rest.startsWith("'") || rest.startsWith('"')) {
      const quote = rest.charAt(0);
      const escapes =
        quote === "'" && /[Ee]/.test(sql[i - 1] ?? '') && !/\w/.test(sql[i - 2] ?? '');
      let j = i + 1;
      while (j < sql.length && !(sql[j] === quote && sql[j + 1] !== quote)) {
        j += (escapes && sql[j] === '\\') || sql[j] === quote ? 2 : 1;
      }
      blank(i + 1, j);
      i = j + 1;
    } else {
      // Postgres's tag (its lexer's dolq_start and dolq_cont): empty, or a letter, an underscore
      // or any character at or above U+0080, then those or ASCII digits.
      // A `$` after an identifier character (ident_cont, which holds `$` itself) is part of that
      // identifier, as in `a$b$`, and opens nothing.
      const inIdentifier = /[A-Za-z0-9_$\u0080-\uFFFF]/.test(sql[i - 1] ?? '');
      const tag = inIdentifier
        ? undefined
        : /^\$(?:[A-Za-z_\u0080-\u{10FFFF}][A-Za-z0-9_\u0080-\u{10FFFF}]*)?\$/u.exec(rest)?.[0];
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
  return { masked: out.join(''), comments };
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

/**
 * Every squawk-ignore in the file's comments, in any form, whether squawk honours it or not, so
 * the lint and squawk never disagree in the unsafe direction (C1). `-file` is for listed vendor
 * files only; any other ignore names its rules and carries a note on the line above it: a
 * contract note for a rule-1 rule, a reason for any other. `commentsOf` is the lexer's by default;
 * a test passes a broken one to show the raw count below does not depend on it.
 */
export function lintIgnores(
  file: string,
  text: string,
  vendor: boolean,
  commentsOf: (sql: string) => readonly Span[] = (sql) => scan(sql).comments,
): MigrationFinding[] {
  const comments = commentsOf(text);
  const lines = text.split('\n');
  const findings: MigrationFinding[] = [];
  /** Offsets of the ignores read as comments and checked. */
  const checked = new Set<number>();
  for (const comment of comments) {
    const body = text.slice(comment.start, comment.end);
    for (const match of body.matchAll(IGNORE)) {
      checked.add(comment.start + match.index);
      const line = lineAt(text, comment.start + match.index);
      if (match[1] !== undefined) {
        if (!vendor) findings.push({ file, rule: 'ignore-file', line });
        continue;
      }
      const rules = (match[2] ?? '')
        .replace(/\*\/.*$/, '')
        .split(/[\s,]+/)
        .filter((rule) => rule !== '');
      if (rules.length === 0) {
        findings.push({ file, rule: 'ignore-without-rules', line });
        continue;
      }
      const needsContract = rules.some((rule) => CONTRACT_RULES.includes(rule));
      const needsReason = rules.some((rule) => !CONTRACT_RULES.includes(rule));
      // The notes sit on the lines directly above the ignore, in either order when both are due.
      const notes = lines.slice(
        Math.max(0, line - 1 - (needsContract && needsReason ? 2 : 1)),
        line - 1,
      );
      if (needsContract && !notes.some((note) => CONTRACT_NOTE.test(note))) {
        findings.push({ file, rule: 'contract-note', line });
      }
      if (needsReason && !notes.some((note) => REASON_NOTE.test(note))) {
        findings.push({ file, rule: 'ignore-reason', line });
      }
    }
  }
  // Independent of the lexer: every squawk-ignore in the raw text must be one checked above. One
  // the lexer read as part of a string, or missed for any other reason, is refused (C1).
  for (const match of text.matchAll(/squawk-ignore/gi)) {
    if (!checked.has(match.index)) {
      // A squawk-ignore the lint could not read as a comment: move it out of the string or fix
      // the quoting.
      findings.push({ file, rule: 'ignore-unplaced', line: lineAt(text, match.index) });
    }
  }
  return findings;
}

/** The comment lines before a file's first statement. */
function leadingComments(text: string): string[] {
  const leading: string[] = [];
  for (const line of text.split('\n')) {
    const trimmed = line.trim();
    if (trimmed === '') continue;
    if (!trimmed.startsWith('--')) break;
    leading.push(trimmed);
  }
  return leading;
}

/** The slug of `20261211000000000_pg-boss.sql` is `pg-boss`. */
function slugOf(file: string): string {
  return file.replace(/^\d{17}_/, '').replace(/\.(sql|ts)$/, '');
}

/**
 * A vendor file is a `.sql` file whose leading comments hold both its vendor line and
 * `-- squawk-ignore-file`, and whose slug is listed (I5).
 */
function isVendorFile(file: string, text: string, listed: readonly string[]): boolean {
  if (!file.endsWith('.sql') || !listed.includes(slugOf(file))) return false;
  const leading = leadingComments(text);
  return (
    leading.some((line) => VENDOR_LINE.test(line)) &&
    leading.some((line) => IGNORE_FILE_LINE.test(line))
  );
}

/** Keywords that make a constraint, and the name suffix each takes (ADR 0092 decision 5). */
const CONSTRAINT_KEYWORD = /\b(PRIMARY\s+KEY|UNIQUE|CHECK|REFERENCES|FOREIGN\s+KEY|EXCLUDE)\b/gi;
const NAMED = /\bCONSTRAINT\s+("[^"]*"|\w+)\s*$/i;
const AFTER_FOREIGN_KEY = /\bFOREIGN\s+KEY\s*\([^)]*\)\s*$/i;
const TABLE_OF =
  /^(?:CREATE\s+(?:UNLOGGED\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?|ALTER\s+TABLE\s+(?:IF\s+EXISTS\s+)?(?:ONLY\s+)?)("[^"]*"|[\w.]+)/i;
const INDEX_OF =
  /^CREATE\s+(UNIQUE\s+)?INDEX\s+(?:CONCURRENTLY\s+)?(?:IF\s+NOT\s+EXISTS\s+)?("[^"]*"|\w+)\s+ON\s+(?:ONLY\s+)?("[^"]*"|[\w.]+)/i;
const UNNAMED_INDEX =
  /^CREATE\s+(UNIQUE\s+)?INDEX\s+(CONCURRENTLY\s+)?(IF\s+NOT\s+EXISTS\s+)?ON\b/i;
const LIKE_INCLUDING = /\bLIKE\s+\S+\s+INCLUDING\b/i;

function suffixOf(keyword: string): string {
  const word = keyword.toUpperCase().replace(/\s+/g, ' ');
  if (word === 'PRIMARY KEY') return '_pkey';
  if (word === 'UNIQUE') return '_key';
  if (word === 'CHECK') return '_check';
  if (word === 'EXCLUDE') return '_excl';
  return '_fkey';
}

/** A name without quotes; a table's without its schema. */
function bare(name: string): string {
  return name.replace(/"/g, '').split('.').at(-1) ?? '';
}

/** `<table>_…<suffix>`, as ADR 0092 decision 5 names constraints and indexes. */
function followsConvention(name: string, table: string, suffixes: readonly string[]): boolean {
  const plain = bare(name);
  return plain.startsWith(`${bare(table)}_`) && suffixes.some((suffix) => plain.endsWith(suffix));
}

/**
 * Rule 5: offsets of every constraint or index that is unnamed or named against the convention,
 * and of every `LIKE … INCLUDING`, which copies indexes and constraints under generated names.
 */
function badNames(raw: string, masked: string): number[] {
  const offsets: number[] = [];
  for (const statement of statements(masked)) {
    const original = raw.slice(statement.start, statement.start + statement.text.length);
    if (UNNAMED_INDEX.test(statement.text)) {
      offsets.push(statement.start);
      continue;
    }
    const index = INDEX_OF.exec(original);
    if (index !== null) {
      const suffixes = index[1] === undefined ? ['_idx'] : ['_key', '_idx'];
      if (!followsConvention(index[2] ?? '', index[3] ?? '', suffixes))
        offsets.push(statement.start);
      continue;
    }
    const table = TABLE_OF.exec(original)?.[1];
    if (table === undefined) continue;
    const like = LIKE_INCLUDING.exec(statement.text);
    if (like !== null) offsets.push(statement.start + like.index);
    for (const match of statement.text.matchAll(CONSTRAINT_KEYWORD)) {
      const before = statement.text.slice(0, match.index);
      // A table constraint's REFERENCES belongs to its FOREIGN KEY, which carries the name.
      if (/^REFERENCES$/i.test(match[0]) && AFTER_FOREIGN_KEY.test(before)) continue;
      const name = NAMED.test(before) ? NAMED.exec(original.slice(0, match.index))?.[1] : undefined;
      if (name === undefined || !followsConvention(name, table, [suffixOf(match[0])])) {
        offsets.push(statement.start + match.index);
      }
    }
  }
  return offsets;
}

function lintSql(file: string, text: string, binary: string, vendor: boolean): MigrationFinding[] {
  const findings = lintIgnores(file, text, vendor);
  const up = UP.exec(text);
  if (up === null) return [...findings, { file, rule: 'up-section', line: 1 }];
  const upStart = up.index + up[0].length + 1;
  const downAt = DOWN.exec(text.slice(upStart))?.index;
  const upText = text.slice(upStart, downAt === undefined ? undefined : upStart + downAt);
  /** Lines before the Up section's first, to turn a line in it into a line in the file. */
  const offset = lineAt(text, upStart) - 1;

  if (!vendor) {
    for (const violation of squawk(binary, file, upText)) {
      if (violation.rule_name === SYNTAX_ERROR || SQUAWK_RULES.includes(violation.rule_name)) {
        findings.push({ file, rule: violation.rule_name, line: offset + violation.line + 1 });
      }
    }
  }

  const { masked } = scan(upText);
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

  if (!vendor) {
    for (const at of badNames(upText, masked)) {
      findings.push({ file, rule: 'explicit-name', line: offset + lineAt(masked, at) });
    }
  }
  return findings;
}

const LITERAL = String.raw`('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|` + '`[^`$]*`)';
/** The whole of a concurrent-index migration's `up`, comments removed. */
const TS_UP_SHAPE = new RegExp(
  String.raw`^\s*pgm\.noTransaction\(\);?\s*pgm\.sql\(\s*` +
    LITERAL +
    String.raw`\s*,?\s*\);?\s*pgm\.sql\(\s*` +
    LITERAL +
    String.raw`\s*,?\s*\);?\s*$`,
);
const DROP_FIRST = /^DROP INDEX CONCURRENTLY IF EXISTS (\w+)$/i;
const CREATE_SECOND = /^CREATE (UNIQUE )?INDEX CONCURRENTLY (\w+) ON (?:ONLY )?([\w.]+) .+$/is;

/** The body of `export function up(…) { … }`, braces matched outside string literals. */
function upBody(text: string): string | undefined {
  const up = /export\s+(async\s+)?function\s+up\s*\(/.exec(text);
  if (up === null) return undefined;
  const open = text.indexOf('{', up.index + up[0].length);
  if (open === -1) return undefined;
  let depth = 0;
  for (let i = open; i < text.length; i += 1) {
    const c = text[i];
    if (c === "'" || c === '"' || c === '`') {
      let j = i + 1;
      while (j < text.length && text[j] !== c) j += text[j] === '\\' ? 2 : 1;
      i = j;
    } else if (c === '{') {
      depth += 1;
    } else if (c === '}') {
      depth -= 1;
      if (depth === 0) return text.slice(open + 1, i);
    }
  }
  return undefined;
}

function unquote(literal: string): string {
  return literal.slice(1, -1).trim().replace(/;$/, '').replace(/\s+/g, ' ');
}

/**
 * Rule 2 for a `.ts` migration: `up` is exactly `pgm.noTransaction()`, then a drop and a build of
 * one concurrent index of one explicit, static, conventional name. Nothing else runs (M13).
 */
function lintTs(file: string, text: string): MigrationFinding[] {
  const body = (upBody(text) ?? '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const shape = TS_UP_SHAPE.exec(body);
  const dropped = DROP_FIRST.exec(unquote(shape?.[1] ?? ''))?.[1];
  const built = CREATE_SECOND.exec(unquote(shape?.[2] ?? ''));
  const suffixes = built?.[1] === undefined ? ['_idx'] : ['_key', '_idx'];
  const shaped =
    dropped !== undefined &&
    dropped === built?.[2] &&
    followsConvention(dropped, built[3] ?? '', suffixes);
  return shaped ? [] : [{ file, rule: 'ts-migration-shape', line: 1 }];
}

/**
 * Every finding in `dir`'s migrations, sorted by file and line; empty when all pass. `mainFiles`
 * are the file names on `origin/main`; the options let fixtures test rule 6 without git and
 * the vendor exemption without editing VENDOR_MIGRATIONS.
 */
export async function lintMigrations(
  dir: string,
  mainFiles: readonly string[],
  options: LintOptions = {},
): Promise<readonly MigrationFinding[]> {
  const readMainFile = options.readMainFile ?? mainMigration;
  const vendorMigrations = options.vendorMigrations ?? VENDOR_MIGRATIONS;
  const files = (await readdir(dir)).filter(isMigration).sort();
  const binary = squawkBinary();
  const latestOnMain = [...mainFiles].sort().at(-1);
  const findings: MigrationFinding[] = [];
  const vendorSlugs = new Set<string>();

  for (const file of files) {
    const text = await readFile(join(dir, file), 'utf8');
    if (!FILE_NAME.test(file)) findings.push({ file, rule: 'file-name', line: 1 });

    // Rule 6, for every file, a vendor's included.
    if (mainFiles.includes(file)) {
      if (readMainFile(file) !== text) findings.push({ file, rule: 'edited-after-merge', line: 1 });
    } else if (latestOnMain !== undefined && file < latestOnMain) {
      findings.push({ file, rule: 'sorts-after-main', line: 1 });
    }

    // A listed slug belongs to the first file that has it; a later one is not a vendor file.
    const claimed = isVendorFile(file, text, vendorMigrations);
    const reused = claimed && vendorSlugs.has(slugOf(file));
    const vendor = claimed && !reused;
    if (vendor) vendorSlugs.add(slugOf(file));
    const marker = VENDOR_MARKER.exec(text);
    if (reused) {
      findings.push({ file, rule: 'vendor-slug-reused', line: 1 });
    } else if (marker !== null && !vendor) {
      // List the file in VENDOR_MIGRATIONS, or remove the marker.
      findings.push({
        file,
        rule: 'vendor-marker',
        line: lineAt(text, marker.index + marker[0].length - 1),
      });
    }
    findings.push(
      ...(file.endsWith('.ts') ? lintTs(file, text) : lintSql(file, text, binary, vendor)),
    );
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
