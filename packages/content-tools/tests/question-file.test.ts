import { parseLocalDate } from '@repo/game-rules';
import { maxResponseLength } from '@repo/quiz-engine';
import { describe, expect, it } from 'vitest';
import {
  contentPolicy,
  expandShorthand,
  levelOf,
  questionFileSchema,
  readYaml,
  typeMap,
  validateQuestion,
  visibleText,
  type Issue,
} from '../src/index.ts';
import { bidiControls, codeOverLimit, invisibleCharactersAnywhere } from '../src/rules/wording.ts';
import { proseText } from '../src/text.ts';

// Each test starts from a valid question of one type and changes one thing.

const today = parseLocalDate('2026-11-30');

type Draft = Record<string, unknown>;
type Path = (string | number)[];

const sourceUrl = 'https://www.example.org/facts';

const record = (checked: string[]) => ({
  result: 'pass',
  checker: { ai: { model: 'example-model-1', run: 'check-0001' } },
  checkedOn: '2026-11-23',
  sources: [
    {
      url: sourceUrl,
      publisher: 'Example Publisher',
      tier: 'A',
      openedOn: '2026-11-23',
      quote: 'A sentence from the page that supports the key.',
    },
  ],
  checked: checked.map((part) => ({ part, source: 1 })),
});

const labels = (id: string, domain: string, topic: string) => ({
  id,
  locale: 'en',
  domain,
  topic,
  difficulty: 'easy',
  drafter: { person: 'example-drafter' },
});

const sources = [{ title: 'Example Publisher: the facts', url: sourceUrl }];

// The file format's own example (shared context, "The file format"), read as YAML.
const typeAnswerYaml = `
id: example-capital-canberra
locale: en
domain: geography
topic: countries-capitals
tags: []
regionTags: []
difficulty: easy
flags: []
checkBy: 2027-06-01
drafter: { person: example-drafter }
prompt: Which country has Canberra as its capital?
question:
  type: type_answer
  payload: { format: text }
  key:
    accepted: [Australia, Commonwealth of Australia]
    rejected: [Austria]
examples: { accept: [australia, AUSTRALIA, Commonwealth of Australia], reject: [Austria, Austral, Canberra] }
explanation: Canberra was built as a compromise between Sydney and Melbourne.
sources:
  - { title: "Example Publisher: the facts", url: "${sourceUrl}" }
factCheck:
  result: pass
  checker: { ai: { model: example-model-1, run: check-0001 } }
  checkedOn: 2026-11-23
  sources:
    - { url: "${sourceUrl}", publisher: Example Publisher, tier: A, openedOn: 2026-11-23, quote: "Canberra is the capital of Australia." }
  checked:
    - { part: key, source: 1 }
    - { part: explanation, source: 1 }
`;

const bases = {
  single_choice: (): Draft => ({
    ...labels('example-red-planet', 'science', 'space'),
    prompt: 'Which planet is known as the Red Planet?',
    question: {
      type: 'single_choice',
      payload: {
        options: [
          { id: 'a', content: 'Mars' },
          { id: 'b', content: 'Venus' },
          { id: 'c', content: 'Jupiter' },
          { id: 'd', content: 'Saturn' },
        ],
      },
      key: { correctOptionId: 'a' },
    },
    explanation: 'Iron oxide dust on its surface gives the planet its colour.',
    sources,
    factCheck: record(['key', 'option:b', 'option:c', 'option:d', 'explanation']),
  }),
  true_false: (): Draft => ({
    ...labels('example-largest-ocean', 'geography', 'physical'),
    prompt: 'The Pacific is the largest ocean on Earth.',
    question: { type: 'true_false', payload: {}, key: { value: true } },
    explanation: 'The Pacific covers about a third of the surface of the planet.',
    sources,
    factCheck: record(['key', 'explanation']),
  }),
  image_choice: (): Draft => ({
    ...labels('example-flag-nepal', 'geography', 'flags-symbols'),
    prompt: 'Which of these is the flag of Nepal?',
    question: {
      type: 'image_choice',
      payload: {
        options: [
          {
            id: 'a',
            image: { type: 'image', assetId: 'flag-np', alt: 'Two stacked red pennants' },
          },
          { id: 'b', image: { type: 'image', assetId: 'flag-jp', alt: 'A red disc on white' } },
          { id: 'c', image: { type: 'image', assetId: 'flag-bt', alt: 'A white dragon' } },
        ],
      },
      key: { correctOptionId: 'a' },
    },
    explanation: 'It is the only national flag that is not a rectangle.',
    sources,
    factCheck: record(['key', 'option:b', 'option:c', 'explanation']),
  }),
  type_answer: (): Draft => readYaml(typeAnswerYaml).value as Draft,
  ordering: (): Draft => ({
    ...labels('example-planets-from-sun', 'science', 'space'),
    difficulty: 'medium',
    prompt: 'Put these planets in order from the Sun, nearest first.',
    question: {
      type: 'ordering',
      payload: {
        items: [
          { id: 'earth', content: 'Earth' },
          { id: 'mercury', content: 'Mercury' },
          { id: 'mars', content: 'Mars' },
          { id: 'venus', content: 'Venus' },
        ],
      },
      key: { order: ['mercury', 'venus', 'earth', 'mars'] },
    },
    explanation: 'Mercury orbits closest, then Venus, Earth and Mars.',
    sources,
    factCheck: record([
      'key',
      'item:earth',
      'item:mercury',
      'item:mars',
      'item:venus',
      'explanation',
    ]),
  }),
};

type BaseType = keyof typeof bases;

/** A copy of `file` with the value at `path` replaced; `undefined` removes the field. */
const changed = (file: Draft, path: Path, value: unknown): Draft => {
  // A JSON round trip drops a field whose value is undefined.
  const copy = JSON.parse(JSON.stringify(file)) as Draft;
  let parent: Record<string | number, unknown> = copy;
  for (const key of path.slice(0, -1)) parent = parent[key] as Record<string | number, unknown>;
  parent[path.at(-1) ?? ''] = value;
  return JSON.parse(JSON.stringify(copy)) as Draft;
};

const base = (type: BaseType): Draft => bases[type]();
const change = (type: BaseType, path: Path, value: unknown): Draft =>
  changed(base(type), path, value);

const validate = (file: unknown) => validateQuestion(file, { today });
const issuesOf = (file: unknown): Issue[] => validate(file).issues;

/** What a test pins down: the code, the severity and where. */
const brief = (issues: readonly Issue[]) =>
  issues.map(({ code, severity, path }) => ({ code, severity, path }));

const codesOf = (file: unknown): string[] => issuesOf(file).map((issue) => issue.code);

/** `expandShorthand` on a test file, which is plain data in the authored shape. */
const expand = (file: Draft): unknown =>
  expandShorthand(file as unknown as Parameters<typeof expandShorthand>[0]);

const paragraph = (text: string) => ({ type: 'paragraph', children: [{ type: 'text', text }] });

describe('validateQuestion: the valid base files', () => {
  it.each(['single_choice', 'true_false', 'type_answer', 'ordering'] as const)(
    'a valid %s file has no issues and comes back expanded',
    (type) => {
      const result = validate(base(type));
      expect(result.issues).toEqual([]);
      expect(result.file?.question.type).toBe(type);
      expect(result.file?.prompt).toEqual([paragraph(base(type).prompt as string)]);
    },
  );

  it('the image_choice file is a draft whose only issue is asset.licence_unrecorded', () => {
    const result = validate(base('image_choice'));
    expect(brief(result.issues)).toEqual([
      {
        code: 'asset.licence_unrecorded',
        severity: 'pending',
        path: ['question', 'payload', 'options', 0, 'image'],
      },
    ]);
    expect(levelOf(result.issues)).toBe('draft');
    expect(result.file).toBeDefined();
  });

  it('the file format example reads from YAML with no YAML issue', () => {
    expect(readYaml(typeAnswerYaml).issues).toEqual([]);
  });

  it('a value that is not a mapping is schema.invalid_value at the root, with no file', () => {
    for (const value of ['text', [], null, 12]) {
      const result = validate(value);
      expect(result.file).toBeUndefined();
      expect(brief(result.issues)).toEqual([
        { code: 'schema.invalid_value', severity: 'error', path: [] },
      ]);
    }
  });
});

describe('sources (SAFE-07, PLAY-06, EG-44)', () => {
  it('refuses a question with no source (SAFE-07, PLAY-06)', () => {
    for (const file of [
      change('true_false', ['sources'], []),
      change('true_false', ['sources'], undefined),
    ]) {
      const issues = issuesOf(file);
      expect(brief(issues)).toEqual([
        { code: 'source.missing', severity: 'error', path: ['sources'] },
      ]);
      expect(issues[0]?.rules).toEqual(['SAFE-07', 'PLAY-06', 'EG-44']);
    }
  });

  it('refuses a question whose source is not https', () => {
    const file = change('true_false', ['sources', 0, 'url'], 'http://www.example.org/facts');
    const issues = issuesOf(file);
    expect(brief(issues.filter((found) => found.code.startsWith('source.')))).toEqual([
      { code: 'source.not_https', severity: 'error', path: ['sources', 0, 'url'] },
    ]);
    expect(levelOf(issues)).toBe('invalid');
  });

  it('refuses a question with more than ten sources', () => {
    const many = (count: number) =>
      Array.from({ length: count }, (_, index) => ({
        title: `Source ${String(index + 1)}`,
        url: sourceUrl,
      }));
    expect(brief(issuesOf(change('true_false', ['sources'], many(11))))).toEqual([
      { code: 'source.too_many', severity: 'error', path: ['sources'] },
    ]);
    expect(issuesOf(change('true_false', ['sources'], many(10)))).toEqual([]);
  });

  it('refuses a source with no title or a title over 200 characters', () => {
    expect(codesOf(change('true_false', ['sources', 0, 'title'], ''))).toEqual([
      'schema.invalid_value',
    ]);
    expect(codesOf(change('true_false', ['sources', 0, 'title'], 'x'.repeat(201)))).toEqual([
      'schema.invalid_value',
    ]);
  });
});

describe('blocks (A11Y-10, ADR 0008)', () => {
  it('refuses an image block with no alt (A11Y-10)', () => {
    const file = change(
      'true_false',
      ['prompt'],
      [paragraph('Is this the flag of Nepal?'), { type: 'image', assetId: 'flag-np' }],
    );
    const result = validate(file);
    // The shape and the triple parse, so the file comes back and the later rules run.
    expect(result.file).toBeDefined();
    expect(brief(result.issues)).toEqual([
      { code: 'blocks.missing_field', severity: 'error', path: ['prompt', 1, 'alt'] },
    ]);
    expect(result.issues[0]?.rules).toEqual(['A11Y-10', 'ADR 0008']);
  });

  it('refuses an image_choice option with blank alt (A11Y-10)', () => {
    const file = change(
      'image_choice',
      ['question', 'payload', 'options', 0, 'image', 'alt'],
      '  ',
    );
    // One issue: the engine's report of the same image is dropped.
    expect(brief(issuesOf(file))).toEqual([
      {
        code: 'blocks.empty',
        severity: 'error',
        path: ['question', 'payload', 'options', 0, 'image', 'alt'],
      },
    ]);
  });

  it('refuses an audio block with no transcript (A11Y-10)', () => {
    const file = change(
      'true_false',
      ['explanation'],
      [paragraph('Listen to the clip.'), { type: 'audio', assetId: 'clip-1' }],
    );
    expect(brief(issuesOf(file))).toEqual([
      { code: 'blocks.missing_field', severity: 'error', path: ['explanation', 1, 'transcript'] },
    ]);
  });

  it('reports a bad option content once, from the file root, with no question.invalid', () => {
    const file = change(
      'single_choice',
      ['question', 'payload', 'options', 1, 'content'],
      [{ type: 'paragraph', children: [{ type: 'text', text: 'Venus', style: 'red' }] }],
    );
    expect(brief(issuesOf(file))).toEqual([
      {
        code: 'blocks.unknown_field',
        severity: 'error',
        path: ['question', 'payload', 'options', 1, 'content', 0, 'children', 0, 'style'],
      },
    ]);
  });

  it('refuses a mapping where a block list belongs as blocks.not_a_block_list', () => {
    const file = change('ordering', ['question', 'payload', 'items', 0, 'content'], {
      html: '<b>Earth</b>',
    });
    expect(codesOf(file)).toEqual(['blocks.not_a_block_list']);
  });
});

describe('labels', () => {
  it('accepts GB and NO; refuses UK, gb, ZZ (L10N-06)', () => {
    expect(issuesOf(change('true_false', ['regionTags'], ['GB', 'NO']))).toEqual([]);
    const issues = issuesOf(change('true_false', ['regionTags'], ['UK', 'gb', 'ZZ']));
    expect(brief(issues)).toEqual([
      { code: 'region.invalid_code', severity: 'error', path: ['regionTags', 0] },
      { code: 'region.invalid_code', severity: 'error', path: ['regionTags', 1] },
      { code: 'region.invalid_code', severity: 'error', path: ['regionTags', 2] },
    ]);
    expect(issues[0]?.rules).toEqual(['L10N-06', 'TX-09']);
    expect(issues[0]?.message).toContain('GB');
  });

  it('refuses a region tag listed twice', () => {
    expect(brief(issuesOf(change('true_false', ['regionTags'], ['GB', 'GB'])))).toEqual([
      { code: 'schema.invalid_value', severity: 'error', path: ['regionTags', 1] },
    ]);
  });

  it('refuses locale fr as locale.unsupported (L10N-11)', () => {
    const issues = issuesOf(change('true_false', ['locale'], 'fr'));
    expect(brief(issues)).toEqual([
      { code: 'locale.unsupported', severity: 'error', path: ['locale'] },
    ]);
    expect(issues[0]?.rules).toEqual(['L10N-11', 'TA-17']);
  });

  it('refuses an unknown domain (TX-01)', () => {
    const issues = issuesOf(change('true_false', ['domain'], 'astrology'));
    expect(brief(issues)).toEqual([
      { code: 'taxonomy.unknown_domain', severity: 'error', path: ['domain'] },
    ]);
    expect(issues[0]?.rules).toEqual(['TX-01', 'TX-08']);
  });

  it('refuses a topic that is not under the domain', () => {
    // "space" is a topic of science, not of geography.
    const issues = issuesOf(change('true_false', ['topic'], 'space'));
    expect(brief(issues)).toEqual([
      { code: 'taxonomy.unknown_topic', severity: 'error', path: ['topic'] },
    ]);
    expect(issues[0]?.message).toContain('countries-capitals');
  });

  it('refuses an unknown tag, and a tag listed twice', () => {
    expect(issuesOf(change('true_false', ['tags'], ['oceans']))).toEqual([]);
    expect(brief(issuesOf(change('true_false', ['tags'], ['oceans', 'seas'])))).toEqual([
      { code: 'taxonomy.unknown_tag', severity: 'error', path: ['tags', 1] },
    ]);
    expect(codesOf(change('true_false', ['tags'], ['oceans', 'oceans']))).toEqual([
      'schema.invalid_value',
    ]);
  });

  it('refuses a difficulty or a flag outside the lists', () => {
    expect(codesOf(change('true_false', ['difficulty'], 'extreme'))).toEqual([
      'schema.invalid_value',
    ]);
    expect(issuesOf(change('true_false', ['flags'], ['alcohol']))).toEqual([]);
    expect(codesOf(change('true_false', ['flags'], ['tobacco']))).toEqual(['schema.invalid_value']);
  });

  it('refuses an id that is not lowercase words and digits joined by hyphens, up to 64', () => {
    for (const id of ['Example-Red', 'example_red', 'example--red', '-example', 'a'.repeat(65)]) {
      expect(brief(issuesOf(change('true_false', ['id'], id)))).toEqual([
        { code: 'schema.invalid_value', severity: 'error', path: ['id'] },
      ]);
    }
    expect(issuesOf(change('true_false', ['id'], 'a'.repeat(64)))).toEqual([]);
  });

  it('refuses a checkBy that is not a calendar date', () => {
    expect(codesOf(change('true_false', ['checkBy'], '2027-02-30'))).toEqual([
      'schema.invalid_value',
    ]);
  });

  it('refuses a date in years 0000 to 0099 at the shape, wherever it is, and never throws', () => {
    const cases: [Path, string][] = [
      [['checkBy'], '0027-06-01'],
      [['factCheck', 'checkedOn'], '0050-01-01'],
      [['factCheck', 'sources', 0, 'openedOn'], '0000-01-01'],
    ];
    for (const [path, date] of cases) {
      const issues = issuesOf(change('true_false', path, date));
      expect(brief(issues), path.join('.')).toEqual([
        { code: 'schema.invalid_value', severity: 'error', path },
      ]);
      expect(issues[0]?.message).toContain(date);
    }
  });
});

describe('labels and sources run after the shape, beside the other rules', () => {
  it('locale fr and an image with no alt report both, and the file comes back', () => {
    const file = changed(
      change(
        'true_false',
        ['prompt'],
        [paragraph('Is this the flag of Nepal?'), { type: 'image', assetId: 'flag-np' }],
      ),
      ['locale'],
      'fr',
    );
    const result = validate(file);
    expect(brief(result.issues)).toEqual([
      { code: 'blocks.missing_field', severity: 'error', path: ['prompt', 1, 'alt'] },
      { code: 'locale.unsupported', severity: 'error', path: ['locale'] },
    ]);
    expect(result.file).toBeDefined();
  });

  it('an http:// source and correctOptionId zz report both', () => {
    const file = changed(
      change('single_choice', ['sources', 0, 'url'], 'http://www.example.org/facts'),
      ['question', 'key', 'correctOptionId'],
      'zz',
    );
    const result = validate(file);
    expect(brief(result.issues)).toEqual([
      { code: 'question.invalid', severity: 'error', path: ['question', 'key', 'correctOptionId'] },
      { code: 'source.not_https', severity: 'error', path: ['sources', 0, 'url'] },
    ]);
    expect(result.file).toBeUndefined();
  });

  it('the label rules do not hold back the fact-check gate', () => {
    const file = changed(change('true_false', ['domain'], 'astrology'), ['factCheck'], undefined);
    expect(codesOf(file)).toEqual(['taxonomy.unknown_domain', 'factcheck.missing']);
  });

  it('questionFileSchema says what validateQuestion says about the labels', () => {
    const file = change('true_false', ['locale'], 'fr');
    const parsed = questionFileSchema.safeParse(file);
    expect(parsed.success).toBe(false);
    const [found] = parsed.error?.issues ?? [];
    expect(found).toMatchObject({
      path: ['locale'],
      message: issuesOf(file)[0]?.message,
      params: { issueCode: 'locale.unsupported', rules: ['L10N-11', 'TA-17'] },
    });
    expect(questionFileSchema.safeParse(base('true_false')).success).toBe(true);
  });
});

describe('the strict schema', () => {
  it('refuses an unknown field, one issue per key', () => {
    const file = { ...base('true_false'), colour: 'red', size: 2 };
    expect(brief(issuesOf(file))).toEqual([
      { code: 'schema.unknown_field', severity: 'error', path: ['colour'] },
      { code: 'schema.unknown_field', severity: 'error', path: ['size'] },
    ]);
  });

  it('refuses a missing field', () => {
    expect(brief(issuesOf(change('true_false', ['difficulty'], undefined)))).toEqual([
      { code: 'schema.missing_field', severity: 'error', path: ['difficulty'] },
    ]);
    expect(brief(issuesOf(change('true_false', ['explanation'], undefined)))).toEqual([
      { code: 'schema.missing_field', severity: 'error', path: ['explanation'] },
    ]);
  });

  it('accepted: [12] is schema.not_text, and the message says what YAML read', () => {
    const issues = issuesOf(change('type_answer', ['question', 'key', 'accepted'], [12]));
    expect(brief(issues)).toEqual([
      { code: 'schema.not_text', severity: 'error', path: ['question', 'key', 'accepted', 0] },
    ]);
    expect(issues[0]?.message).toContain('YAML read it as the number 12');
    expect(issues[0]?.message).not.toContain('"12"');
  });

  it('the not_text message never asks for the value YAML changed: 007 is not "7"', () => {
    const accepted = readYaml('[007, 1.50, 0x10]\n').value;
    expect(accepted).toEqual([7, 1.5, 16]);
    const issues = issuesOf(change('type_answer', ['question', 'key', 'accepted'], accepted));
    expect(issues.map((found) => found.code)).toEqual([
      'schema.not_text',
      'schema.not_text',
      'schema.not_text',
    ]);
    const [seven, oneAndHalf, sixteen] = issues.map((found) => found.message);
    expect(seven).toContain('the number 7');
    for (const [message, changed] of [
      [seven, '"7"'],
      [oneAndHalf, '"1.5"'],
      [sixteen, '"16"'],
    ] as const) {
      expect(message).toContain('exactly as you meant it');
      expect(message).not.toContain(changed);
    }
  });

  it('a number or true/false where text belongs is schema.not_text everywhere', () => {
    const cases: [BaseType, Path, unknown, string][] = [
      ['true_false', ['prompt'], 12, 'the number 12'],
      ['single_choice', ['question', 'payload', 'options', 0, 'content'], 1.5, 'the number 1.5'],
      ['single_choice', ['question', 'payload', 'options', 0, 'id'], 1, 'the number 1'],
      ['true_false', ['sources', 0, 'title'], true, 'the value true'],
      ['type_answer', ['examples', 'reject', 0], false, 'the value false'],
    ];
    for (const [type, path, value, read] of cases) {
      const issues = issuesOf(change(type, path, value));
      expect(brief(issues), path.join('.')).toEqual([
        { code: 'schema.not_text', severity: 'error', path },
      ]);
      expect(issues[0]?.message).toContain(`YAML read it as ${read}`);
      expect(issues[0]?.message).not.toContain(`"${String(value)}"`);
    }
  });

  it('toleranceNote and examples belong to type_answer only', () => {
    const file = {
      ...base('single_choice'),
      toleranceNote: 'One typo is forgiven.',
      examples: { accept: ['Mars'], reject: ['Venus'] },
    };
    expect(brief(issuesOf(file))).toEqual([
      { code: 'schema.unknown_field', severity: 'error', path: ['toleranceNote'] },
      { code: 'schema.unknown_field', severity: 'error', path: ['examples'] },
    ]);
    expect(
      issuesOf({ ...base('type_answer'), toleranceNote: 'One typo is forgiven for "Australia".' }),
    ).toEqual([]);
  });

  it('a toleranceNote runs from 1 to 300 characters', () => {
    expect(codesOf({ ...base('type_answer'), toleranceNote: '' })).toEqual([
      'schema.invalid_value',
    ]);
    expect(codesOf({ ...base('type_answer'), toleranceNote: 'x'.repeat(301) })).toEqual([
      'schema.invalid_value',
    ]);
  });

  it('an example is capped at maxResponseLength UTF-16 units', () => {
    const atCap = 'x'.repeat(maxResponseLength);
    // A must-reject example, so that it also grades as listed (EG-40).
    expect(issuesOf(change('type_answer', ['examples', 'reject', 1], atCap))).toEqual([]);
    // 129 emoji are 129 code points but 258 UTF-16 units.
    for (const over of [`${atCap}x`, '😀'.repeat(129)]) {
      expect(brief(issuesOf(change('type_answer', ['examples', 'accept', 0], over)))).toEqual([
        { code: 'schema.invalid_value', severity: 'error', path: ['examples', 'accept', 0] },
      ]);
    }
  });

  it('20 accepted and 20 rejected entries of 120 characters pass; 21 fail', () => {
    const entries = (letter: string, count: number) =>
      Array.from(
        { length: count },
        (_, index) => `${letter.repeat(117)}${String(index).padStart(3, '0')}`,
      );
    // The first accepted entry is the answer shown on reveal, which EG-20 keeps short, and the
    // example's own entries stay so that its examples still grade as written.
    const key = (accepted: number, rejected: number) => ({
      accepted: ['Australia', 'Commonwealth of Australia', ...entries('a', accepted - 2)],
      rejected: ['Austria', ...entries('r', rejected - 1)],
    });
    // Every rejected entry is an example that must be rejected (EG-40).
    const full = key(20, 20);
    const exercised = changed(
      change('type_answer', ['question', 'key'], full),
      ['examples', 'reject'],
      [...full.rejected, 'Austral', 'Canberra'],
    );
    expect(issuesOf(exercised)).toEqual([]);
    expect(brief(issuesOf(change('type_answer', ['question', 'key'], key(21, 20))))).toEqual([
      { code: 'question.invalid', severity: 'error', path: ['question', 'key', 'accepted'] },
    ]);
    expect(brief(issuesOf(change('type_answer', ['question', 'key'], key(20, 21))))).toEqual([
      { code: 'question.invalid', severity: 'error', path: ['question', 'key', 'rejected'] },
    ]);
    const tooLong = change('type_answer', ['question', 'key', 'rejected'], ['r'.repeat(121)]);
    expect(brief(issuesOf(tooLong))).toEqual([
      { code: 'question.invalid', severity: 'error', path: ['question', 'key', 'rejected', 0] },
    ]);
  });

  it("the engine's own check is question.invalid, with the path from the file root", () => {
    const file = change('single_choice', ['question', 'key', 'correctOptionId'], 'z');
    const result = validate(file);
    expect(result.file).toBeUndefined();
    expect(brief(result.issues)).toEqual([
      { code: 'question.invalid', severity: 'error', path: ['question', 'key', 'correctOptionId'] },
    ]);
  });

  it('an unknown question type is schema.invalid_value naming the five types', () => {
    const issues = issuesOf(change('true_false', ['question', 'type'], 'multi_select'));
    expect(brief(issues)).toEqual([
      { code: 'schema.invalid_value', severity: 'error', path: ['question', 'type'] },
    ]);
    expect(issues[0]?.message).toContain('single_choice');
  });

  it('an identity is { person } or { ai: { model, run } }, exactly one', () => {
    expect(
      brief(issuesOf(change('true_false', ['drafter'], { person: 'Example Drafter' }))),
    ).toEqual([{ code: 'schema.invalid_value', severity: 'error', path: ['drafter', 'person'] }]);
    expect(
      codesOf(
        change('true_false', ['drafter'], {
          person: 'example-drafter',
          ai: { model: 'm', run: 'r' },
        }),
      ),
    ).toEqual(['schema.invalid_value']);
    expect(brief(issuesOf(change('true_false', ['drafter'], { ai: { model: 'm' } })))).toEqual([
      { code: 'schema.missing_field', severity: 'error', path: ['drafter', 'ai', 'run'] },
    ]);
    expect(
      issuesOf(change('true_false', ['drafter'], { ai: { model: 'm-1.5:x', run: 'r_2' } })),
    ).toEqual([]);
  });
});

describe('the fact-check record (checklist §4)', () => {
  it('refuses a checker who is the drafter: the same person (EG-02, FC-01)', () => {
    const file = change('true_false', ['factCheck', 'checker'], { person: 'example-drafter' });
    const issues = issuesOf(file);
    expect(brief(issues)).toEqual([
      { code: 'factcheck.checker_is_drafter', severity: 'error', path: ['factCheck', 'checker'] },
    ]);
    expect(issues[0]?.rules).toEqual(['EG-02', 'FC-01']);
  });

  it('refuses a checker who is the drafter: the same AI run', () => {
    const file = change('true_false', ['drafter'], {
      ai: { model: 'example-model-2', run: 'check-0001' },
    });
    expect(codesOf(file)).toEqual(['factcheck.checker_is_drafter']);
    expect(
      issuesOf(
        change('true_false', ['drafter'], { ai: { model: 'example-model-1', run: 'draft-7' } }),
      ),
    ).toEqual([]);
  });

  it('refuses fix with no notes (factcheck.notes_missing), and fix is not a pass', () => {
    const file = change('true_false', ['factCheck', 'result'], 'fix');
    expect(brief(issuesOf(file))).toEqual([
      { code: 'factcheck.not_pass', severity: 'pending', path: ['factCheck', 'result'] },
      { code: 'factcheck.notes_missing', severity: 'error', path: ['factCheck', 'notes'] },
    ]);
    const blank = changed(file, ['factCheck', 'notes'], '   ');
    expect(codesOf(blank)).toContain('factcheck.notes_missing');
  });

  it('a question with no record is pending (factcheck.missing)', () => {
    const issues = issuesOf(change('true_false', ['factCheck'], undefined));
    expect(brief(issues)).toEqual([
      { code: 'factcheck.missing', severity: 'pending', path: ['factCheck'] },
    ]);
    expect(issues[0]?.rules).toEqual(['SAFE-07']);
    expect(levelOf(issues)).toBe('draft');
  });

  it('a fail is pending (factcheck.not_pass)', () => {
    const file = changed(
      change('true_false', ['factCheck', 'result'], 'fail'),
      ['factCheck', 'notes'],
      'The key is wrong.',
    );
    const issues = issuesOf(file);
    expect(brief(issues)).toEqual([
      { code: 'factcheck.not_pass', severity: 'pending', path: ['factCheck', 'result'] },
    ]);
    expect(levelOf(issues)).toBe('draft');
  });

  it('a player source missing from the record is pending (factcheck.source_unchecked)', () => {
    const file = change('true_false', ['sources', 1], {
      title: 'Another page',
      url: 'https://www.example.org/other',
    });
    const issues = issuesOf(file);
    expect(brief(issues)).toEqual([
      { code: 'factcheck.source_unchecked', severity: 'pending', path: ['sources', 1, 'url'] },
    ]);
    expect(issues[0]?.rules).toEqual(['FC-02']);
    // Byte-equal: a trailing slash is another url.
    expect(codesOf(change('true_false', ['sources', 0, 'url'], `${sourceUrl}/`))).toEqual([
      'factcheck.source_unchecked',
    ]);
  });

  it('a tier C player source is pending (factcheck.source_tier)', () => {
    const issues = issuesOf(change('true_false', ['factCheck', 'sources', 0, 'tier'], 'C'));
    expect(brief(issues)).toEqual([
      { code: 'factcheck.source_tier', severity: 'pending', path: ['sources', 0, 'url'] },
    ]);
    expect(issues[0]?.rules).toEqual(['EG-45']);
    expect(issuesOf(change('true_false', ['factCheck', 'sources', 0, 'tier'], 'B'))).toEqual([]);
    expect(codesOf(change('true_false', ['factCheck', 'sources', 0, 'tier'], 'D'))).toEqual([
      'schema.invalid_value',
    ]);
  });

  it('a wrong option not marked as checked is pending (factcheck.part_unchecked)', () => {
    const checked = [
      { part: 'key', source: 1 },
      { part: 'option:b', source: 1 },
      { part: 'option:d', source: 1 },
      { part: 'explanation', source: 1 },
    ];
    const issues = issuesOf(change('single_choice', ['factCheck', 'checked'], checked));
    expect(brief(issues)).toEqual([
      { code: 'factcheck.part_unchecked', severity: 'pending', path: ['factCheck', 'checked'] },
    ]);
    expect(issues[0]?.message).toContain('option:c');
    expect(issues[0]?.rules).toEqual(['FC-05', 'FC-10', 'FC-12']);
  });

  it('an ordering item, the key and the explanation must each be marked', () => {
    const file = change('ordering', ['factCheck', 'checked'], [{ part: 'item:earth', source: 1 }]);
    expect(issuesOf(file).map((issue) => /"([^"]+)"/.exec(issue.message)?.[1])).toEqual([
      'key',
      'item:mercury',
      'item:mars',
      'item:venus',
      'explanation',
    ]);
  });

  it('a checked entry that points past the record sources is schema.invalid_value', () => {
    expect(brief(issuesOf(change('true_false', ['factCheck', 'checked', 0, 'source'], 2)))).toEqual(
      [
        {
          code: 'schema.invalid_value',
          severity: 'error',
          path: ['factCheck', 'checked', 0, 'source'],
        },
      ],
    );
  });

  it('a record with no sources is refused once, and no checked entry is told "1 to 0"', () => {
    const issues = issuesOf(change('true_false', ['factCheck', 'sources'], []));
    expect(brief(issues)).toEqual([
      { code: 'schema.invalid_value', severity: 'error', path: ['factCheck', 'sources'] },
    ]);
    expect(issues.filter((issue) => issue.message.includes('1 to 0'))).toEqual([]);
  });

  it('a record source url that is not https is source.not_https', () => {
    expect(
      codesOf(change('true_false', ['factCheck', 'sources', 0, 'url'], 'ftp://example.org')),
    ).toContain('source.not_https');
  });

  // Review item 7: a record can't be dated after the day of the check.
  it('refuses a checkedOn after today (factcheck.date_in_future), naming the field and both dates', () => {
    const issues = issuesOf(change('true_false', ['factCheck', 'checkedOn'], '2026-12-02'));
    expect(brief(issues)).toEqual([
      { code: 'factcheck.date_in_future', severity: 'error', path: ['factCheck', 'checkedOn'] },
    ]);
    expect(issues[0]?.rules).toEqual(['SAFE-07', 'checklist §4']);
    expect(issues[0]?.message).toBe(
      "The record's checkedOn, 2026-12-02, is more than a day after today, 2026-11-30. Write the day the check was done.",
    );
  });

  it("refuses a source's openedOn after today, at that source", () => {
    const issues = issuesOf(
      change('true_false', ['factCheck', 'sources', 0, 'openedOn'], '2027-01-01'),
    );
    expect(brief(issues)).toEqual([
      {
        code: 'factcheck.date_in_future',
        severity: 'error',
        path: ['factCheck', 'sources', 0, 'openedOn'],
      },
    ]);
    expect(issues[0]?.rules).toEqual(['SAFE-07', 'checklist §4']);
    expect(issues[0]?.message).toBe(
      "This source's openedOn, 2027-01-01, is more than a day after today, 2026-11-30. Write the day the checker opened it.",
    );
  });

  it('takes today itself as a date of the check', () => {
    const today = changed(
      change('true_false', ['factCheck', 'checkedOn'], '2026-11-30'),
      ['factCheck', 'sources', 0, 'openedOn'],
      '2026-11-30',
    );
    expect(issuesOf(today)).toEqual([]);
  });

  it('takes tomorrow, the day it already is somewhere ahead of UTC, and refuses the day after (I3)', () => {
    const tomorrow = changed(
      change('true_false', ['factCheck', 'checkedOn'], '2026-12-01'),
      ['factCheck', 'sources', 0, 'openedOn'],
      '2026-12-01',
    );
    expect(issuesOf(tomorrow)).toEqual([]);
    const later = issuesOf(change('true_false', ['factCheck', 'checkedOn'], '2026-12-02'));
    expect(later.map((found) => found.code)).toEqual(['factcheck.date_in_future']);
  });

  it('reports a date in the future even when the triple does not parse', () => {
    const file = changed(
      change('true_false', ['factCheck', 'checkedOn'], '2026-12-25'),
      ['question', 'key'],
      {},
    );
    const result = validate(file);
    expect(result.file).toBeUndefined();
    expect(result.issues.map((found) => found.code)).toContain('factcheck.date_in_future');
  });
});

describe('checkBy (EG-53)', () => {
  const withCheckBy = (date: string) => issuesOf(change('true_false', ['checkBy'], date));

  it('is pending when the date is in the past or is today', () => {
    for (const date of ['2026-11-29', '2026-11-30']) {
      const issues = withCheckBy(date);
      expect(brief(issues)).toEqual([
        { code: 'time.check_by', severity: 'pending', path: ['checkBy'] },
      ]);
      expect(issues[0]?.rules).toEqual(['EG-53']);
    }
  });

  it('is pending 400 days ahead; 1 and 366 days ahead pass', () => {
    expect(codesOf(change('true_false', ['checkBy'], '2028-01-04'))).toEqual(['time.check_by']);
    expect(withCheckBy('2026-12-01')).toEqual([]);
    expect(withCheckBy('2027-12-01')).toEqual([]);
    expect(codesOf(change('true_false', ['checkBy'], '2027-12-02'))).toEqual(['time.check_by']);
  });
});

describe('lengths (EG-20), in code points', () => {
  const lengthIssues = (file: Draft) =>
    brief(issuesOf(file).filter((issue) => issue.code.startsWith('length.')));

  it('a 201-character prompt is an error; a 121-character one is a warning', () => {
    const over = issuesOf(change('single_choice', ['prompt'], 'x'.repeat(201)));
    expect(brief(over)).toEqual([
      { code: 'length.over_limit', severity: 'error', path: ['prompt'] },
    ]);
    expect(over[0]?.message).toContain('201');
    expect(over[0]?.message).toContain('200');
    expect(over[0]?.message).toContain('120');
    expect(lengthIssues(change('single_choice', ['prompt'], 'x'.repeat(121)))).toEqual([
      { code: 'length.over_aim', severity: 'warning', path: ['prompt'] },
    ]);
    expect(lengthIssues(change('single_choice', ['prompt'], 'x'.repeat(120)))).toEqual([]);
  });

  it('counts code points, not UTF-16 units', () => {
    expect(lengthIssues(change('single_choice', ['prompt'], '😀'.repeat(120)))).toEqual([]);
  });

  it('a true_false statement has its own limits: 160 and 100', () => {
    expect(lengthIssues(change('true_false', ['prompt'], 'x'.repeat(161)))).toEqual([
      { code: 'length.over_limit', severity: 'error', path: ['prompt'] },
    ]);
    expect(lengthIssues(change('true_false', ['prompt'], 'x'.repeat(101)))).toEqual([
      { code: 'length.over_aim', severity: 'warning', path: ['prompt'] },
    ]);
  });

  it('an option is held to 60 and 30, an item to 40 and 25', () => {
    const option = ['question', 'payload', 'options', 2, 'content'];
    expect(lengthIssues(change('single_choice', option, 'x'.repeat(61)))).toEqual([
      { code: 'length.over_limit', severity: 'error', path: option },
    ]);
    expect(lengthIssues(change('single_choice', option, 'x'.repeat(31)))).toEqual([
      { code: 'length.over_aim', severity: 'warning', path: option },
    ]);
    const item = ['question', 'payload', 'items', 1, 'content'];
    expect(lengthIssues(change('ordering', item, 'x'.repeat(41)))).toEqual([
      { code: 'length.over_limit', severity: 'error', path: item },
    ]);
    expect(lengthIssues(change('ordering', item, 'x'.repeat(26)))).toEqual([
      { code: 'length.over_aim', severity: 'warning', path: item },
    ]);
  });

  it("a typed answer's first accepted entry has a max of 40 and no aim", () => {
    const first = ['question', 'key', 'accepted', 0];
    expect(lengthIssues(change('type_answer', first, 'x'.repeat(41)))).toEqual([
      { code: 'length.over_limit', severity: 'error', path: first },
    ]);
    expect(lengthIssues(change('type_answer', first, 'x'.repeat(40)))).toEqual([]);
    // Only the first: the others are never shown as the answer.
    expect(
      lengthIssues(change('type_answer', ['question', 'key', 'accepted', 1], 'x'.repeat(41))),
    ).toEqual([]);
  });

  it('the explanation is held to 400 and 200', () => {
    expect(lengthIssues(change('true_false', ['explanation'], 'x'.repeat(401)))).toEqual([
      { code: 'length.over_limit', severity: 'error', path: ['explanation'] },
    ]);
    expect(lengthIssues(change('true_false', ['explanation'], 'x'.repeat(201)))).toEqual([
      { code: 'length.over_aim', severity: 'warning', path: ['explanation'] },
    ]);
  });

  it('alt text is held to 150 and 80, wherever the image is', () => {
    const alt = ['question', 'payload', 'options', 1, 'image', 'alt'];
    expect(lengthIssues(change('image_choice', alt, 'x'.repeat(151)))).toEqual([
      { code: 'length.over_limit', severity: 'error', path: alt },
    ]);
    const prompt = [
      paragraph('Which ocean is this?'),
      { type: 'image', assetId: 'map-1', alt: 'x'.repeat(81) },
    ];
    expect(lengthIssues(change('true_false', ['prompt'], prompt))).toEqual([
      { code: 'length.over_aim', severity: 'warning', path: ['prompt', 1, 'alt'] },
    ]);
  });

  it('counts what a player reads: the source of math and code counts nothing (item 5)', () => {
    const latex = String.raw`\sum_{k=1}^{n} k^{2} = \frac{n(n+1)(2n+1)}{6} \text{ for } n \geq 1`;
    expect(Array.from(latex)).toHaveLength(67);
    const option = ['question', 'payload', 'options', 2, 'content'];
    expect(lengthIssues(change('single_choice', option, [{ type: 'math', latex }]))).toEqual([]);

    const source = Array.from(
      { length: 8 },
      (_, line) => `print("this is step ${String(line)} of 8")`,
    );
    const prompt = [
      paragraph('What does this print?'),
      { type: 'code', language: 'python', source: source.join('\n') },
    ];
    expect(source.join('\n').length).toBeGreaterThan(200);
    expect(codesOf(change('single_choice', ['prompt'], prompt))).toEqual([]);
  });

  it('the prose beside math still counts', () => {
    const prompt = [paragraph('x'.repeat(201)), { type: 'math', latex: 'x' }];
    expect(lengthIssues(change('true_false', ['prompt'], prompt))).toEqual([
      { code: 'length.over_limit', severity: 'error', path: ['prompt'] },
    ]);
  });
});

describe('text warnings (ADR 0008)', () => {
  it('text.invisible_character: one warning per string, wherever the string is', () => {
    const cases: [BaseType, Path, unknown, Path][] = [
      [
        'single_choice',
        ['question', 'payload', 'options', 1, 'content'],
        'Ve\u200Bnu\u200Bs',
        ['question', 'payload', 'options', 1, 'content', 0, 'children', 0, 'text'],
      ],
      [
        'image_choice',
        ['question', 'payload', 'options', 2, 'image', 'alt'],
        'A white\u2060dragon',
        ['question', 'payload', 'options', 2, 'image', 'alt'],
      ],
      [
        'type_answer',
        ['question', 'key', 'rejected', 0],
        '\uFEFFAustria',
        ['question', 'key', 'rejected', 0],
      ],
      [
        'type_answer',
        ['question', 'key', 'accepted', 1],
        'Commonwealth\u200Bof Australia',
        ['question', 'key', 'accepted', 1],
      ],
    ];
    for (const [type, path, value, where] of cases) {
      const found = issuesOf(change(type, path, value)).filter(
        (issue) => issue.code === 'text.invisible_character',
      );
      expect(brief(found), where.join('.')).toEqual([
        { code: 'text.invisible_character', severity: 'warning', path: where },
      ]);
      expect(found[0]?.rules).toEqual(['ADR 0008']);
    }
  });

  it.each([
    ['200B', 'a zero-width space'],
    ['200D', 'a zero-width joiner'],
    ['00AD', 'a soft hyphen'],
    ['00A0', 'a no-break space'],
    ['2060', 'a word joiner'],
    ['FEFF', 'a zero-width no-break space'],
  ])('text.invisible_character: U+%s is %s, named in the message (item 6)', (code, name) => {
    const character = String.fromCodePoint(Number.parseInt(code, 16));
    const found = issuesOf(
      change('single_choice', ['explanation'], `Iron${character}oxide dust gives the colour.`),
    ).filter((issue) => issue.code === 'text.invisible_character');
    expect(brief(found)).toEqual([
      {
        code: 'text.invisible_character',
        severity: 'warning',
        path: ['explanation', 0, 'children', 0, 'text'],
      },
    ]);
    expect(found[0]?.message).toBe(
      `This text holds ${name} (U+${code}), which no one can see. Remove it.`,
    );
  });

  it.each([
    ['200C', 'a zero-width non-joiner'],
    ['2063', 'an invisible separator'],
    ['3164', 'a Hangul filler'],
    ['180E', 'a Mongolian vowel separator'],
    ['FE0F', 'a variation selector'],
    ['E0041', 'a tag character'],
    ['034F', 'a combining grapheme joiner'],
  ])(
    'text.invisible_character: U+%s, default-ignorable, is %s, named in the message (Fix B)',
    (code, name) => {
      const character = String.fromCodePoint(Number.parseInt(code, 16));
      const found = issuesOf(
        change('single_choice', ['explanation'], `Iron${character}oxide dust gives the colour.`),
      ).filter((issue) => issue.code.startsWith('text.'));
      expect(brief(found)).toEqual([
        {
          code: 'text.invisible_character',
          severity: 'warning',
          path: ['explanation', 0, 'children', 0, 'text'],
        },
      ]);
      expect(found[0]?.message).toBe(
        `This text holds ${name} (U+${code}), which no one can see. Remove it.`,
      );
    },
  );

  it('every default-ignorable code point warns, but a direction control, which is an error alone; U+00A0 warns too (Fix B)', () => {
    const strings: Record<string, string> = { '00A0': 'a\u00A0b' };
    for (let point = 0; point <= 0x10ffff; point += 1) {
      if (point >= 0xd800 && point <= 0xdfff) continue;
      const character = String.fromCodePoint(point);
      if (/\p{Default_Ignorable_Code_Point}/u.test(character)) {
        strings[point.toString(16).toUpperCase()] = `a${character}b`;
      }
    }
    const keys = Object.keys(strings);
    expect(keys.length).toBeGreaterThan(4000);
    const invisible = new Set(invisibleCharactersAnywhere(strings).map(({ path }) => path[0]));
    const bidi = new Set(bidiControls(strings).map(({ path }) => path[0]));
    expect(bidi.size).toBe(12);
    expect(
      keys.filter((key) => !invisible.has(key) && !bidi.has(key)),
      'unreported',
    ).toEqual([]);
    expect(
      keys.filter((key) => invisible.has(key) && bidi.has(key)),
      'both',
    ).toEqual([]);
  });

  it('text.replacement_character: a U+FFFD in content or a typed key is a warning that asks for the original (Fix B)', () => {
    const cases: [BaseType, Path, unknown, Path][] = [
      [
        'single_choice',
        ['explanation'],
        'Iron oxide dust gives the colo\uFFFDr.',
        ['explanation', 0, 'children', 0, 'text'],
      ],
      [
        'single_choice',
        ['question', 'payload', 'options', 1, 'content'],
        'Ven\uFFFDs',
        ['question', 'payload', 'options', 1, 'content', 0, 'children', 0, 'text'],
      ],
      [
        'type_answer',
        ['question', 'key', 'accepted', 1],
        'Commonwealth of Austral\uFFFDa',
        ['question', 'key', 'accepted', 1],
      ],
    ];
    for (const [type, path, value, where] of cases) {
      const found = issuesOf(change(type, path, value)).filter((issue) =>
        issue.code.startsWith('text.'),
      );
      expect(brief(found), where.join('.')).toEqual([
        { code: 'text.replacement_character', severity: 'warning', path: where },
      ]);
      expect(found[0]?.rules).toEqual([]);
      expect(found[0]?.message).toBe(
        'This text holds a replacement character (U+FFFD), which nearly always marks text damaged earlier, when it was copied or converted. Find the original character and write it instead.',
      );
    }
  });

  it('text.looks_like_markup: "**Mars**" in shorthand is a warning', () => {
    const option = ['question', 'payload', 'options', 0, 'content'];
    expect(brief(issuesOf(change('single_choice', option, '**Mars**')))).toEqual([
      { code: 'text.looks_like_markup', severity: 'warning', path: option },
    ]);
    for (const text of [
      '__Mars__',
      'the `Mars` rover',
      'a <b>bold</b> claim',
      'see [Mars](https://example.org)',
    ]) {
      expect(codesOf(change('true_false', ['explanation'], text)), text).toEqual([
        'text.looks_like_markup',
      ]);
    }
    expect(
      codesOf(change('true_false', ['explanation'], 'If x < 5 and y > 3, then 2 * 3 = 6.')),
    ).toEqual([]);
  });

  it('text.looks_like_markup reads shorthand only, never text already in blocks', () => {
    expect(
      issuesOf(change('single_choice', ['prompt'], [paragraph('Which is **Mars**?')])),
    ).toEqual([]);
  });
});

describe('text.bidi_control (item 6)', () => {
  const bidi = (file: Draft) =>
    issuesOf(file).filter((issue) => issue.code === 'text.bidi_control');
  const control = (code: string) => String.fromCodePoint(Number.parseInt(code, 16));

  it.each([
    ['061C', 'an Arabic letter mark'],
    ['200E', 'a left-to-right mark'],
    ['200F', 'a right-to-left mark'],
    ['202A', 'a left-to-right embedding'],
    ['202B', 'a right-to-left embedding'],
    ['202C', 'a pop directional formatting'],
    ['202D', 'a left-to-right override'],
    ['202E', 'a right-to-left override'],
    ['2066', 'a left-to-right isolate'],
    ['2067', 'a right-to-left isolate'],
    ['2068', 'a first strong isolate'],
    ['2069', 'a pop directional isolate'],
  ])('U+%s, %s, is an error that names the code point', (code, name) => {
    const found = bidi(change('single_choice', ['prompt'], `Which planet${control(code)} is red?`));
    expect(brief(found)).toEqual([
      { code: 'text.bidi_control', severity: 'error', path: ['prompt'] },
    ]);
    expect(found[0]?.rules).toEqual([]);
    expect(found[0]?.message).toBe(
      `This text holds ${name} (U+${code}), which can show text in an order other than the one it is stored in. Remove it.`,
    );
  });

  it('covers exactly the Unicode Bidi_Control property, each code point named', () => {
    const property: string[] = [];
    for (let point = 0; point <= 0x10ffff; point += 1) {
      if (point >= 0xd800 && point <= 0xdfff) continue;
      const character = String.fromCodePoint(point);
      if (/\p{Bidi_Control}/u.test(character)) property.push(character);
    }
    expect(property).toHaveLength(12);
    for (const character of property) {
      const [found, ...more] = bidi(change('true_false', ['explanation'], `a${character}b`));
      expect(more).toEqual([]);
      expect(found?.message).toMatch(/^This text holds an? [A-Za-z -]+ \(U\+[0-9A-F]{4}\),/u);
      expect(found?.message).not.toContain('a character (');
    }
  });

  it('checks every string in the file, as written: option ids, sources, the record and the key', () => {
    const rlo = control('202E');
    const cases: [BaseType, Path, string][] = [
      ['single_choice', ['question', 'payload', 'options', 1, 'id'], `b${rlo}`],
      ['single_choice', ['question', 'payload', 'options', 2, 'content'], `Jup${rlo}iter`],
      ['single_choice', ['sources', 0, 'title'], `Example${rlo} Publisher: the facts`],
      ['single_choice', ['factCheck', 'sources', 0, 'publisher'], `Example${rlo} Publisher`],
      ['single_choice', ['factCheck', 'sources', 0, 'quote'], `A sentence${rlo} from the page.`],
      ['image_choice', ['question', 'payload', 'options', 1, 'image', 'alt'], `A red${rlo} disc`],
      ['type_answer', ['question', 'key', 'accepted', 1], `Commonwealth of${rlo} Australia`],
      ['type_answer', ['examples', 'reject', 0], `Aus${rlo}tria`],
    ];
    for (const [type, path, value] of cases) {
      expect(brief(bidi(change(type, path, value))), path.join('.')).toEqual([
        { code: 'text.bidi_control', severity: 'error', path },
      ]);
    }
  });

  it('one issue per string, for its first control', () => {
    const found = bidi(
      change('true_false', ['explanation'], `a${control('2067')}b${control('202E')}c`),
    );
    expect(found.map((issue) => issue.message)).toEqual([
      'This text holds a right-to-left isolate (U+2067), which can show text in an order other than the one it is stored in. Remove it.',
    ]);
  });

  it("the file's id is refused by its own pattern first", () => {
    expect(
      codesOf(change('single_choice', ['id'], `example-red${control('202E')}-planet`)),
    ).toEqual(['schema.invalid_value']);
  });

  it('is reported when the triple does not parse', () => {
    const file = changed(
      change('single_choice', ['question', 'key', 'correctOptionId'], 'zz'),
      ['explanation'],
      `Iron${control('202E')} oxide.`,
    );
    expect(codesOf(file)).toEqual(['question.invalid', 'text.bidi_control']);
  });
});

describe('text.dated_wording (EG-55)', () => {
  const dated = (file: Draft) =>
    issuesOf(file).filter((issue) => issue.code === 'text.dated_wording');
  const span: Path = [0, 'children', 0, 'text'];

  it('the words are in contentPolicy', () => {
    expect(contentPolicy.datedWords).toEqual(['currently', 'recently', 'this year', 'so far']);
  });

  it.each<[string, BaseType, Path, string, Path, string]>([
    [
      'the prompt',
      'single_choice',
      ['prompt'],
      'Which planet is currently the brightest?',
      ['prompt', ...span],
      'currently',
    ],
    [
      'the explanation',
      'true_false',
      ['explanation'],
      'Recently, a probe measured it.',
      ['explanation', ...span],
      'Recently',
    ],
    [
      'an option',
      'single_choice',
      ['question', 'payload', 'options', 1, 'content'],
      'The largest this  year',
      ['question', 'payload', 'options', 1, 'content', ...span],
      'this  year',
    ],
    [
      'an item',
      'ordering',
      ['question', 'payload', 'items', 1, 'content'],
      'MERCURY, SO FAR',
      ['question', 'payload', 'items', 1, 'content', ...span],
      'SO FAR',
    ],
    [
      "an image option's alt text",
      'image_choice',
      ['question', 'payload', 'options', 1, 'image', 'alt'],
      'The flag Japan currently flies',
      ['question', 'payload', 'options', 1, 'image', 'alt'],
      'currently',
    ],
  ])('in %s, in any case', (_where, type, path, value, at, word) => {
    const found = dated(change(type, path, value));
    expect(brief(found)).toEqual([{ code: 'text.dated_wording', severity: 'warning', path: at }]);
    expect(found[0]?.rules).toEqual(['EG-55']);
    expect(found[0]?.message).toBe(
      `This text says "${word}", which dates it: a question is read years after it is written. Name the date, or reword it.`,
    );
  });

  it('whole words only', () => {
    for (const text of [
      'They ran concurrently.',
      'The yearbook of this yearly fair.',
      'It is also far away.',
      'This, year after year, it grew.',
      'Unrecently is not a word.',
    ]) {
      expect(dated(change('true_false', ['explanation'], text)), text).toEqual([]);
    }
  });

  it('never in math or code, whose source is not prose', () => {
    const explanation = [
      paragraph('See the code.'),
      { type: 'code', language: 'python', source: 'currently = 1' },
      { type: 'math', latex: String.raw`\text{so far}` },
    ];
    expect(dated(change('true_false', ['explanation'], explanation))).toEqual([]);
  });
});

describe('code blocks (EG-61)', () => {
  const codeIssues = (file: Draft) =>
    issuesOf(file).filter((issue) => issue.code === 'code.over_limit');
  const lines = (count: number, width = 10) =>
    Array.from({ length: count }, () => 'x'.repeat(width)).join('\n');
  const withCode = (source: string) =>
    change(
      'single_choice',
      ['prompt'],
      [paragraph('What does this print?'), { type: 'code', language: 'python', source }],
    );

  it('the limits are in contentPolicy', () => {
    expect(contentPolicy.code).toEqual({ maxLines: 12, maxLineLength: 40 });
  });

  it('13 lines is an error at the source, giving the count and the limit; 12 pass, with or without a final line feed', () => {
    const found = codeIssues(withCode(lines(13)));
    expect(brief(found)).toEqual([
      { code: 'code.over_limit', severity: 'error', path: ['prompt', 1, 'source'] },
    ]);
    expect(found[0]?.rules).toEqual(['EG-61']);
    expect(found[0]?.message).toBe('This code runs to 13 lines. Keep it to 12 or fewer.');
    expect(codeIssues(withCode(lines(12)))).toEqual([]);
    expect(codeIssues(withCode(`${lines(12)}\n`))).toEqual([]);
    expect(codeIssues(withCode(`${lines(12)}\n\n`))).toHaveLength(1);
  });

  // `validateBlocks` refuses a carriage return before this rule runs, so the rule is called as it
  // stands: it still reads every kind of line end.
  it.each([
    ['CR LF', '\r\n'],
    ['CR', '\r'],
  ])(
    'lines end in %s as well as LF: counted, and the end of line is not a character',
    (_name, end) => {
      const over = (source: string) =>
        codeOverLimit([
          {
            role: 'prompt',
            path: ['prompt'],
            blocks: [{ type: 'code', language: 'python', source }],
          },
        ]);
      expect(over(lines(13, 40).replaceAll('\n', end)).map((issue) => issue.message)).toEqual([
        'This code runs to 13 lines. Keep it to 12 or fewer.',
      ]);
      expect(over(`${lines(12, 40).replaceAll('\n', end)}${end}`)).toEqual([]);
    },
  );

  it('a line over 40 code points is an error naming the longest line; 40 pass', () => {
    const source = ['short', 'x'.repeat(41), 'y'.repeat(45), 'z'.repeat(45)].join('\n');
    const found = codeIssues(withCode(source));
    expect(brief(found)).toEqual([
      { code: 'code.over_limit', severity: 'error', path: ['prompt', 1, 'source'] },
    ]);
    expect(found[0]?.message).toBe(
      'The longest line of this code, line 3, runs to 45 characters. Keep every line to 40 or fewer.',
    );
    expect(codeIssues(withCode('x'.repeat(40)))).toEqual([]);
    expect(codeIssues(withCode('😀'.repeat(40)))).toEqual([]);
  });

  it('a block over both limits gets both; a block anywhere is checked', () => {
    expect(codeIssues(withCode(lines(13, 41))).map((issue) => issue.message)).toEqual([
      'This code runs to 13 lines. Keep it to 12 or fewer.',
      'The longest line of this code, line 1, runs to 41 characters. Keep every line to 40 or fewer.',
    ]);
    const code = { type: 'code', language: 'python', source: 'x'.repeat(41) };
    const option = ['question', 'payload', 'options', 1, 'content'];
    expect(brief(codeIssues(change('single_choice', option, [code])))).toEqual([
      { code: 'code.over_limit', severity: 'error', path: [...option, 0, 'source'] },
    ]);
    const explanation = [paragraph('Because:'), code];
    expect(brief(codeIssues(change('true_false', ['explanation'], explanation)))).toEqual([
      { code: 'code.over_limit', severity: 'error', path: ['explanation', 1, 'source'] },
    ]);
  });

  it('a code block names its language: content-blocks already requires one', () => {
    const prompt = [{ type: 'code', source: 'print(1)' }];
    expect(brief(issuesOf(change('single_choice', ['prompt'], prompt)))).toEqual([
      { code: 'blocks.missing_field', severity: 'error', path: ['prompt', 0, 'language'] },
    ]);
  });
});

describe('options and items (EG-25, EG-28, EG-30, EG-31)', () => {
  type Counted = 'single_choice' | 'image_choice' | 'ordering';

  /** A valid file of `type` with `count` options or items. */
  const withCount = (type: Counted, count: number): Draft => {
    const ids = Array.from({ length: count }, (_, index) => `e${String(index)}`);
    if (type === 'ordering') {
      const items = ids.map((id) => ({ id, content: `Item ${id}` }));
      // Stored in the order of the answer, the items would give it away: the engine refuses that.
      const order = [...ids].reverse();
      return changed(
        change(type, ['question', 'payload', 'items'], items),
        ['question', 'key', 'order'],
        order,
      );
    }
    const options = ids.map((id) =>
      type === 'image_choice'
        ? { id, image: { type: 'image', assetId: `asset-${id}`, alt: `Picture ${id}` } }
        : { id, content: `Planet ${id}` },
    );
    return changed(
      change(type, ['question', 'payload', 'options'], options),
      ['question', 'key', 'correctOptionId'],
      'e0',
    );
  };

  const option = ['question', 'payload', 'options', 3, 'content'];

  it.each([
    'All of the above',
    'none of the above.',
    'ALL OF THESE',
    'None of these!',
    'Both A and B',
    'both 1 and 3',
    'Both (a) and (c).',
  ])('"%s" is options.refers_to_others', (text) => {
    const found = issuesOf(change('single_choice', option, text)).filter(
      (issue) => issue.code === 'options.refers_to_others',
    );
    expect(brief(found)).toEqual([
      { code: 'options.refers_to_others', severity: 'error', path: option },
    ]);
    expect(found[0]?.rules).toEqual(['EG-25']);
  });

  it('the message names the option and says why', () => {
    const found = issuesOf(change('single_choice', option, 'All of the above')).filter(
      (issue) => issue.code === 'options.refers_to_others',
    );
    expect(found[0]?.message).toBe(
      'Option "d" ("All of the above") points at the other options, which the app may shuffle. Write an answer that stands on its own.',
    );
  });

  it.each(['Both Paris and Rome', 'All of them', 'Above all', 'None', 'Both AB and C', 'Neither'])(
    '"%s" is fine',
    (text) => {
      expect(codesOf(change('single_choice', option, text))).toEqual([]);
    },
  );

  it('the counts are in contentPolicy', () => {
    expect(contentPolicy.optionCounts).toEqual({
      single_choice: { min: 3, max: 4, rule: 'EG-28' },
      image_choice: { min: 2, max: 4, rule: 'EG-30' },
      ordering: { min: 3, max: 6, rule: 'EG-31' },
    });
    expect(contentPolicy.orderingItems).toBe(4);
  });

  it('a single_choice with 2 options is options.count (EG-28)', () => {
    const found = issuesOf(withCount('single_choice', 2)).filter(
      (issue) => issue.code === 'options.count',
    );
    expect(brief(found)).toEqual([
      { code: 'options.count', severity: 'error', path: ['question', 'payload', 'options'] },
    ]);
    expect(found[0]?.rules).toEqual(['EG-28']);
    expect(found[0]?.message).toBe('This question has 2 options. Give it 3 or 4.');
  });

  it.each<[Counted, number[], number[]]>([
    ['single_choice', [2], [1, 5, 6, 7]],
    ['image_choice', [], [1, 5, 6, 7]],
    ['ordering', [], [1, 2, 7]],
  ])(
    '%s: options.count only where the engine allows the count, so no count is reported twice',
    (type, policyOnly, engineRefuses) => {
      for (let count = 1; count <= 7; count += 1) {
        const result = validate(withCount(type, count));
        const counted = result.issues.some((issue) => issue.code === 'options.count');
        expect(counted, `${type} ${String(count)}`).toBe(policyOnly.includes(count));
        // The engine refuses exactly these; every other count parses.
        expect(result.file === undefined, `${type} ${String(count)}`).toBe(
          engineRefuses.includes(count),
        );
      }
    },
  );

  it('an ordering of 3, 5 or 6 items warns unless it is hard; 4 never does (EG-31)', () => {
    for (const count of [3, 4, 5, 6]) {
      for (const difficulty of ['easy', 'medium', 'hard']) {
        const file = changed(withCount('ordering', count), ['difficulty'], difficulty);
        const found = issuesOf(file).filter((issue) => issue.code === 'ordering.not_four');
        const expected =
          count !== 4 && difficulty !== 'hard'
            ? [
                {
                  code: 'ordering.not_four',
                  severity: 'warning',
                  path: ['question', 'payload', 'items'],
                },
              ]
            : [];
        expect(brief(found), `${String(count)} ${difficulty}`).toEqual(expected);
      }
    }
    const [found] = issuesOf(withCount('ordering', 5)).filter(
      (issue) => issue.code === 'ordering.not_four',
    );
    expect(found?.rules).toEqual(['EG-31']);
    expect(found?.message).toBe(
      'This ordering has 5 items. Use 4 unless the question is meant to be hard: one misplaced item scores nothing.',
    );
  });
});

describe('asset.licence_unrecorded (addition B: EG-59, FC-13)', () => {
  const assetIssues = (file: Draft) =>
    issuesOf(file).filter((issue) => issue.code === 'asset.licence_unrecorded');

  it('an image block in the prompt makes the question a draft', () => {
    const prompt = [
      paragraph('Which ocean is shaded?'),
      { type: 'image', assetId: 'map-1', alt: 'A world map' },
    ];
    const issues = issuesOf(change('true_false', ['prompt'], prompt));
    expect(brief(issues)).toEqual([
      { code: 'asset.licence_unrecorded', severity: 'pending', path: ['prompt', 1] },
    ]);
    expect(issues[0]?.rules).toEqual(['EG-59', 'FC-13']);
    expect(issues[0]?.message).toContain('P4');
    expect(levelOf(issues)).toBe('draft');
  });

  it('an audio block in the explanation makes the question a draft', () => {
    const explanation = [
      paragraph('Hear the anthem.'),
      { type: 'audio', assetId: 'anthem-1', transcript: 'An instrumental anthem plays.' },
    ];
    const issues = issuesOf(change('true_false', ['explanation'], explanation));
    expect(brief(issues)).toEqual([
      { code: 'asset.licence_unrecorded', severity: 'pending', path: ['explanation', 1] },
    ]);
    expect(levelOf(issues)).toBe('draft');
  });

  it('an image_choice question is a draft, with one issue for all its images', () => {
    const issues = assetIssues(base('image_choice'));
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({ severity: 'pending', rules: ['EG-59', 'FC-13'] });
  });

  it('a question with no asset has none', () => {
    for (const type of ['single_choice', 'true_false', 'type_answer', 'ordering'] as const) {
      expect(assetIssues(base(type))).toEqual([]);
    }
  });
});

describe('shorthand', () => {
  it('shorthand and the full block form produce the same expanded file', () => {
    const shorthand = base('single_choice');
    const full = changed(
      changed(
        changed(shorthand, ['prompt'], [paragraph('Which planet is known as the Red Planet?')]),
        ['explanation'],
        [paragraph('Iron oxide dust on its surface gives the planet its colour.')],
      ),
      ['question', 'payload', 'options'],
      ['Mars', 'Venus', 'Jupiter', 'Saturn'].map((name, index) => ({
        id: 'abcd'[index],
        content: [paragraph(name)],
      })),
    );
    const fromShorthand = validate(shorthand).file;
    expect(fromShorthand).toBeDefined();
    expect(fromShorthand).toEqual(validate(full).file);
    expect(expand(shorthand)).toEqual(full);
  });

  it('returns a new object, leaves its input as it was, and never trims or reads Markdown', () => {
    const input = change('ordering', ['question', 'payload', 'items', 0, 'content'], '  *Earth*  ');
    const before = JSON.stringify(input);
    const expanded = expand(input);
    expect(expanded).not.toBe(input);
    expect(JSON.stringify(input)).toBe(before);
    const expected = [
      [['prompt'], [paragraph('Put these planets in order from the Sun, nearest first.')]],
      [['explanation'], [paragraph('Mercury orbits closest, then Venus, Earth and Mars.')]],
      ...['  *Earth*  ', 'Mercury', 'Mars', 'Venus'].map((text, index) => [
        ['question', 'payload', 'items', index, 'content'],
        [paragraph(text)],
      ]),
    ] as [Path, unknown][];
    expect(expanded).toEqual(
      expected.reduce((file, [path, value]) => changed(file, path, value), input),
    );
  });
});

describe('typeMap', () => {
  it('names the parts a record must check, per type', () => {
    const partsOf = (type: BaseType) => {
      const question = base(type).question as { type: BaseType; payload: unknown; key: unknown };
      return typeMap[type].checkedParts(question);
    };
    expect(partsOf('single_choice')).toEqual([
      'key',
      'option:b',
      'option:c',
      'option:d',
      'explanation',
    ]);
    expect(partsOf('image_choice')).toEqual(['key', 'option:b', 'option:c', 'explanation']);
    expect(partsOf('true_false')).toEqual(['key', 'explanation']);
    expect(partsOf('type_answer')).toEqual(['key', 'explanation']);
    expect(partsOf('ordering')).toEqual([
      'key',
      'item:earth',
      'item:mercury',
      'item:mars',
      'item:venus',
      'explanation',
    ]);
  });
});

describe('visibleText', () => {
  it('reads spans as rendered, joins list items and blocks with a space', () => {
    expect(
      visibleText([
        {
          type: 'paragraph',
          children: [
            { type: 'text', text: 'H' },
            { type: 'text', text: '2', marks: ['subscript'] },
            { type: 'text', text: 'O is ' },
            {
              type: 'link',
              href: 'https://example.org',
              children: [{ type: 'text', text: 'water' }],
            },
          ],
        },
        {
          type: 'list',
          ordered: false,
          items: [
            { children: [{ type: 'text', text: 'one' }] },
            { children: [{ type: 'text', text: 'two' }] },
          ],
        },
        { type: 'math', latex: 'x^2' },
        { type: 'image', assetId: 'img-1', alt: 'never read' },
        { type: 'code', language: 'python', source: 'print(1)' },
      ]),
    ).toBe('H2O is water one two x^2 print(1)');
  });
});

describe('proseText (item 5)', () => {
  it('reads as visibleText does, but math and code give nothing', () => {
    expect(
      proseText([
        { type: 'paragraph', children: [{ type: 'text', text: 'Solve' }] },
        { type: 'math', latex: 'x^2' },
        { type: 'code', language: 'python', source: 'print(1)' },
        { type: 'list', ordered: true, items: [{ children: [{ type: 'text', text: 'one' }] }] },
      ]),
    ).toBe('Solve one');
  });
});
