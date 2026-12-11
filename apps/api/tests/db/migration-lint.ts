import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// The migration rules of ADR 0093 (D4, BE-02). squawk checks rules 1 to 4 on each file's
// `-- Up Migration` section; this file checks every squawk-ignore and its note, the statements
// squawk does not refuse (contract steps it misses, and what ADR 0092 forbids outright),
// lock_timeout first, rule 5's names, rule 6's order and edits, the vendor exemption, that every
// file node-pg-migrate would load is one of the two kinds linted, and the shape of a `.ts`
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
  'require-concurrent-index-deletion', // rule 2: a plain DROP INDEX locks the table out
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
  /** A file's text on the base (`origin/main`, or a push's before commit); git on origin/main by default. */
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

/** The `count` lines directly above 1-based `line`: where its notes must sit. */
function notesAbove(lines: readonly string[], line: number, count: number): readonly string[] {
  return lines.slice(Math.max(0, line - 1 - count), line - 1);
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
      const notes = notesAbove(lines, line, needsContract && needsReason ? 2 : 1);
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

/**
 * Contract steps squawk does not refuse: each breaks the previous release's code (ADR 0093 rule 1),
 * so each needs a contract note on the line directly above the statement, as an ignore of a
 * rule-1 rule does. Tested on a statement's text with comments, strings, quoted identifiers and
 * dollar-quoted bodies blanked, so a word inside any of them fires nothing.
 */
const CONTRACT_STATEMENTS: readonly { readonly rule: string; readonly pattern: RegExp }[] = [
  { rule: 'drop-schema', pattern: /^DROP\s+SCHEMA\b/i },
  { rule: 'truncate', pattern: /^TRUNCATE\b/i },
  { rule: 'revoke', pattern: /^REVOKE\b/i },
  {
    rule: 'drop-default',
    pattern: /^ALTER\s+TABLE\b[\s\S]*\bALTER\s+(?:COLUMN\s+)?(?:"[^"]*"|\w+)\s+DROP\s+DEFAULT\b/i,
  },
];

/** `OWNER TO` that is not the end of renaming something called `owner`. */
function changesOwner(statement: string): boolean {
  if (!/^ALTER\b/i.test(statement)) return false;
  for (const match of statement.matchAll(/\bOWNER\s+TO\b/gi)) {
    const before = statement.slice(0, match.index);
    if (!/\bRENAME\s+(?:COLUMN\s+|CONSTRAINT\s+)?$/i.test(before)) return true;
  }
  return false;
}

/** `GRANT` of `CREATE` or `ALL` on a schema or a database. */
function grantsCreate(statement: string): boolean {
  const grant = /^GRANT\b([\s\S]*?)\bON\s+(?:SCHEMA|DATABASE)\b/i.exec(statement);
  return grant !== null && /\b(?:CREATE|ALL)\b/i.test(grant[1] ?? '');
}

/**
 * Statements refused whatever note they carry: a `DO` block's body is opaque to every rule, and
 * ADR 0092 decisions 3 and 4 leave no default privileges, no owner but the migration role, and
 * no right to create in a schema or the database to anyone else.
 */
const REFUSED_STATEMENTS: readonly {
  readonly rule: string;
  readonly test: (s: string) => boolean;
}[] = [
  { rule: 'do-block', test: (statement) => /^DO\b/i.test(statement) },
  {
    rule: 'default-privileges',
    test: (statement) => /^ALTER\s+DEFAULT\s+PRIVILEGES\b/i.test(statement),
  },
  { rule: 'owner-to', test: changesOwner },
  { rule: 'grant-create', test: grantsCreate },
];

/** The findings of the two lists above on one Up section's statements. */
function badStatements(
  file: string,
  lines: readonly string[],
  masked: string,
  offset: number,
): MigrationFinding[] {
  const findings: MigrationFinding[] = [];
  for (const statement of statements(masked)) {
    const line = offset + lineAt(masked, statement.start);
    for (const { rule, pattern } of CONTRACT_STATEMENTS) {
      if (
        pattern.test(statement.text) &&
        !notesAbove(lines, line, 1).some((note) => CONTRACT_NOTE.test(note))
      ) {
        findings.push({ file, rule, line });
      }
    }
    for (const { rule, test } of REFUSED_STATEMENTS) {
      if (test(statement.text)) findings.push({ file, rule, line });
    }
  }
  return findings;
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
    findings.push(...badStatements(file, text.split('\n'), masked, offset));
  }
  return findings;
}

const LITERAL = String.raw`('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|` + '`[^`$]*`)';
const PGM = String.raw`\(\s*pgm(?:\s*:\s*MigrationBuilder)?\s*\)\s*(?::\s*(?:void|Promise<void>)\s*)?`;
const NO_TRANSACTION = String.raw`pgm\.noTransaction\(\);?\s*`;
const SQL_CALL = String.raw`pgm\.sql\(\s*` + LITERAL + String.raw`\s*,?\s*\);?\s*`;
/**
 * The whole of a concurrent-index migration, comments removed: the type import, `up` (no
 * transaction, then the drop and the build of one index) and, if it has one, `down` (no
 * transaction, then the drop). Nothing else: no other import, export or top-level statement.
 */
const TS_SHAPE = new RegExp(
  String.raw`^\s*(?:import\s+type\s*\{\s*MigrationBuilder\s*\}\s*from\s*(['"])node-pg-migrate\1\s*;?\s*)?` +
    String.raw`export\s+(?:async\s+)?function\s+up\s*` +
    PGM +
    String.raw`\{\s*` +
    NO_TRANSACTION +
    SQL_CALL +
    SQL_CALL +
    String.raw`\}\s*` +
    String.raw`(?:export\s+(?:async\s+)?function\s+down\s*` +
    PGM +
    String.raw`\{\s*` +
    NO_TRANSACTION +
    SQL_CALL +
    String.raw`\}\s*)?$`,
);
const DROP_INDEX = /^DROP INDEX CONCURRENTLY IF EXISTS (\w+)$/i;
const CREATE_INDEX = /^CREATE (UNIQUE )?INDEX CONCURRENTLY (\w+) ON (?:ONLY )?([\w.]+) .+$/is;
/**
 * A TypeScript comment, or a string literal kept whole so a comment marker inside it is not one.
 * The kept text must then match TS_SHAPE, in which a `/` stands only inside a string and a
 * template holds no `${`, so no regular expression or nested template can make this and
 * TypeScript disagree on what is a comment.
 */
const TS_COMMENT_OR_STRING =
  /('(?:[^'\\\n]|\\[\s\S])*'|"(?:[^"\\\n]|\\[\s\S])*"|`(?:[^`\\]|\\[\s\S])*`)|\/\/[^\n]*|\/\*[\s\S]*?\*\//g;

function unquote(literal: string): string {
  return literal.slice(1, -1).trim().replace(/;$/, '').replace(/\s+/g, ' ');
}

/**
 * Rule 2 for a `.ts` migration: the file is exactly the shape above, `up` drops and builds one
 * concurrent index of one explicit, static, conventional name, and `down` drops that index.
 * Nothing else runs (M13).
 */
function lintTs(file: string, text: string): MigrationFinding[] {
  const code = text.replace(
    TS_COMMENT_OR_STRING,
    (_, literal: string | undefined) =>
      // A comment becomes a space; a string literal stays as it is.
      literal ?? ' ',
  );
  const shape = TS_SHAPE.exec(code);
  const dropped = DROP_INDEX.exec(unquote(shape?.[2] ?? ''))?.[1];
  const built = CREATE_INDEX.exec(unquote(shape?.[3] ?? ''));
  const downDropped = shape?.[4] === undefined ? dropped : DROP_INDEX.exec(unquote(shape[4]))?.[1];
  const suffixes = built?.[1] === undefined ? ['_idx'] : ['_key', '_idx'];
  const shaped =
    dropped !== undefined &&
    dropped === built?.[2] &&
    downDropped === dropped &&
    followsConvention(dropped, built[3] ?? '', suffixes);
  return shaped ? [] : [{ file, rule: 'ts-migration-shape', line: 1 }];
}

/**
 * Every finding in `dir`'s migrations, sorted by file and line; empty when all pass. `mainFiles`
 * are the file names on the base (`lintBase`); the options let fixtures test rule 6 without git
 * and the vendor exemption without editing VENDOR_MIGRATIONS.
 */
export async function lintMigrations(
  dir: string,
  mainFiles: readonly string[],
  options: LintOptions = {},
): Promise<readonly MigrationFinding[]> {
  const readMainFile = options.readMainFile ?? ((file) => migrationAt('origin/main', file));
  const vendorMigrations = options.vendorMigrations ?? VENDOR_MIGRATIONS;
  const files = (await readdir(dir, { withFileTypes: true }))
    .filter((entry) => (entry.isFile() || entry.isSymbolicLink()) && isLoaded(entry.name))
    .map((entry) => entry.name)
    .sort();
  const binary = squawkBinary();
  const latestOnMain = [...mainFiles].sort().at(-1);
  const findings: MigrationFinding[] = [];
  const vendorSlugs = new Set<string>();

  for (const file of files) {
    const text = await readFile(join(dir, file), 'utf8');

    // Rule 6, for every file, a vendor's included.
    if (mainFiles.includes(file)) {
      if (readMainFile(file) !== text) findings.push({ file, rule: 'edited-after-merge', line: 1 });
    } else if (latestOnMain !== undefined && file < latestOnMain) {
      findings.push({ file, rule: 'sorts-after-main', line: 1 });
    }

    // node-pg-migrate runs a .js, .mjs, .cts, .mts and any other file it finds; no rule reads one.
    if (!LINTED.test(file)) {
      findings.push({ file, rule: 'file-type', line: 1 });
      continue;
    }
    if (!FILE_NAME.test(file)) findings.push({ file, rule: 'file-name', line: 1 });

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

/**
 * What node-pg-migrate 9.0.0 loads from the folder, without `useGlob` or an `ignorePattern` (as
 * migrate runs it): every file or link in it, not in its subfolders, whose name does not start
 * with a dot (`getMigrationFilePaths`). Its loaders take `.sql` as SQL and everything else as a
 * module (`getDefaultStrategies`, with the default loader as the fallback).
 */
function isLoaded(name: string): boolean {
  return !name.startsWith('.');
}

/** The two kinds of file the rules read. */
const LINTED = /\.(sql|ts)$/;

function git(...args: string[]): string {
  return execFileSync('git', args, { cwd: repoRoot, encoding: 'utf8', stdio: 'pipe' });
}

/** The commit rule 6 compares a run with. */
export interface LintBase {
  /** A ref or commit id git can read. */
  readonly ref: string;
  /** What to call it in a message: never more than the ref says. */
  readonly label: string;
  /** True when a base that cannot be resolved must fail the run (CI) rather than skip rule 6. */
  readonly required: boolean;
}

/** A commit id git can read: SHA-1 or SHA-256, not all zeros (GitHub's "no commit before"). */
const COMMIT_ID = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;

/**
 * The base of rule 6 (finding 3). On a push to `main`, every file is already on `origin/main`, so
 * the run compares with the push's `before` commit, read from the event file GitHub writes: a
 * merge that slipped an older migration in turns `main` red. Anywhere else, `origin/main`. A push
 * to `main` whose `before` cannot be read, or is all zeros, throws.
 */
export function lintBase(
  env: NodeJS.ProcessEnv,
  readEvent: (path: string) => string = (path) => readFileSync(path, 'utf8'),
): LintBase {
  if (env.GITHUB_EVENT_NAME !== 'push' || env.GITHUB_REF !== 'refs/heads/main') {
    return { ref: 'origin/main', label: 'origin/main', required: env.CI !== undefined };
  }
  const path = env.GITHUB_EVENT_PATH;
  if (path === undefined || path === '') {
    throw new Error(
      'A push to main sets no GITHUB_EVENT_PATH, so rule 6 has no base to compare with.',
    );
  }
  let before: unknown;
  try {
    before = (JSON.parse(readEvent(path)) as { before?: unknown } | null)?.before;
  } catch {
    before = undefined;
  }
  if (typeof before !== 'string' || !COMMIT_ID.test(before) || /^0+$/.test(before)) {
    throw new Error(
      "The push event's before commit cannot be read, or is all zeros, so rule 6 has no base to compare with.",
    );
  }
  return { ref: before, label: "the push's before commit", required: true };
}

/** The names node-pg-migrate would load from the folder at `ref`, or `undefined` when git cannot resolve it. */
export function migrationsAt(ref: string): readonly string[] | undefined {
  try {
    git('rev-parse', '--verify', '--quiet', `${ref}^{commit}`);
  } catch {
    return undefined;
  }
  // Without -r: the folder's own entries, as node-pg-migrate reads it. Blobs are files and links.
  return git('ls-tree', ref, `${MIGRATIONS_PATH}/`)
    .split('\n')
    .map((line) => /^\d+ blob [0-9a-f]+\t(.+)$/.exec(line)?.[1])
    .filter((path) => path !== undefined)
    .map((path) => path.slice(MIGRATIONS_PATH.length + 1))
    .filter(isLoaded);
}

/** A migration's text at `ref`. */
export function migrationAt(ref: string, file: string): string {
  return git('show', `${ref}:${MIGRATIONS_PATH}/${file}`);
}
