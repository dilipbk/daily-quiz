import { spawnSync } from 'node:child_process';
import { chmod, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { parseLocalDate } from '@repo/game-rules';
import { afterEach, describe, expect, it } from 'vitest';
import { validateBank } from '../../src/index.ts';
import type { IssueCode } from '../../src/index.ts';
import { loadContentFolder, runValidate } from '../../src/node/index.ts';

// Done-when 2 and 7 (CT-02): the command on the examples, on the broken fixtures, and on folders
// of other shapes, each with its output and its exit code. Review focus 3, 4 and 5.

const repoRoot = join(import.meta.dirname, '..', '..', '..', '..');
const contentRoot = join(repoRoot, 'content');
const brokenRoot = join(import.meta.dirname, '..', 'fixtures', 'broken');
const cliPath = join(repoRoot, 'packages', 'content-tools', 'src', 'node', 'cli.ts');
const today = '2026-12-01';

const imageExample = 'questions/nature-animals/example-plated-dinosaur.yaml';

interface Run {
  code: number;
  out: string[];
  err: string[];
}

async function run(argv: string[]): Promise<Run> {
  const out: string[] = [];
  const err: string[] = [];
  const code = await runValidate(argv, {
    out: (line) => out.push(line),
    err: (line) => err.push(line),
    now: () => Date.UTC(2026, 11, 1, 12),
  });
  return { code, out, err };
}

/** `<file>:<line>:<column> <severity> <code> …`: the file and the code of one issue line. */
const ISSUE_LINE = /^(\S+):(\d+):(\d+) (error|pending|warning) (\S+) /u;

const issuesIn = (out: readonly string[]): { file: string; code: string }[] =>
  out.flatMap((line) => {
    const match = ISSUE_LINE.exec(line);
    return match ? [{ file: match[1] ?? '', code: match[5] ?? '' }] : [];
  });

const temps: string[] = [];

afterEach(async () => {
  await Promise.all(temps.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

/** A folder under the system's temp dir holding `files` (path from the root → text). */
async function tempFolder(files: Record<string, string> = {}): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'content-validate-'));
  temps.push(root);
  for (const [path, text] of Object.entries(files)) {
    const full = join(root, ...path.split('/'));
    await mkdir(dirname(full), { recursive: true });
    await writeFile(full, text);
  }
  return root;
}

/** A question that is valid but has no fact-check record: a draft, and no error. */
const draftQuestion = `id: draft-question
locale: en
domain: geography
topic: physical
difficulty: easy
drafter: { person: someone }
prompt: The Pacific is the largest ocean on Earth.
question: { type: true_false, payload: {}, key: { value: true } }
explanation: The Pacific covers about a third of the surface of the planet.
sources:
  - { title: "Example Publisher: oceans", url: "https://www.example.org/oceans" }
`;

describe('content:validate on the examples', () => {
  it('examples: exit 0; every file ready but the image_choice example, which is draft with asset.licence_unrecorded as its only issue (addition B)', async () => {
    const { code, out, err } = await run([contentRoot, '--today', today]);
    expect(err).toEqual([]);
    expect(issuesIn(out)).toEqual([{ file: imageExample, code: 'asset.licence_unrecorded' }]);
    expect(out.at(-1)).toBe(
      '12 files: 11 ready, 1 draft, 0 invalid · 0 errors, 1 pending, 0 warnings',
    );
    expect(code).toBe(0);

    const folder = await loadContentFolder(contentRoot);
    expect(folder.strays).toEqual([]);
    const report = validateBank({ files: folder.files }, { today: parseLocalDate(today) });
    const kinds = report.files.map((file) => file.kind);
    expect(kinds.filter((kind) => kind === 'question')).toHaveLength(9);
    expect(kinds.filter((kind) => kind !== 'question').sort()).toEqual([
      'collection',
      'daily',
      'quiz',
    ]);
    expect(
      report.files
        .filter((file) => file.level !== 'ready')
        .map((file) => ({
          path: file.path,
          level: file.level,
          codes: file.issues.map((found) => found.code),
        })),
    ).toEqual([{ path: imageExample, level: 'draft', codes: ['asset.licence_unrecorded'] }]);
  });

  it('examples with --ready: exit 1 for that one file only', async () => {
    const { code, out, err } = await run([contentRoot, '--ready', '--today', today]);
    expect(err).toEqual([]);
    expect(issuesIn(out)).toEqual([{ file: imageExample, code: 'asset.licence_unrecorded' }]);
    expect(out.at(-1)).toBe(
      '12 files: 11 ready, 1 draft, 0 invalid · 0 errors, 1 pending, 0 warnings',
    );
    expect(code).toBe(1);
  });
});

describe('content:validate on the broken fixtures', () => {
  // Every code a file can show. Two are left out, and the test below holds the list to that:
  // typed.accepted_grades_incorrect, because the engine's schema refuses every file that would
  // reach it (typed-lints.test.ts builds that question by hand), and blocks.not_a_block_list,
  // because the schema and the shorthand hand validateBlocks nothing but a list.
  const expectedCodes = [
    'file.empty',
    'file.unknown_kind',
    'file.name_mismatch',
    'yaml.syntax',
    'yaml.duplicate_key',
    'yaml.multiple_documents',
    'yaml.alias',
    'yaml.tag',
    'schema.unknown_field',
    'schema.missing_field',
    'schema.invalid_value',
    'schema.not_text',
    'blocks.missing_field',
    'blocks.empty',
    'blocks.unknown_type',
    'blocks.unknown_field',
    'blocks.invalid_type',
    'blocks.invalid_value',
    'blocks.invalid_link',
    'blocks.too_long',
    'blocks.unsupported_character',
    'question.invalid',
    'locale.unsupported',
    'taxonomy.unknown_domain',
    'taxonomy.unknown_topic',
    'taxonomy.unknown_tag',
    'region.invalid_code',
    'source.missing',
    'source.not_https',
    'source.too_many',
    'factcheck.checker_is_drafter',
    'factcheck.notes_missing',
    'factcheck.missing',
    'factcheck.not_pass',
    'factcheck.source_unchecked',
    'factcheck.source_tier',
    'factcheck.part_unchecked',
    'time.check_by',
    'length.over_limit',
    'length.over_aim',
    'text.invisible_character',
    'text.looks_like_markup',
    'options.duplicate',
    'asset.licence_unrecorded',
    'typed.tolerance_forbidden',
    'typed.tolerance_too_short',
    'typed.too_many_near_misses',
    'typed.tolerance_note_missing',
    'typed.examples_missing',
    'typed.example_mismatch',
    'typed.accepted_rejected_by_article',
    'typed.accepted_outside_tolerance',
    'typed.near_neighbour',
    'typed.near_place',
    'typed.grouped_number_no_alias',
    'typed.initial_no_alias',
    'typed.aliases_alike',
    'typed.unit_full_stop',
    'id.duplicate',
    'id.contains_answer',
    'bank.same_answer',
    'set.missing_question',
    'set.repeated_question',
    'set.question_not_ready',
    'quiz.size',
    'quiz.types',
    'quiz.easiest_first',
    'quiz.shared_answer',
    'quiz.region_tagged',
    'collection.missing_quiz',
    'collection.repeated_quiz',
    'daily.pattern',
    'daily.domains',
    'daily.same_topic',
    'daily.region_tagged',
    'daily.time_sensitive',
    'daily.first_question',
    'daily.type_limits',
    'daily.shared_answer',
    'daily.reused_within_year',
    'daily.date_repeated',
  ] as const satisfies readonly IssueCode[];
  const unreachable = ['typed.accepted_grades_incorrect'];

  it("broken fixtures: exit 1, and the output lists each fixture's code", async () => {
    const { code, out, err } = await run([brokenRoot, '--today', today]);
    expect(err).toEqual([]);
    const printed = new Set(issuesIn(out).map((found) => found.code));
    expect(expectedCodes.filter((expected) => !printed.has(expected))).toEqual([]);
    expect(code).toBe(1);

    // The list keeps up with the codes: every literal code in issues.ts is expected or unreachable.
    const source = await readFile(
      join(import.meta.dirname, '..', '..', 'src', 'issues.ts'),
      'utf8',
    );
    const declared = [...source.matchAll(/\| '([a-z_]+\.[a-z_]+)'/gu)].map((match) => match[1]);
    expect(declared.length).toBeGreaterThan(60);
    const listed = new Set<string>([...expectedCodes, ...unreachable]);
    expect(declared.filter((declaredCode) => !listed.has(declaredCode ?? ''))).toEqual([]);
  });

  it('reports file, line, column and path for missing alt text (A11Y-10)', async () => {
    const { out } = await run([brokenRoot, '--today', today]);
    expect(out).toContain(
      'questions/geography/flag-without-alt.yaml:16:16 error blocks.missing_field [A11Y-10, ADR 0008] "alt" is required. (question.payload.options[1].image.alt)',
    );
  });
});

describe('content:validate on folders of other shapes', () => {
  it("empty folder: exit 0, '0 files'", async () => {
    const root = await tempFolder();
    const { code, out, err } = await run([root, '--today', today]);
    expect({ code, out, err }).toEqual({
      code: 0,
      out: ['0 files: 0 ready, 0 draft, 0 invalid · 0 errors, 0 pending, 0 warnings'],
      err: [],
    });
  });

  it('missing root: exit 2', async () => {
    const root = join(await tempFolder(), 'no-such-folder');
    const { code, out, err } = await run([root, '--today', today]);
    expect(code).toBe(2);
    expect(out).toEqual([]);
    expect(err.join('\n')).toContain('no-such-folder');

    const file = join(await tempFolder({ 'a.yaml': 'id: a\n' }), 'a.yaml');
    expect((await run([file, '--today', today])).code).toBe(2);
  });

  it('`.yml`, `Example.yaml`, a folder too deep, a link: file.* errors; `.DS_Store` and `README.md` skipped', async () => {
    const root = await tempFolder({
      '.DS_Store': '\u0000\u0001 not text',
      'README.md': '# Notes\n',
      '.drafts/hidden.yaml': 'id: hidden\n',
      'questions/geography/capital.yml': 'id: capital\n',
      'questions/geography/Example.yaml': 'id: example\n',
      'questions/geography/too/deep.yaml': 'id: deep\n',
      'questions/shallow.yaml': 'id: shallow\n',
      'notes/stray.yaml': 'id: stray\n',
    });
    await symlink(
      join(root, 'questions', 'geography', 'Example.yaml'),
      join(root, 'questions', 'geography', 'linked.yaml'),
    );
    const { code, out, err } = await run([root, '--today', today]);
    expect(err).toEqual([]);
    expect(code).toBe(1);

    const found = issuesIn(out);
    const codesOf = (file: string) =>
      found.filter((issue) => issue.file === file).map((issue) => issue.code);
    expect(codesOf('questions/geography/capital.yml')).toEqual(['file.unknown_kind']);
    expect(codesOf('questions/geography/Example.yaml')).toContain('file.name_mismatch');
    expect(codesOf('questions/geography/too/deep.yaml')).toEqual(['file.unknown_kind']);
    expect(codesOf('questions/shallow.yaml')).toEqual(['file.unknown_kind']);
    expect(codesOf('notes/stray.yaml')).toEqual(['file.unknown_kind']);
    expect(codesOf('questions/geography/linked.yaml')).toEqual(['file.unknown_kind']);
    // Files in code-unit order, the strays among them: "Example.yaml" before "capital.yml".
    const printedFiles = found.map((issue) => issue.file);
    expect(printedFiles).toEqual([...printedFiles].sort());
    for (const skipped of ['.DS_Store', 'README.md', '.drafts/']) {
      expect(out.filter((line) => line.startsWith(skipped))).toEqual([]);
    }

    expect(out).toContain(
      'questions/geography/capital.yml:1:1 error file.unknown_kind Only ".yaml" files are read: rename this one "capital.yaml". (file)',
    );
    expect(out.find((line) => line.startsWith('notes/stray.yaml'))).toContain(
      'questions/<domain>/<id>.yaml, quizzes/<id>.yaml, collections/<slug>.yaml or dailies/<date>.yaml',
    );
    expect(out).toContain(
      'questions/geography/linked.yaml:1:1 error file.unknown_kind This is a symbolic link; content:validate does not follow links. Point the command at the real folder. (file)',
    );
    expect(out.at(-1)).toMatch(/^6 files: 0 ready, 0 draft, 6 invalid · \d+ errors, /u);
  });

  it('a linked folder under the root is a stray, never followed, so --ready cannot pass on it', async () => {
    const elsewhere = await tempFolder({
      'geography/draft-question.yaml': draftQuestion,
    });
    const root = await tempFolder();
    await symlink(elsewhere, join(root, 'questions'));
    const { code, out, err } = await run([root, '--ready', '--today', today]);
    expect(err).toEqual([]);
    expect(issuesIn(out)).toEqual([{ file: 'questions', code: 'file.unknown_kind' }]);
    expect(out.at(-1)).toBe(
      '1 files: 0 ready, 0 draft, 1 invalid · 1 errors, 0 pending, 0 warnings',
    );
    expect(code).toBe(1);
  });

  it('a root that is itself a link is read as the folder it points to', async () => {
    const real = await tempFolder({ 'questions/geography/draft-question.yaml': draftQuestion });
    const link = join(await tempFolder(), 'content');
    await symlink(real, link);
    const viaLink = await run([link, '--today', today]);
    expect(viaLink).toEqual(await run([real, '--today', today]));
    expect(viaLink.code).toBe(0);
    expect(issuesIn(viaLink.out)).toEqual([
      { file: 'questions/geography/draft-question.yaml', code: 'factcheck.missing' },
    ]);
  });

  it('loadContentFolder lists files and strays in code-unit order of their paths, across folders', async () => {
    // A walk that goes folder by folder puts "arts/" before "arts-literature/", and code units
    // put "-" (U+002D) before "/" (U+002F).
    const root = await tempFolder({
      'questions/arts/b.yaml': 'id: b\n',
      'questions/arts-literature/a.yaml': 'id: a\n',
      'questions/x.yaml': 'id: x\n',
      'questions-old.yaml': 'id: old\n',
    });
    const { files, strays } = await loadContentFolder(root);
    expect(files.map((file) => file.path)).toEqual([
      'questions/arts-literature/a.yaml',
      'questions/arts/b.yaml',
    ]);
    expect(strays.map((stray) => stray.path)).toEqual(['questions-old.yaml', 'questions/x.yaml']);
  });

  it('`--ready` turns pending into exit 1', async () => {
    const root = await tempFolder({ 'questions/geography/draft-question.yaml': draftQuestion });
    const plain = await run([root, '--today', today]);
    expect(issuesIn(plain.out)).toEqual([
      { file: 'questions/geography/draft-question.yaml', code: 'factcheck.missing' },
    ]);
    expect(plain.out.at(-1)).toBe(
      '1 files: 0 ready, 1 draft, 0 invalid · 0 errors, 1 pending, 0 warnings',
    );
    expect(plain.code).toBe(0);

    const ready = await run([root, '--ready', '--today', today]);
    expect(ready.out).toEqual(plain.out);
    expect(ready.code).toBe(1);
  });

  it('an invalid --today: exit 2', async () => {
    const root = await tempFolder();
    for (const argv of [
      [root, '--today', '2026-02-30'],
      [root, '--today', '1 December 2026'],
      [root, '--today'],
    ]) {
      const { code, out, err } = await run(argv);
      expect({ code, out }).toEqual({ code: 2, out: [] });
      expect(err.length).toBeGreaterThan(0);
    }
  });

  it('usage errors: exit 2', async () => {
    const root = await tempFolder();
    expect((await run([root, '--strict'])).code).toBe(2);
    expect((await run([root, root])).code).toBe(2);
  });

  it('without --today, today is the UTC date of the clock', async () => {
    // checkBy 2026-12-02 has not come on 1 December, UTC, at noon.
    const root = await tempFolder({
      'questions/geography/draft-question.yaml': `${draftQuestion}checkBy: 2026-12-02\n`,
    });
    const { out } = await run([root]);
    expect(issuesIn(out).map((found) => found.code)).toEqual(['factcheck.missing']);
  });

  // Root reads a file whatever its mode, so the case can't be made there.
  it.skipIf(process.getuid?.() === 0)(
    'a file that cannot be read: exit 2, naming the file',
    async () => {
      const root = await tempFolder({ 'questions/geography/draft-question.yaml': draftQuestion });
      await chmod(join(root, 'questions', 'geography', 'draft-question.yaml'), 0o000);
      const { code, err } = await run([root, '--today', today]);
      expect(code).toBe(2);
      expect(err.join('\n')).toContain('Internal error: ');
      expect(err.join('\n')).toContain('questions/geography/draft-question.yaml');
    },
  );
});

describe('content:validate as a process', () => {
  it('output is identical across two runs and with LANG=tr_TR.UTF-8 TZ=Pacific/Kiritimati', () => {
    const runCli = (env: Record<string, string>) =>
      spawnSync(process.execPath, [cliPath, 'content', '--today', today], {
        cwd: repoRoot,
        env: { ...process.env, ...env },
        encoding: 'utf8',
      });
    const plain = runCli({ LANG: 'C', TZ: 'UTC' });
    const again = runCli({ LANG: 'C', TZ: 'UTC' });
    const turkish = runCli({
      LANG: 'tr_TR.UTF-8',
      LC_ALL: 'tr_TR.UTF-8',
      TZ: 'Pacific/Kiritimati',
    });

    expect([plain.stderr, again.stderr, turkish.stderr]).toEqual(['', '', '']);
    expect(plain.status).toBe(0);
    expect(plain.stdout).toContain('12 files: 11 ready, 1 draft, 0 invalid');
    expect(again.stdout).toBe(plain.stdout);
    expect(turkish.stdout).toBe(plain.stdout);
    expect([again.status, turkish.status]).toEqual([0, 0]);
  }, 60_000);
});
