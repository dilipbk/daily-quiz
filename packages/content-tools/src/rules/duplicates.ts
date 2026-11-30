import type { Block, Inline } from '@repo/content-blocks';
import { normalizeAnswerText, specMvpTunables } from '@repo/quiz-engine';
import type { Issue } from '../issues.ts';
import type { QuestionFile } from '../schemas.ts';
import { visibleText } from '../text.ts';
import { typeMap } from '../types.ts';

// Two options that read the same once case, accents, spaces, punctuation and a leading article
// are ignored cannot be told apart by a player who types or reads them. Superscripts and
// subscripts survive that normalization as plain digits and letters, so "x²" and "x2" would
// collide; the script signature keeps them apart (ruling on question 1, addition A).

/** U+00B2, U+00B3, U+00B9 and U+2070 to U+207F. */
const UNICODE_SUPERSCRIPT = /[²³¹⁰-ⁿ]/u;
/** U+2080 to U+208E. */
const UNICODE_SUBSCRIPT = /[₀-₎]/u;

/** `S` or `s` for each code point of `text` that is superscript or subscript, by mark or by itself. */
const scriptsOf = (text: string, marks: readonly string[] = []): string =>
  Array.from(text)
    .map((character) => {
      if (marks.includes('superscript') || UNICODE_SUPERSCRIPT.test(character)) return 'S';
      if (marks.includes('subscript') || UNICODE_SUBSCRIPT.test(character)) return 's';
      return '';
    })
    .join('');

const inlineScripts = (inlines: readonly Inline[]): string =>
  inlines
    .map((inline) =>
      inline.type === 'text'
        ? scriptsOf(inline.text, inline.marks)
        : inline.children.map((span) => scriptsOf(span.text, span.marks)).join(''),
    )
    .join('');

function blockScripts(block: Block): string {
  switch (block.type) {
    case 'paragraph':
    case 'quote':
      return inlineScripts(block.children);
    case 'list':
      return block.items.map((item) => inlineScripts(item.children)).join('');
    case 'math':
      return scriptsOf(block.latex);
    case 'code':
      return scriptsOf(block.source);
    case 'image':
    case 'audio':
      return '';
  }
}

/**
 * What the normalized text can't tell apart: each block's type, an image's or clip's `assetId`, and
 * every superscript or subscript character, as `S` or `s`, in order.
 */
export const scriptSignature = (blocks: readonly Block[]): string =>
  JSON.stringify(
    blocks.map((block) => [
      block.type,
      block.type === 'image' || block.type === 'audio' ? block.assetId : '',
      blockScripts(block),
    ]),
  );

/** A hyphen, a dash or the minus sign at the end of a text, as in "A−". */
const TRAILING_DASH = /\s*[-\u2010-\u2015\u2212]$/u;

/**
 * When two texts differ only by a trailing dash or minus ("A" and "A−"), the text without it: the
 * known false positive of normalization (addition A), which the author writes out as "A minus".
 */
function trailingMinusBase(one: string, other: string): string | undefined {
  const bare = (text: string) => text.trim().replace(TRAILING_DASH, '');
  const base = bare(one);
  return one.trim() !== other.trim() && base === bare(other) && base !== '' ? base : undefined;
}

interface Seen {
  readonly id: string;
  readonly written: string;
}

/** One option or item per key; a later one that matches an earlier one is refused. */
export function duplicateOptions(file: QuestionFile): Issue[] {
  const { question } = file;
  const word = question.type === 'ordering' ? 'item' : 'option';
  const Word = question.type === 'ordering' ? 'Item' : 'Option';
  const seen = new Map<string, Seen>();
  const issues: Issue[] = [];

  typeMap[question.type].entries(question).forEach(({ id = '', path, blocks }, index) => {
    const written = visibleText(blocks as Block[]);
    const form = normalizeAnswerText(written, file.locale, specMvpTunables.type_answer.articles);
    const key = JSON.stringify([form, scriptSignature(blocks as Block[])]);
    const first = seen.get(key);
    if (first === undefined) {
      seen.set(key, { id, written });
      return;
    }
    const minus = trailingMinusBase(written, first.written);
    const message =
      written === '' && first.written === ''
        ? `${Word} "${id}" shows the same media as ${word} "${first.id}". Change one of them.`
        : `${Word} "${id}" ("${written}") reads the same as ${word} "${first.id}" ("${first.written}"): both normalize to "${form}". Change one of them.` +
          (minus === undefined ? '' : ` For a trailing minus, write "${minus} minus".`);
    issues.push({
      code: 'options.duplicate',
      severity: 'error',
      rules: [],
      path: ['question', 'payload', word === 'item' ? 'items' : 'options', index, ...path.slice(2)],
      message,
    });
  });
  return issues;
}
