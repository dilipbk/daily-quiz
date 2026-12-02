import type { Block } from '@repo/content-blocks';
import { blockPath } from '../build.ts';
import type { Content } from '../build.ts';
import type { Issue } from '../issues.ts';
import type { Path } from '../path.ts';
import { contentPolicy } from '../policy.ts';
import type { QuestionFile } from '../schemas.ts';
import { blockStrings, codePointLength, escapeRegExp } from '../text.ts';

// The rules that read text character by character and word by word: characters no one can see
// and the replacement character (the PM's second review, fix B), controls that reorder text
// (review item 6), words that date a question (EG-55) and the size of code (EG-61).

/** A string and where it stands, from the file's root. */
interface Placed {
  readonly path: Path;
  readonly text: string;
}

/** Every string of the blocks in `contents` that `keep` accepts. */
const contentStrings = (
  contents: readonly Content[],
  keep: (block: Block) => boolean = () => true,
): Placed[] =>
  contents.flatMap((content) =>
    content.blocks.flatMap((block, index) =>
      keep(block)
        ? blockStrings(block).map(({ path, text }) => ({
            path: [...blockPath(content, index), ...path],
            text,
          }))
        : [],
    ),
  );

/** Every string in a value read from YAML, wherever it stands. */
function stringsIn(value: unknown, path: Path = []): Placed[] {
  if (typeof value === 'string') return [{ path, text: value }];
  if (Array.isArray(value)) {
    return value.flatMap((item: unknown, index) => stringsIn(item, [...path, index]));
  }
  if (typeof value === 'object' && value !== null) {
    return Object.entries(value).flatMap(([key, item]) => stringsIn(item, [...path, key]));
  }
  return [];
}

/** "U+00A0". */
const codePointOf = (character: string): string =>
  `U+${(character.codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(4, '0')}`;

/**
 * The first character `pattern` finds in `text`, as a message names it: "a soft hyphen (U+00AD)".
 */
function firstNamed(
  text: string,
  nameOf: (character: string) => string,
  pattern: RegExp,
): string | undefined {
  const found = pattern.exec(text)?.[0];
  return found === undefined ? undefined : `${nameOf(found)} (${codePointOf(found)})`;
}

const invisibleNames: Record<string, string> = {
  '\u00A0': 'a no-break space',
  '\u00AD': 'a soft hyphen',
  '\u034F': 'a combining grapheme joiner',
  '\u115F': 'a Hangul filler',
  '\u1160': 'a Hangul filler',
  '\u180E': 'a Mongolian vowel separator',
  '\u200B': 'a zero-width space',
  '\u200C': 'a zero-width non-joiner',
  '\u200D': 'a zero-width joiner',
  '\u2060': 'a word joiner',
  '\u2061': 'an invisible function application',
  '\u2062': 'an invisible times sign',
  '\u2063': 'an invisible separator',
  '\u2064': 'an invisible plus sign',
  '\u3164': 'a Hangul filler',
  '\uFEFF': 'a zero-width no-break space',
  '\uFFA0': 'a Hangul filler',
};

/** A variation selector or a tag character by its kind; any other unnamed one as "a character". */
const invisibleName = (character: string): string => {
  const named = invisibleNames[character];
  if (named !== undefined) return named;
  if (/\p{Variation_Selector}/u.test(character)) return 'a variation selector';
  const point = character.codePointAt(0) ?? 0;
  return point >= 0xe0000 && point <= 0xe007f ? 'a tag character' : 'a character';
};

/**
 * A no-break space, or any default-ignorable code point (one a renderer may show as nothing) but a
 * direction control, which `bidiControls` refuses: no character gets both issues.
 */
const INVISIBLE = /\u00A0|(?!\p{Bidi_Control})\p{Default_Ignorable_Code_Point}/u;

/** One warning per string that holds a character no one can see. */
const invisibleIn = (strings: readonly Placed[]): Issue[] =>
  strings.flatMap(({ path, text }) => {
    const named = firstNamed(text, invisibleName, INVISIBLE);
    if (named === undefined) return [];
    return [
      {
        code: 'text.invisible_character',
        severity: 'warning',
        rules: ['ADR 0008'],
        path,
        message: `This text holds ${named}, which no one can see. Remove it.`,
      },
    ];
  });

/** One warning per string that holds U+FFFD, which a lossy decoder writes for what it couldn't read. */
const replacementIn = (strings: readonly Placed[]): Issue[] =>
  strings.flatMap(({ path, text }) =>
    text.includes('\uFFFD')
      ? [
          {
            code: 'text.replacement_character',
            severity: 'warning',
            rules: [],
            path,
            message:
              'This text holds a replacement character (U+FFFD), which nearly always marks text damaged earlier, when it was copied or converted. Find the original character and write it instead.',
          },
        ]
      : [],
  );

/** Every string of content, and of a typed key, in a question file. */
function questionStrings(file: QuestionFile, contents: readonly Content[]): Placed[] {
  const strings = contentStrings(contents);
  const { question } = file;
  if (question.type === 'type_answer') {
    for (const list of ['accepted', 'rejected'] as const) {
      (question.key[list] ?? []).forEach((text, index) => {
        strings.push({ path: ['question', 'key', list, index], text });
      });
    }
  }
  return strings;
}

/** One warning per string of content or of a typed key that holds a character no one can see. */
export const invisibleCharacters = (file: QuestionFile, contents: readonly Content[]): Issue[] =>
  invisibleIn(questionStrings(file, contents));

/** One warning per string of content or of a typed key that holds U+FFFD (fix B). */
export const replacementCharacters = (file: QuestionFile, contents: readonly Content[]): Issue[] =>
  replacementIn(questionStrings(file, contents));

/**
 * One warning per string, anywhere in the file as written, that holds a character no one can see:
 * every string of a quiz, collection or daily set file, whose titles and descriptions players read.
 */
export const invisibleCharactersAnywhere = (value: unknown): Issue[] =>
  invisibleIn(stringsIn(value));

/** One warning per string, anywhere in the file as written, that holds U+FFFD (fix B). */
export const replacementCharactersAnywhere = (value: unknown): Issue[] =>
  replacementIn(stringsIn(value));

const bidiNames: Record<string, string> = {
  '\u061C': 'an Arabic letter mark',
  '\u200E': 'a left-to-right mark',
  '\u200F': 'a right-to-left mark',
  '\u202A': 'a left-to-right embedding',
  '\u202B': 'a right-to-left embedding',
  '\u202C': 'a pop directional formatting',
  '\u202D': 'a left-to-right override',
  '\u202E': 'a right-to-left override',
  '\u2066': 'a left-to-right isolate',
  '\u2067': 'a right-to-left isolate',
  '\u2068': 'a first strong isolate',
  '\u2069': 'a pop directional isolate',
};
/** The whole Unicode Bidi_Control property; a test holds `bidiNames` to it. */
const BIDI_CONTROL = /\p{Bidi_Control}/u;

/**
 * One error per string, anywhere in the file as written (ids, sources and the record too), that
 * holds a control able to show text in an order other than the one stored.
 */
export const bidiControls = (value: unknown): Issue[] =>
  stringsIn(value).flatMap(({ path, text }) => {
    const named = firstNamed(text, (found) => bidiNames[found] ?? 'a character', BIDI_CONTROL);
    if (named === undefined) return [];
    return [
      {
        code: 'text.bidi_control',
        severity: 'error',
        rules: [],
        path,
        message: `This text holds ${named}, which can show text in an order other than the one it is stored in. Remove it.`,
      },
    ];
  });

/** Any listed word, whole, in any case; a space in the list matches any run of white space. */
const DATED = new RegExp(
  `(?<![\\p{L}\\p{M}\\p{N}])(?:${contentPolicy.datedWords
    .map((words) => escapeRegExp(words).replace(/ /gu, '\\s+'))
    .join('|')})(?![\\p{L}\\p{M}\\p{N}])`,
  'iu',
);

const isProse = (block: Block): boolean => block.type !== 'math' && block.type !== 'code';

/** One warning per string of prose that dates the question (EG-55); math and code aren't prose. */
export const datedWording = (contents: readonly Content[]): Issue[] =>
  contentStrings(contents, isProse).flatMap(({ path, text }) => {
    const found = DATED.exec(text)?.[0];
    if (found === undefined) return [];
    return [
      {
        code: 'text.dated_wording',
        severity: 'warning',
        rules: ['EG-55'],
        path,
        message: `This text says "${found}", which dates it: a question is read years after it is written. Name the date, or reword it.`,
      },
    ];
  });

/** A code block over EG-61's lines, or with a line over its width: one error for each. */
export const codeOverLimit = (contents: readonly Content[]): Issue[] =>
  contents.flatMap((content) =>
    content.blocks.flatMap((block, index): Issue[] => {
      if (block.type !== 'code') return [];
      const { maxLines, maxLineLength } = contentPolicy.code;
      const path = [...blockPath(content, index), 'source'];
      const lines = block.source.split(/\r\n|\r|\n/u);
      // A final line end ends the last line; it starts none.
      if (lines.at(-1) === '') lines.pop();

      const issues: Issue[] = [];
      if (lines.length > maxLines) {
        issues.push({
          code: 'code.over_limit',
          severity: 'error',
          rules: ['EG-61'],
          path,
          message: `This code runs to ${String(lines.length)} lines. Keep it to ${String(maxLines)} or fewer.`,
        });
      }
      const widths = lines.map(codePointLength);
      const widest = widths.reduce((most, width) => Math.max(most, width), 0);
      if (widest > maxLineLength) {
        issues.push({
          code: 'code.over_limit',
          severity: 'error',
          rules: ['EG-61'],
          path,
          message: `The longest line of this code, line ${String(widths.indexOf(widest) + 1)}, runs to ${String(widest)} characters. Keep every line to ${String(maxLineLength)} or fewer.`,
        });
      }
      return issues;
    }),
  );
