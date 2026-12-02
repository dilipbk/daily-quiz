import type { Block, Inline } from '@repo/content-blocks';
import { normalizeAnswerText, specMvpTunables } from '@repo/quiz-engine';
import type { Issue } from '../issues.ts';
import type { QuestionFile } from '../schemas.ts';
import { visibleText } from '../text.ts';
import { typeMap } from '../types.ts';

// Two options (or items) are duplicates, an error, when they read the same once these are set
// aside: the Unicode form (NFC), runs of white space, every default-ignorable code point
// (zero-width characters, variation selectors, tags, fillers; the PM's second review, fix B), and
// case folded with no locale (review item 4, the PM's ruling). Bold and italic don't count; a
// superscript or a subscript does, as it would written in Unicode ("10²" is not "102"). Math and
// code compare by their source with white space collapsed, media by asset id. Options alike only
// under the engine's normalization ("x" and "−x", "its" and "it's") may still be two answers: that
// is a warning, for the reviewer to confirm. Math and code never get it.

/** Every character Unicode says a renderer may show as nothing at all. */
const IGNORABLE = /\p{Default_Ignorable_Code_Point}/gu;
const WHITE_SPACE = /\s+/gu;
const SPACE = /\s/u;

/**
 * Put before each character of a superscript or subscript span. Blocks refuse control
 * characters, so no text holds these.
 */
const SCRIPT_TAGS = { superscript: '\u0001', subscript: '\u0002' } as const;

const collapseSpace = (text: string): string => text.replace(WHITE_SPACE, ' ').trim();

/**
 * Case with no locale: lower, upper, lower folds "ß" with "SS"; a final sigma becomes "σ". A dotless
 * "ı" (U+0131) is its own letter: upper case would make it "I", so it is set aside from the fold.
 */
const foldCase = (text: string): string =>
  text
    .split('\u0131')
    .map((part) => part.toLowerCase().toUpperCase().toLowerCase().replace(/ς/gu, 'σ'))
    .join('\u0131');

/** One span without ignorable characters, composed and folded, its characters tagged by script. */
function strictSpan(text: string, marks: readonly string[] = []): string {
  const folded = foldCase(text.replace(IGNORABLE, '').normalize('NFC')).normalize('NFC');
  const script = marks.includes('superscript')
    ? SCRIPT_TAGS.superscript
    : marks.includes('subscript')
      ? SCRIPT_TAGS.subscript
      : '';
  if (script === '') return folded;
  return Array.from(folded, (character) =>
    SPACE.test(character) ? character : `${script}${character}`,
  ).join('');
}

const strictInlines = (inlines: readonly Inline[]): string =>
  collapseSpace(
    inlines
      .flatMap((inline) => (inline.type === 'text' ? [inline] : inline.children))
      .map((span) => strictSpan(span.text, span.marks))
      .join('')
      // A mark on its own in a later span composes with the letter before it.
      .normalize('NFC'),
  );

/** What a block is, for the error: equal forms read the same. */
function strictForm(block: Block): unknown[] {
  switch (block.type) {
    case 'paragraph':
    case 'quote':
      return [block.type, strictInlines(block.children)];
    case 'list':
      return [block.type, block.items.map((item) => strictInlines(item.children))];
    case 'math':
      return [block.type, collapseSpace(block.latex)];
    case 'code':
      return [block.type, collapseSpace(block.source)];
    case 'image':
    case 'audio':
      return [block.type, block.assetId];
  }
}

/**
 * What an option is for the warning: its text as normalized by the engine, then its media, whatever
 * its block types. `undefined` for an option that holds math or code, which never gets the warning.
 */
function nearForm(blocks: readonly Block[], normalized: string): string | undefined {
  if (blocks.some((block) => block.type === 'math' || block.type === 'code')) return undefined;
  const media = blocks.flatMap((block) =>
    block.type === 'image' || block.type === 'audio' ? [block.assetId] : [],
  );
  return JSON.stringify([normalized, media]);
}

interface Seen {
  readonly id: string;
  readonly written: string;
  readonly normalized: string;
}

/**
 * One option or item per form. A later one that reads the same as an earlier one is an error
 * (`options.duplicate`); one alike only once normalized is a warning (`options.near_duplicate`).
 */
export function duplicateOptions(file: QuestionFile): Issue[] {
  const { question } = file;
  const word = question.type === 'ordering' ? 'item' : 'option';
  const Word = question.type === 'ordering' ? 'Item' : 'Option';
  const strictSeen = new Map<string, Seen>();
  const nearSeen = new Map<string, Seen>();
  const issues: Issue[] = [];

  typeMap[question.type].entries(question).forEach(({ id = '', path, blocks: loose }, index) => {
    const blocks = loose as readonly Block[];
    const written = visibleText(blocks);
    const normalized = normalizeAnswerText(
      written,
      file.locale,
      specMvpTunables.type_answer.articles,
    );
    const here: Seen = { id, written, normalized };
    const where = [
      'question',
      'payload',
      word === 'item' ? 'items' : 'options',
      index,
      ...path.slice(2),
    ];

    const strict = JSON.stringify(blocks.map(strictForm));
    const same = strictSeen.get(strict);
    if (same !== undefined) {
      issues.push({
        code: 'options.duplicate',
        severity: 'error',
        rules: [],
        path: where,
        message:
          written === '' && same.written === ''
            ? `${Word} "${id}" shows the same media as ${word} "${same.id}". Change one of them.`
            : `${Word} "${id}" ("${written}") reads the same as ${word} "${same.id}" ("${same.written}"): they differ at most in case, spacing or characters no one can see. Change one of them.`,
      });
      return;
    }
    strictSeen.set(strict, here);

    const near = nearForm(blocks, normalized);
    if (near === undefined) return;
    const alike = nearSeen.get(near);
    if (alike === undefined) {
      nearSeen.set(near, here);
      return;
    }
    issues.push({
      code: 'options.near_duplicate',
      severity: 'warning',
      rules: [],
      path: where,
      message: `${Word} "${id}" ("${written}") and ${word} "${alike.id}" ("${alike.written}") are alike once normalized: "${written}" normalizes to "${normalized}", and "${alike.written}" to "${alike.normalized}". Confirm they are different answers, or change one of them.`,
    });
  });
  return issues;
}
