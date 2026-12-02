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

const imageExample = 'questions/nature-animals/example-which-is-stegosaurus.yaml';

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
      '17 files: 16 ready, 1 draft, 0 invalid · 0 errors, 1 pending, 0 warnings',
    );
    expect(code).toBe(0);

    const folder = await loadContentFolder(contentRoot);
    expect(folder.strays).toEqual([]);
    const report = validateBank({ files: folder.files }, { today: parseLocalDate(today) });
    const kinds = report.files.map((file) => file.kind);
    expect(kinds.filter((kind) => kind === 'question')).toHaveLength(14);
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
      '17 files: 16 ready, 1 draft, 0 invalid · 0 errors, 1 pending, 0 warnings',
    );
    expect(code).toBe(1);
  });
});

describe('content:validate on the broken fixtures', () => {
  // Every code a file can show. Two are left out, and the test below holds the list to that:
  // typed.accepted_grades_incorrect, because the engine's schema refuses every file that would
  // reach it (typed-lints.test.ts builds that question by hand), and file.unreadable.
  const expectedCodes = [
    'file.empty',
    'file.unknown_kind',
    'file.name_mismatch',
    'file.not_utf8',
    'file.too_large',
    'yaml.syntax',
    'yaml.duplicate_key',
    'yaml.multiple_documents',
    'yaml.alias',
    'yaml.tag',
    'yaml.collection_key',
    'yaml.comment_cuts_text',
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
    'blocks.not_a_block_list',
    'question.invalid',
    'locale.unsupported',
    'taxonomy.unknown_domain',
    'taxonomy.unknown_topic',
    'taxonomy.unknown_tag',
    'region.invalid_code',
    'source.missing',
    'source.not_https',
    'source.too_many',
    'source.tracking_parameter',
    'factcheck.checker_is_drafter',
    'factcheck.notes_missing',
    'factcheck.missing',
    'factcheck.not_pass',
    'factcheck.source_unchecked',
    'factcheck.source_tier',
    'factcheck.part_unchecked',
    'factcheck.date_in_future',
    'time.check_by',
    'length.over_limit',
    'length.over_aim',
    'code.over_limit',
    'text.invisible_character',
    'text.replacement_character',
    'text.bidi_control',
    'text.dated_wording',
    'text.looks_like_markup',
    'options.duplicate',
    'options.near_duplicate',
    'options.refers_to_others',
    'options.count',
    'ordering.not_four',
    'asset.licence_unrecorded',
    'typed.tolerance_forbidden',
    'typed.tolerance_too_short',
    'typed.too_many_near_misses',
    'typed.tolerance_note_missing',
    'typed.examples_missing',
    'typed.example_mismatch',
    'typed.rejected_not_exercised',
    'typed.accepted_rejected_by_article',
    'typed.accepted_outside_tolerance',
    'typed.near_neighbour',
    'typed.near_place',
    'typed.grouped_number_no_alias',
    'typed.initial_no_alias',
    'typed.and_form_missing',
    'typed.joined_form_missing',
    'typed.other_script',
    'typed.tolerance_unstated',
    'typed.number_too_long',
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
    'quiz.off_domain',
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
  // file.unreadable needs a file the OS refuses, which a fixture can't be: the test below makes one.
  const unreachable = ['typed.accepted_grades_incorrect', 'file.unreadable'];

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
  it('a folder with no content files (item 13): prints that and exits 1, with or without --ready', async () => {
    const root = await tempFolder();
    for (const argv of [
      [root, '--today', today],
      [root, '--ready', '--today', today],
    ]) {
      const { code, out, err } = await run(argv);
      expect({ code, out, err }).toEqual({
        code: 1,
        out: [
          '0 files: 0 ready, 0 draft, 0 invalid · 0 errors, 0 pending, 0 warnings',
          `No content files under ${root}.`,
        ],
        err: [],
      });
    }
  });

  it('strays and skipped files do not count as content files', async () => {
    const root = await tempFolder({ 'README.md': '# Notes\n', 'notes/stray.yaml': 'id: a\n' });
    const { code, out } = await run([root, '--today', today]);
    expect(code).toBe(1);
    expect(out.at(-1)).toBe(`No content files under ${root}.`);
    expect(issuesIn(out)).toEqual([{ file: 'notes/stray.yaml', code: 'file.unknown_kind' }]);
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
    expect(out.at(-2)).toBe(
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
    'a file that cannot be read (item 14): file.unreadable with the OS error code, the run goes on, exit 1',
    async () => {
      const root = await tempFolder({
        'questions/geography/draft-question.yaml': draftQuestion,
        'questions/geography/locked-question.yaml': draftQuestion,
      });
      await chmod(join(root, 'questions', 'geography', 'locked-question.yaml'), 0o000);
      const { code, out, err } = await run([root, '--today', today]);
      expect(err).toEqual([]);
      expect(code).toBe(1);
      expect(out).toContain(
        'questions/geography/locked-question.yaml:1:1 error file.unreadable This file could not be read (EACCES). Check that it exists and that its permissions allow reading. (file)',
      );
      // The other file was still checked.
      expect(issuesIn(out)).toContainEqual({
        file: 'questions/geography/draft-question.yaml',
        code: 'factcheck.missing',
      });
      expect(out.at(-1)).toMatch(/^2 files: 0 ready, 1 draft, 1 invalid · 1 errors, /u);
    },
  );
});

describe('a folder that cannot be read (M2)', () => {
  // Root lists a folder whatever its mode, so the case can't be made there.
  it.skipIf(process.getuid?.() === 0)(
    'file.unreadable on the folder, naming the OS code; the other folders are still checked; exit 1',
    async () => {
      const root = await tempFolder({
        'questions/geography/draft-question.yaml': draftQuestion,
        'questions/history/other-question.yaml': draftQuestion,
      });
      const locked = join(root, 'questions', 'history');
      await chmod(locked, 0o000);
      try {
        const { code, out, err } = await run([root, '--today', today]);
        expect(err).toEqual([]);
        expect(code).toBe(1);
        expect(out).toContain(
          'questions/history:1:1 error file.unreadable This folder could not be read (EACCES). Check that it exists and that its permissions allow reading. (file)',
        );
        expect(issuesIn(out)).toContainEqual({
          file: 'questions/geography/draft-question.yaml',
          code: 'factcheck.missing',
        });
      } finally {
        await chmod(locked, 0o755);
      }
    },
  );
});

describe('reading bytes (items 2 and 14)', () => {
  const questionPath = 'questions/geography/draft-question.yaml';
  const withBytes = async (bytes: Uint8Array) => {
    const root = await tempFolder();
    await mkdir(join(root, 'questions', 'geography'), { recursive: true });
    await writeFile(join(root, questionPath), bytes);
    return root;
  };

  it('a Latin-1 "é" (0xE9) in a prompt: exit 1, file.not_utf8 at the bad byte, one invalid file', async () => {
    const before = draftQuestion.split('The Pacific')[0] ?? '';
    const text = `${before}Caf`;
    const bytes = new Uint8Array([
      ...new TextEncoder().encode(text),
      0xe9,
      ...new TextEncoder().encode(' is open.\nexplanation: x\n'),
    ]);
    const root = await withBytes(bytes);
    const { code, out, err } = await run([root, '--today', today]);
    expect(err).toEqual([]);
    expect(code).toBe(1);
    const line = before.split('\n').length;
    expect(out).toEqual([
      `${questionPath}:${String(line)}:${String('prompt: Caf'.length + 1)} error file.not_utf8 This file is not valid UTF-8, so its text cannot be read. Save it as UTF-8. (file)`,
      '1 files: 0 ready, 0 draft, 1 invalid · 1 errors, 0 pending, 0 warnings',
    ]);
  });

  // Where the first bad byte is, by the WHATWG decoder's rules; columns count UTF-16 units, as
  // everywhere else in the report.
  const ascii = (text: string) => [...new TextEncoder().encode(text)];
  it.each<[string, number[], { line: number; column: number }]>([
    [
      'a sequence cut short at the end of the file',
      [...ascii('k: caf'), 0xc3],
      { line: 1, column: 7 },
    ],
    ['an overlong C0 80', [...ascii('k: '), 0xc0, 0x80], { line: 1, column: 4 }],
    ['a surrogate, ED A0 80', [...ascii('k: '), 0xed, 0xa0, 0x80], { line: 1, column: 4 }],
    [
      'a bad byte after multi-byte characters on its line: é, € and an emoji count 1, 1 and 2',
      [...new TextEncoder().encode('k: é€😀'), 0xff],
      { line: 1, column: 8 },
    ],
    [
      'a CRLF file: the line is the third, and the column is not moved by the line ends',
      [...ascii('a: 1\r\nb: 2\r\nk: x'), 0xff],
      { line: 3, column: 5 },
    ],
    [
      'a lone continuation byte on the second line',
      [...ascii('a: 1\nk: '), 0x80],
      { line: 2, column: 4 },
    ],
  ])('file.not_utf8 is placed at the bad byte: %s', async (_name, bytes, place) => {
    const root = await withBytes(new Uint8Array(bytes));
    const { files } = await loadContentFolder(root);
    expect(files[0]?.problem).toMatchObject({ code: 'file.not_utf8', ...place });
    expect(files[0]?.text).toBe('');
  });

  it('a file that is not UTF-8 from its first byte is placed at 1:1; a byte order mark is kept and read', async () => {
    const root = await withBytes(new Uint8Array([0xff, 0xfe, 0x41]));
    expect((await run([root, '--today', today])).out[0]).toContain(
      `${questionPath}:1:1 error file.not_utf8`,
    );

    const folder = await tempFolder();
    await mkdir(join(folder, 'questions', 'geography'), { recursive: true });
    await writeFile(join(folder, questionPath), `\uFEFF${draftQuestion}`);
    const { files } = await loadContentFolder(folder);
    expect(files[0]?.text.startsWith('\uFEFF')).toBe(true);
    expect(files[0]?.problem).toBeUndefined();
    const { out } = await run([folder, '--today', today]);
    expect(issuesIn(out)).toEqual([{ file: questionPath, code: 'factcheck.missing' }]);
  });

  it('a file over 65,536 bytes is not read: refused, still in the report, exit 1', async () => {
    const root = await tempFolder({ [questionPath]: `${draftQuestion}#${'x'.repeat(65_536)}\n` });
    const { files } = await loadContentFolder(root);
    expect(files).toHaveLength(1);
    expect(files[0]?.text).toBe('');
    expect(files[0]?.problem?.code).toBe('file.too_large');
    const { code, out } = await run([root, '--today', today]);
    expect(code).toBe(1);
    expect(issuesIn(out)).toEqual([{ file: questionPath, code: 'file.too_large' }]);
    expect(out.at(-1)).toBe(
      '1 files: 0 ready, 0 draft, 1 invalid · 1 errors, 0 pending, 0 warnings',
    );
  });
});

describe('content:validate as a process', () => {
  it('a null key and a list as a key: each issue at its key, and nothing on stderr (item 4)', async () => {
    const withKey = (id: string, line: string) =>
      `${draftQuestion.replace('id: draft-question', `id: ${id}`)}${line}\n`;
    const root = await tempFolder({
      'questions/geography/null-key.yaml': withKey('null-key', 'null: a stray value'),
      'questions/geography/list-key.yaml': withKey('list-key', '[a, b]: a stray value'),
      'questions/geography/both-keys.yaml': withKey('both-keys', 'null: one\n[a, b]: two'),
    });
    const result = spawnSync(process.execPath, [cliPath, root, '--today', today], {
      cwd: repoRoot,
      encoding: 'utf8',
    });
    expect(result.stderr).toBe('');
    expect(result.status).toBe(1);
    const lines = result.stdout.split('\n');
    const line = draftQuestion.split('\n').length;
    expect(lines).toContainEqual(
      expect.stringMatching(
        new RegExp(
          `^questions/geography/list-key\\.yaml:${String(line)}:1 error yaml\\.collection_key `,
          'u',
        ),
      ),
    );
    expect(lines).toContainEqual(
      expect.stringMatching(
        new RegExp(
          `^questions/geography/null-key\\.yaml:${String(line)}:7 error schema\\.unknown_field `,
          'u',
        ),
      ),
    );
    expect(lines).toContainEqual(
      expect.stringMatching(
        new RegExp(
          `^questions/geography/both-keys\\.yaml:${String(line + 1)}:1 error yaml\\.collection_key `,
          'u',
        ),
      ),
    );
  }, 60_000);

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
    expect(plain.stdout).toContain('17 files: 16 ready, 1 draft, 0 invalid');
    expect(again.stdout).toBe(plain.stdout);
    expect(turkish.stdout).toBe(plain.stdout);
    expect([again.status, turkish.status]).toEqual([0, 0]);
  }, 60_000);
});
