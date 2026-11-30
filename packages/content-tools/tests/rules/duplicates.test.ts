import { parseLocalDate } from '@repo/game-rules';
import { describe, expect, it } from 'vitest';
import { duplicateOptions, validateQuestion } from '../../src/index.ts';
import type { QuestionFile } from '../../src/index.ts';
import { scriptSignature } from '../../src/rules/duplicates.ts';

// Each test starts from a valid file of one type and changes its options or items.

const today = parseLocalDate('2026-11-30');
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

const common = {
  locale: 'en',
  domain: 'science',
  topic: 'space',
  difficulty: 'easy',
  drafter: { person: 'example-drafter' },
  sources: [{ title: 'Example Publisher: the facts', url: sourceUrl }],
  explanation: 'Because the facts say so.',
};

const parts = (list: string[], prefix: 'option' | 'item') => [
  'key',
  ...list.map((id) => `${prefix}:${id}`),
  'explanation',
];

type Entry = string | unknown[];

/** A single_choice file whose options hold `contents`; the first is correct. */
const choice = (contents: Entry[]): Record<string, unknown> => {
  const ids = contents.map((_, index) => String.fromCharCode(97 + index));
  return {
    ...common,
    id: 'example-choice-0001',
    prompt: 'Which one is it?',
    question: {
      type: 'single_choice',
      payload: { options: contents.map((content, index) => ({ id: ids[index], content })) },
      key: { correctOptionId: 'a' },
    },
    factCheck: record(parts(ids.slice(1), 'option')),
  };
};

const ordering = (contents: Entry[]): Record<string, unknown> => {
  const ids = contents.map((_, index) => `i${String(index)}`);
  return {
    ...common,
    id: 'example-ordering-0001',
    prompt: 'Put these in order.',
    question: {
      type: 'ordering',
      payload: { items: contents.map((content, index) => ({ id: ids[index], content })) },
      key: { order: [...ids].reverse() },
    },
    factCheck: record(parts(ids, 'item')),
  };
};

const imageChoice = (images: { assetId: string; alt: string }[]): Record<string, unknown> => {
  const ids = images.map((_, index) => String.fromCharCode(97 + index));
  return {
    ...common,
    id: 'example-flags-0001',
    prompt: 'Which flag is it?',
    question: {
      type: 'image_choice',
      payload: {
        options: images.map((image, index) => ({
          id: ids[index],
          image: { type: 'image', ...image },
        })),
      },
      key: { correctOptionId: 'a' },
    },
    factCheck: record(parts(ids.slice(1), 'option')),
  };
};

const fileOf = (draft: unknown): QuestionFile => {
  const { file } = validateQuestion(draft, { today });
  if (file === undefined) throw new Error('the draft should parse');
  return file;
};

const duplicates = (draft: unknown) => duplicateOptions(fileOf(draft));

const runs = (...spans: { text: string; marks?: string[] }[]) => [
  { type: 'paragraph', children: spans.map((span) => ({ type: 'text', ...span })) },
];

const optionPath = (index: number) => ['question', 'payload', 'options', index, 'content'];

describe('duplicateOptions: refused (question 1, addition A)', () => {
  it.each<[string, Entry, Entry]>([
    ['Mars / mars', 'Mars', 'mars'],
    ['Mars / Mars.', 'Mars', 'Mars.'],
    ['The Mars / Mars', 'The Mars', 'Mars'],
    ['bold Mars / plain Mars', runs({ text: 'Mars', marks: ['bold'] }), 'Mars'],
    ['Café / Café', 'Café', 'Café'],
    ['Ma​rs / Mars', 'Ma​rs', 'Mars'],
    [
      'H₂O by mark / H₂O in Unicode',
      runs({ text: 'H' }, { text: '2', marks: ['subscript'] }, { text: 'O' }),
      'H₂O',
    ],
  ])('%s', (_name, first, second) => {
    const found = duplicates(choice([first, second, 'Jupiter']));
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({
      code: 'options.duplicate',
      severity: 'error',
      path: optionPath(1),
      rules: [],
    });
    expect(found[0]?.message).toContain('Option "b" (');
    expect(found[0]?.message).toContain(') reads the same as option "a" (');
    expect(found[0]?.message).not.toContain('minus');
  });

  it('names both options by id, shows each as written and the form they share', () => {
    expect(duplicates(choice(['Mars', 'mars', 'Jupiter']))[0]?.message).toBe(
      'Option "b" ("mars") reads the same as option "a" ("Mars"): both normalize to "mars". Change one of them.',
    );
  });

  it('image options with one assetId and two alt texts', () => {
    const found = duplicates(
      imageChoice([
        { assetId: 'flag-np', alt: 'Two stacked red pennants' },
        { assetId: 'flag-np', alt: 'A red double triangle' },
        { assetId: 'flag-bt', alt: 'A white dragon' },
      ]),
    );
    expect(found.map(({ code, path }) => ({ code, path }))).toEqual([
      { code: 'options.duplicate', path: ['question', 'payload', 'options', 1, 'image'] },
    ]);
    expect(found[0]?.message).toBe(
      'Option "b" shows the same media as option "a". Change one of them.',
    );
  });

  it('ordering items Mars / mars', () => {
    const found = duplicates(ordering(['Mars', 'mars', 'Venus', 'Earth']));
    expect(found.map(({ code, path }) => ({ code, path }))).toEqual([
      { code: 'options.duplicate', path: ['question', 'payload', 'items', 1, 'content'] },
    ]);
    expect(found[0]?.message).toBe(
      'Item "i1" ("mars") reads the same as item "i0" ("Mars"): both normalize to "mars". Change one of them.',
    );
  });

  it('names the earlier entry for a third copy, one issue each', () => {
    const found = duplicates(choice(['Mars', 'Venus', 'mars', 'MARS']));
    expect(found.map((issue) => issue.path)).toEqual([optionPath(2), optionPath(3)]);
    expect(found.map((issue) => issue.message)).toEqual([
      'Option "c" ("mars") reads the same as option "a" ("Mars"): both normalize to "mars". Change one of them.',
      'Option "d" ("MARS") reads the same as option "a" ("Mars"): both normalize to "mars". Change one of them.',
    ]);
  });
});

describe('duplicateOptions: clean twins', () => {
  it.each<[string, Entry, Entry]>([
    ['C / C++', 'C', 'C++'],
    ['Mars / Venus', 'Mars', 'Venus'],
    ['5 / −5', '5', '−5'],
    ['x² / x2', 'x²', 'x2'],
    ['10² / 102', runs({ text: '10' }, { text: '2', marks: ['superscript'] }), '102'],
    [
      'math block x^2 / text x2',
      [{ type: 'math', latex: 'x2' }],
      [{ type: 'paragraph', children: [{ type: 'text', text: 'x2' }] }],
    ],
  ])('%s', (_name, first, second) => {
    expect(duplicates(choice([first, second, 'Jupiter']))).toEqual([]);
  });

  it('image options with different assetIds', () => {
    expect(
      duplicates(
        imageChoice([
          { assetId: 'flag-np', alt: 'Same words' },
          { assetId: 'flag-bt', alt: 'Same words' },
        ]),
      ),
    ).toEqual([]);
  });
});

describe('duplicateOptions: the known case', () => {
  it('A / A− / A- is refused; the message shows both as written and says to write "A minus"', () => {
    const found = duplicates(choice(['A', 'A\u2212', 'A-']));
    expect(found.map((issue) => issue.path)).toEqual([optionPath(1), optionPath(2)]);
    for (const issue of found) {
      expect(issue).toMatchObject({ code: 'options.duplicate', severity: 'error', rules: [] });
    }
    expect(found.map((issue) => issue.message)).toEqual([
      'Option "b" ("A\u2212") reads the same as option "a" ("A"): both normalize to "a". Change one of them. For a trailing minus, write "A minus".',
      'Option "c" ("A-") reads the same as option "a" ("A"): both normalize to "a". Change one of them. For a trailing minus, write "A minus".',
    ]);
  });
});

describe('scriptSignature', () => {
  it('records block types, asset ids and each script character in order', () => {
    expect(
      scriptSignature([
        { type: 'paragraph', children: [{ type: 'text', text: 'x²y' }] },
        { type: 'image', assetId: 'pic', alt: 'a' },
        {
          type: 'paragraph',
          children: [
            { type: 'text', text: 'ab', marks: ['subscript'] },
            { type: 'text', text: '⁰', marks: ['bold'] },
          ],
        },
      ]),
    ).toBe(
      scriptSignature([
        { type: 'paragraph', children: [{ type: 'text', text: 'k³z' }] },
        { type: 'image', assetId: 'pic', alt: 'other' },
        {
          type: 'paragraph',
          children: [
            { type: 'text', text: 'cd', marks: ['subscript'] },
            { type: 'text', text: 'ⁱ' },
          ],
        },
      ]),
    );
  });
});

describe('validateQuestion runs the rule', () => {
  it('reports options.duplicate for a valid file with two equal options', () => {
    const { issues } = validateQuestion(choice(['Mars', 'mars', 'Venus']), { today });
    expect(issues.filter((issue) => issue.code === 'options.duplicate')).toHaveLength(1);
  });

  it('reports nothing for a file with distinct options', () => {
    const { issues } = validateQuestion(choice(['Mars', 'Venus', 'Jupiter']), { today });
    expect(issues.filter((issue) => issue.code === 'options.duplicate')).toEqual([]);
  });
});
