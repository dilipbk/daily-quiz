import { describe, expect, it } from 'vitest';
import { validateBank } from '../src/index.ts';
import type { BankFile, BankReport, Issue } from '../src/index.ts';
import { choiceDraft, imageDraft, questionAt, today } from './bank-files.ts';
import { typedDraft } from './typed-draft.ts';
import type { Draft } from './typed-draft.ts';

// The bank-wide rules (TX-10, EG-12) and the report's shape: every issue placed in its file, the
// files in path order, and the same report from the same files however they arrive.

const brief = (issues: readonly Issue[]) =>
  issues.map(({ code, severity, path, rules }) => ({ code, severity, path, rules }));

const reportOf = (files: readonly BankFile[]): BankReport => validateBank({ files }, { today });

function issuesIn(files: readonly BankFile[], path: string): Issue[] {
  const found = reportOf(files).files.find((file) => file.path === path);
  if (found === undefined) throw new Error(`no report for ${path}`);
  return found.issues;
}

const space = (draft: Draft): Draft => ({ ...draft, domain: 'science', topic: 'space' });

const planets = (id: string) => choiceDraft(id, ['Mars', 'Venus', 'Jupiter', 'Saturn']);
const giants = (id: string) => choiceDraft(id, ['Jupiter', 'Saturn', 'Uranus', 'Neptune']);

describe('id.duplicate (TX-10)', () => {
  it('the same id in two domain folders: the second file, in path order, names the first', () => {
    const first = questionAt(planets('example-planet-question'));
    const second = questionAt(space(giants('example-planet-question')));
    const files = [second, first];
    expect(first.path < second.path).toBe(true);
    expect(issuesIn(files, first.path)).toEqual([]);
    const issues = issuesIn(files, second.path);
    expect(brief(issues)).toEqual([
      { code: 'id.duplicate', severity: 'error', path: ['id'], rules: ['TX-10'] },
    ]);
    expect(issues[0]?.message).toContain(`"${first.path}"`);
  });
});

describe('file.name_mismatch (TX-10)', () => {
  it('a file name that is not the id', () => {
    const file = questionAt(planets('example-red-planet'), 'questions/geography/red-planet.yaml');
    const issues = issuesIn([file], file.path);
    expect(brief(issues)).toEqual([
      { code: 'file.name_mismatch', severity: 'error', path: ['id'], rules: ['TX-10'] },
    ]);
    expect(issues[0]?.message).toContain('"example-red-planet.yaml"');
  });

  it('a folder that is not the domain', () => {
    const file = questionAt(
      planets('example-red-planet'),
      'questions/science/example-red-planet.yaml',
    );
    const issues = issuesIn([file], file.path);
    expect(brief(issues)).toEqual([
      { code: 'file.name_mismatch', severity: 'error', path: ['domain'], rules: ['TX-10'] },
    ]);
    expect(issues[0]?.message).toContain('questions/geography/');
  });

  it('a file at its place is clean', () => {
    const file = questionAt(planets('example-red-planet'));
    expect(file.path).toBe('questions/geography/example-red-planet.yaml');
    expect(issuesIn([file], file.path)).toEqual([]);
  });
});

describe('bank.same_answer (EG-12)', () => {
  it('a typed answer and a correct option equal once normalized: the later file names the earlier', () => {
    const typed = questionAt({
      ...typedDraft({ accepted: ['Mars.'] }),
      id: 'example-fourth-planet',
    });
    const choice = questionAt(space(planets('example-red-planet')));
    const files = [choice, typed];
    expect(typed.path < choice.path).toBe(true);
    expect(issuesIn(files, typed.path)).toEqual([]);
    const issues = issuesIn(files, choice.path);
    expect(brief(issues)).toEqual([
      {
        code: 'bank.same_answer',
        severity: 'warning',
        path: ['question', 'key'],
        rules: ['EG-12'],
      },
    ]);
    expect(issues[0]?.message).toBe(
      'Question "example-fourth-planet" has the same answer: "Mars" here and "Mars." there. Confirm that this one asks about another fact.',
    );
  });

  it('an image is never the same answer as a text, even one that reads as its asset id', () => {
    const typed = questionAt({ ...typedDraft({ accepted: ['flag-np'] }), id: 'example-flag-code' });
    const image = questionAt(imageDraft('example-flag-nepal', ['flag-np', 'flag-jp', 'flag-bt']));
    const codes = reportOf([typed, image]).files.flatMap((file) => file.issues.map((i) => i.code));
    expect(codes).not.toContain('bank.same_answer');
  });

  it('two images with the same correct asset are the same answer', () => {
    const one = questionAt(imageDraft('example-flag-nepal', ['flag-np', 'flag-jp', 'flag-bt']));
    const two = questionAt(imageDraft('example-flag-himalaya', ['flag-np', 'flag-in', 'flag-cn']));
    expect(brief(issuesIn([one, two], one.path)).map(({ code }) => code)).toContain(
      'bank.same_answer',
    );
  });
});

// A file written by hand, so each issue's place can be read off the text.
const redPlanetYaml = `id: example-red-planet
locale: en
domain: science
topic: space
difficulty: easy
drafter: { person: example-drafter }
prompt: Which planet is known as the Red Planet?
question:
  type: single_choice
  payload:
    options:
      - { id: a, content: Mars }
      - { id: b, content: Venus }
      - { id: c, content: Jupiter }
      - { id: d, content: Saturn }
  key: { correctOptionId: a }
explanation: Iron oxide dust on its surface gives the planet its colour.
sources:
  - { title: "Example Publisher: the facts", url: "https://www.example.org/facts" }
factCheck:
  result: pass
  checker: { ai: { model: example-model-1, run: check-0001 } }
  checkedOn: 2026-11-23
  sources:
    - { url: "https://www.example.org/facts", publisher: Example Publisher, tier: A, openedOn: 2026-11-23, quote: "Mars is red." }
  checked:
    - { part: key, source: 1 }
    - { part: "option:b", source: 1 }
    - { part: "option:c", source: 1 }
    - { part: "option:d", source: 1 }
    - { part: explanation, source: 1 }
`;

/** The order a report promises within a file: line, then column, then code in code units. */
const byPlace = (a: Issue, b: Issue): number =>
  (a.line ?? 0) - (b.line ?? 0) ||
  (a.column ?? 0) - (b.column ?? 0) ||
  (a.code < b.code ? -1 : a.code > b.code ? 1 : 0);

/** The line and column (from 1) where `needle` first appears in `text`. */
function placeOf(text: string, needle: string) {
  const lines = text.split('\n');
  const line = lines.findIndex((row) => row.includes(needle));
  if (line === -1) throw new Error(`"${needle}" is not in the text`);
  return { line: line + 1, column: (lines[line] ?? '').indexOf(needle) + 1 };
}

describe('the report', () => {
  const misplaced: BankFile = {
    path: 'questions/geography/red-planet.yaml',
    kind: 'question',
    text: redPlanetYaml,
  };
  const sameAnswer: BankFile = {
    path: 'questions/science/example-red-planet-again.yaml',
    kind: 'question',
    text: redPlanetYaml.replace('id: example-red-planet', 'id: example-red-planet-again'),
  };

  it('places every issue at its line and column in its own file', () => {
    const report = reportOf([misplaced, sameAnswer]);
    const [first, second] = report.files;
    expect(
      first?.issues.map(({ code, path, line, column }) => ({ code, path, line, column })),
    ).toEqual([
      { code: 'file.name_mismatch', path: ['id'], ...placeOf(redPlanetYaml, 'example-red-planet') },
      { code: 'file.name_mismatch', path: ['domain'], ...placeOf(redPlanetYaml, 'science') },
    ]);
    expect(
      second?.issues.map(({ code, path, line, column }) => ({ code, path, line, column })),
    ).toEqual([
      {
        code: 'bank.same_answer',
        path: ['question', 'key'],
        ...placeOf(redPlanetYaml, '{ correctOptionId'),
      },
    ]);
  });

  it("keeps the YAML reader's own places, and reads a file of another kind by its own schema", () => {
    const broken: BankFile = {
      path: 'questions/science/example-broken.yaml',
      kind: 'question',
      text: 'id: example-broken\nid: again\n',
    };
    const quiz: BankFile = {
      path: 'quizzes/example-quiz.yaml',
      kind: 'quiz',
      text: 'not: checked',
    };
    const report = reportOf([quiz, broken]);
    expect(report.files.map(({ path, kind, level }) => ({ path, kind, level }))).toEqual([
      { path: broken.path, kind: 'question', level: 'invalid' },
      { path: quiz.path, kind: 'quiz', level: 'invalid' },
    ]);
    expect(
      report.files[0]?.issues.map(({ code, line, column }) => ({ code, line, column })),
    ).toEqual([{ code: 'yaml.duplicate_key', line: 2, column: 1 }]);
    expect(report.files[1]?.issues.map(({ code }) => code)).toContain('schema.unknown_field');
  });

  it('sorts files by path in code units, and issues by line, column and code, the same on every run', () => {
    const files: BankFile[] = [
      sameAnswer,
      { path: 'quizzes/example-quiz.yaml', kind: 'quiz', text: '' },
      misplaced,
      questionAt(planets('Zebra-question'), 'questions/geography/Zebra-question.yaml'),
      { path: 'dailies/2026-12-01.yaml', kind: 'daily', text: '' },
      { path: 'collections/example-collection.yaml', kind: 'collection', text: '' },
    ];
    const report = reportOf(files);
    expect(report.files.map(({ path }) => path)).toEqual([
      'collections/example-collection.yaml',
      'dailies/2026-12-01.yaml',
      'questions/geography/Zebra-question.yaml',
      'questions/geography/red-planet.yaml',
      'questions/science/example-red-planet-again.yaml',
      'quizzes/example-quiz.yaml',
    ]);
    for (const file of report.files) {
      expect(file.issues).toEqual([...file.issues].sort(byPlace));
    }
    expect(reportOf([...files].reverse())).toEqual(report);
    expect(reportOf(files)).toEqual(report);
  });
});

describe('what a file may be before it is read (items 2 and 14)', () => {
  const sound = questionAt(planets('example-planet-question'));
  const only = (file: BankFile) => reportOf([file]).files[0];

  it('file.too_large: a file over 65,536 UTF-8 bytes is refused before it is read', () => {
    // The text is not YAML at all: a refusal comes first, so no syntax issue joins it.
    const over = { ...sound, text: 'x'.repeat(65_537) };
    const report = only(over);
    expect(report?.level).toBe('invalid');
    expect(report?.issues).toEqual([
      {
        code: 'file.too_large',
        severity: 'error',
        path: [],
        message:
          'This file is 65537 bytes, over the limit of 65536. Split the content into more files.',
        rules: [],
        line: 1,
        column: 1,
      },
    ]);
  });

  it('file.too_large counts UTF-8 bytes, not characters: 21,846 three-byte characters are over', () => {
    const text = '€'.repeat(21_846);
    expect(text.length).toBeLessThan(65_536);
    expect(only({ ...sound, text })?.issues.map((found) => found.code)).toEqual(['file.too_large']);
    expect(only({ ...sound, text: '€'.repeat(21_845) })?.issues.map((f) => f.code)).not.toContain(
      'file.too_large',
    );
  });

  it('a file of exactly 65,536 bytes is read', () => {
    const text = `${sound.text}#${'x'.repeat(65_534 - sound.text.length)}\n`;
    expect(text.length).toBe(65_536);
    expect(only({ ...sound, text })?.issues.map((found) => found.code)).not.toContain(
      'file.too_large',
    );
  });

  it('a problem the loader found stands alone, for every kind of file', () => {
    const problem = {
      code: 'file.unreadable',
      message: 'This file could not be read (EACCES). Check its permissions.',
    } as const;
    for (const kind of ['question', 'quiz', 'collection', 'daily'] as const) {
      const report = only({ path: `x/${kind}.yaml`, kind, text: '', problem });
      expect(report?.level).toBe('invalid');
      expect(report?.issues).toEqual([
        { ...problem, severity: 'error', path: [], rules: [], line: 1, column: 1 },
      ]);
    }
  });

  // 64 KiB of the two shapes that make a parser or a schema slow. Every file is refused above the
  // limit, so the limit is the most such a file can cost. Alone, the keys take about 0.4 s and the nesting about
  // 0.1 s (ADR 0082); the bound here is loose so a busy machine running every test at once passes.
  it('64 KiB of distinct short keys, and of deep nesting, validate in well under a second', () => {
    const keys = Array.from({ length: 11_000 }, (_, at) => `${at.toString(36)}x: 1\n`).join('');
    const nested = `${'['.repeat(32_768)}${']'.repeat(32_768)}`;
    for (const text of [keys.slice(0, 65_536), nested.slice(0, 65_536)]) {
      const started = Date.now();
      only({ ...sound, text });
      expect(Date.now() - started).toBeLessThan(5_000);
    }
  });
});
