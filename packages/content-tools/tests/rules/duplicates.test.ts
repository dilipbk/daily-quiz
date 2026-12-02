import { parseLocalDate } from '@repo/game-rules';
import { describe, expect, it } from 'vitest';
import { duplicateOptions, validateQuestion } from '../../src/index.ts';
import type { QuestionFile } from '../../src/index.ts';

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

const math = (latex: string) => [{ type: 'math', latex }];

/** The code, severity and path of each issue. */
const brief = (issues: readonly { code: string; severity: string; path: unknown[] }[]) =>
  issues.map(({ code, severity, path }) => ({ code, severity, path }));

describe('duplicateOptions: an error when they are the same once case, spacing and invisible characters are set aside (item 4)', () => {
  it.each<[string, Entry, Entry]>([
    ['Paris / paris', 'Paris', 'paris'],
    ['Paris / "Paris "', 'Paris', 'Paris '],
    ['Paris / Pa\u200Bris', 'Paris', 'Pa\u200Bris'],
    ['NFC é / NFD é', 'Caf\u00E9', 'Cafe\u0301'],
    [
      'Cafe and a bold span of U+0301 / Café: NFC is applied after the spans are joined',
      runs({ text: 'Cafe' }, { text: '\u0301', marks: ['bold'] }),
      'Caf\u00E9',
    ],
    ['a run of spaces, a no-break space', 'New  York', 'New\u00A0York'],
    ['Straße / STRASSE, folded with no locale', 'Straße', 'STRASSE'],
    ['bold Mars / plain Mars', runs({ text: 'Mars', marks: ['bold'] }), 'Mars'],
    [
      '10² by mark, twice',
      runs({ text: '10' }, { text: '2', marks: ['superscript'] }),
      runs({ text: '10' }, { text: '2', marks: ['superscript', 'italic'] }),
    ],
    ['math with white space collapsed', math('a  +\n b'), math(' a + b ')],
  ])('%s', (_name, first, second) => {
    const found = duplicates(choice([first, second, 'Jupiter']));
    expect(brief(found)).toEqual([
      { code: 'options.duplicate', severity: 'error', path: optionPath(1) },
    ]);
    expect(found[0]?.rules).toEqual([]);
  });

  it.each([
    ['200B', '\u200B'],
    ['200C', '\u200C'],
    ['200D', '\u200D'],
    ['2060', '\u2060'],
    ['FEFF', '\uFEFF'],
  ])('removes the zero-width character U+%s', (_code, character) => {
    expect(brief(duplicates(choice(['Mars', `Ma${character}rs`, 'Venus'])))).toEqual([
      { code: 'options.duplicate', severity: 'error', path: optionPath(1) },
    ]);
  });

  it.each([
    ['FE0F', 'a variation selector'],
    ['2063', 'an invisible separator'],
    ['3164', 'a Hangul filler'],
    ['180E', 'a Mongolian vowel separator'],
    ['E0041', 'a tag character'],
    ['00AD', 'a soft hyphen'],
    ['034F', 'a combining grapheme joiner'],
    ['FFA0', 'a halfwidth Hangul filler'],
    ['E0100', 'a variation selector beyond the BMP'],
  ])(
    '"Alpha" and "Alpha" with U+%s, %s, are a duplicate: every default-ignorable code point is set aside (Fix B)',
    (code) => {
      const character = String.fromCodePoint(Number.parseInt(code, 16));
      expect(brief(duplicates(choice(['Alpha', `Alpha${character}`, 'Beta'])))).toEqual([
        { code: 'options.duplicate', severity: 'error', path: optionPath(1) },
      ]);
    },
  );

  it('names both options by id and shows each as written', () => {
    expect(duplicates(choice(['Paris', 'Paris ', 'Lyon']))[0]?.message).toBe(
      'Option "b" ("Paris ") reads the same as option "a" ("Paris"): they differ at most in case, spacing or characters no one can see. Change one of them.',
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
      'Item "i1" ("mars") reads the same as item "i0" ("Mars"): they differ at most in case, spacing or characters no one can see. Change one of them.',
    );
  });

  it('names the earlier entry for a third copy, one issue each', () => {
    const found = duplicates(choice(['Mars', 'Venus', 'mars', 'MARS']));
    expect(found.map((issue) => issue.path)).toEqual([optionPath(2), optionPath(3)]);
    expect(found.map((issue) => issue.message)).toEqual([
      'Option "c" ("mars") reads the same as option "a" ("Mars"): they differ at most in case, spacing or characters no one can see. Change one of them.',
      'Option "d" ("MARS") reads the same as option "a" ("Mars"): they differ at most in case, spacing or characters no one can see. Change one of them.',
    ]);
  });
});

describe('duplicateOptions: a warning when they are alike only once normalized (item 4)', () => {
  it.each<[string, Entry, Entry]>([
    ['x / \u2212x', 'x', '\u2212x'],
    ["its / it's", 'its', "it's"],
    ['? / !', '?', '!'],
    ['Mars / Mars.', 'Mars', 'Mars.'],
    ['The Mars / Mars', 'The Mars', 'Mars'],
    ['Bogotá / Bogota', 'Bogotá', 'Bogota'],
    [
      'Kır / Kir: a warning only, as the dotless ı stays its own letter and is no error',
      'K\u0131r',
      'Kir',
    ],
    ['A / A\u2212, the trailing minus', 'A', 'A\u2212'],
    ['x² / x2', 'x²', 'x2'],
    ['10² by mark / 102', runs({ text: '10' }, { text: '2', marks: ['superscript'] }), '102'],
    [
      'H₂O by mark / H₂O in Unicode',
      runs({ text: 'H' }, { text: '2', marks: ['subscript'] }, { text: 'O' }),
      'H₂O',
    ],
  ])('%s', (_name, first, second) => {
    const found = duplicates(choice([first, second, 'Jupiter']));
    expect(brief(found)).toEqual([
      { code: 'options.near_duplicate', severity: 'warning', path: optionPath(1) },
    ]);
    expect(found[0]?.rules).toEqual([]);
  });

  it('a paragraph and a quote of the same words are alike once normalized, whatever the block types', () => {
    const found = duplicates(
      choice(['Mars', [{ type: 'quote', children: [{ type: 'text', text: 'Mars' }] }], 'Venus']),
    );
    expect(brief(found)).toEqual([
      { code: 'options.near_duplicate', severity: 'warning', path: optionPath(1) },
    ]);
  });

  it('shows both as written and both normalized, and asks the reviewer to confirm', () => {
    expect(duplicates(choice(['x', '\u2212x', 'y']))[0]?.message).toBe(
      'Option "b" ("\u2212x") and option "a" ("x") are alike once normalized: "\u2212x" normalizes to "x", and "x" to "x". Confirm they are different answers, or change one of them.',
    );
    expect(duplicates(ordering(['Mars', 'Mars.', 'Venus', 'Earth']))[0]?.message).toBe(
      'Item "i1" ("Mars.") and item "i0" ("Mars") are alike once normalized: "Mars." normalizes to "mars", and "Mars" to "mars". Confirm they are different answers, or change one of them.',
    );
  });

  it('an option that is a duplicate is not also warned; the next one is', () => {
    const found = duplicates(choice(['Mars', 'mars', 'Mars.', 'Venus']));
    expect(brief(found)).toEqual([
      { code: 'options.duplicate', severity: 'error', path: optionPath(1) },
      { code: 'options.near_duplicate', severity: 'warning', path: optionPath(2) },
    ]);
  });

  it('A / A\u2212 / A- gives two warnings and no advice about a minus', () => {
    const found = duplicates(choice(['A', 'A\u2212', 'A-']));
    expect(brief(found)).toEqual([
      { code: 'options.near_duplicate', severity: 'warning', path: optionPath(1) },
      { code: 'options.near_duplicate', severity: 'warning', path: optionPath(2) },
    ]);
    expect(found.map((issue) => issue.message).join(' ')).not.toContain('minus');
  });
});

describe('duplicateOptions: nothing at all', () => {
  it.each<[string, Entry, Entry]>([
    ['\\infty / -\\infty as math', math('\\infty'), math('-\\infty')],
    ['\\Delta / \\delta as math: math keeps its case', math('\\Delta'), math('\\delta')],
    ['math x2 / text x2', math('x2'), 'x2'],
    ['C / C++', 'C', 'C++'],
    ['Mars / Venus', 'Mars', 'Venus'],
    ['5 / \u22125', '5', '\u22125'],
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

describe('validateQuestion runs the rule', () => {
  it('reports options.duplicate and options.near_duplicate for a valid file', () => {
    const { issues } = validateQuestion(choice(['Mars', 'mars', 'Mars.']), { today });
    expect(issues.map((issue) => issue.code).filter((code) => code.startsWith('options.'))).toEqual(
      ['options.duplicate', 'options.near_duplicate'],
    );
  });

  it('reports nothing for a file with distinct options', () => {
    const { issues } = validateQuestion(choice(['Mars', 'Venus', 'Jupiter']), { today });
    expect(issues.filter((issue) => issue.code.startsWith('options.'))).toEqual([]);
  });
});
