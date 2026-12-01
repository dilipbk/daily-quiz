import type { Block, Inline } from '@repo/content-blocks';
import type { Path } from './path.ts';

/** A run of inlines as it renders: the spans side by side, a link's spans included. */
const inlineText = (inlines: readonly Inline[]): string =>
  inlines
    .map((inline) =>
      inline.type === 'text' ? inline.text : inline.children.map((span) => span.text).join(''),
    )
    .join('');

/** What one block gives a reader. Media gives nothing here: its alt text or transcript stands in. */
function blockText(block: Block): string {
  switch (block.type) {
    case 'paragraph':
    case 'quote':
      return inlineText(block.children);
    case 'list':
      return block.items.map((item) => inlineText(item.children)).join(' ');
    case 'math':
      return block.latex;
    case 'code':
      return block.source;
    case 'image':
    case 'audio':
      return '';
  }
}

/** Texts side by side, one space between them; an empty one adds nothing. */
const joined = (texts: readonly string[]): string => texts.filter((text) => text !== '').join(' ');

/**
 * The text a reader reads in a piece of content: "H" + subscript "2" + "O" reads "H2O", and math
 * and code give their source. Blocks are joined with one space, and a block with nothing to read
 * adds nothing.
 */
export const visibleText = (blocks: readonly Block[]): string => joined(blocks.map(blockText));

/**
 * The prose of a piece of content, which EG-20 counts: `visibleText` without math or code. LaTeX
 * source is not what a player reads, and a code block has a limit of its own (EG-61).
 */
export const proseText = (blocks: readonly Block[]): string =>
  joined(
    blocks.map((block) => (block.type === 'math' || block.type === 'code' ? '' : blockText(block))),
  );

/** Length in Unicode code points, the unit of every EG-20 limit. */
export const codePointLength = (text: string): number => Array.from(text).length;

/** One string of a block that a reader reads or hears, with its path from the block. */
export interface BlockString {
  readonly path: Path;
  readonly text: string;
}

const inlineStrings = (inlines: readonly Inline[], prefix: Path): BlockString[] =>
  inlines.flatMap((inline, index) =>
    inline.type === 'text'
      ? [{ path: [...prefix, index, 'text'], text: inline.text }]
      : inline.children.map((span, child) => ({
          path: [...prefix, index, 'children', child, 'text'],
          text: span.text,
        })),
  );

/** Every string of a block that a reader reads or hears: spans, LaTeX, code, alt text, transcript. */
export function blockStrings(block: Block): BlockString[] {
  switch (block.type) {
    case 'paragraph':
    case 'quote':
      return inlineStrings(block.children, ['children']);
    case 'list':
      return block.items.flatMap((item, index) =>
        inlineStrings(item.children, ['items', index, 'children']),
      );
    case 'math':
      return [{ path: ['latex'], text: block.latex }];
    case 'code':
      return [{ path: ['source'], text: block.source }];
    case 'image':
      return [{ path: ['alt'], text: block.alt }];
    case 'audio':
      return [{ path: ['transcript'], text: block.transcript }];
  }
}

/** One link of a block: where its `href` stands from the block, and the address. */
export interface BlockLink {
  readonly path: Path;
  readonly href: string;
}

const inlineLinks = (inlines: readonly Inline[], prefix: Path): BlockLink[] =>
  inlines.flatMap((inline, index) =>
    inline.type === 'link' ? [{ path: [...prefix, index, 'href'], href: inline.href }] : [],
  );

/** Every link a block shows. Only paragraphs, quotes and lists hold inlines, so only they hold links. */
export function blockLinks(block: Block): BlockLink[] {
  switch (block.type) {
    case 'paragraph':
    case 'quote':
      return inlineLinks(block.children, ['children']);
    case 'list':
      return block.items.flatMap((item, index) =>
        inlineLinks(item.children, ['items', index, 'children']),
      );
    case 'math':
    case 'code':
    case 'image':
    case 'audio':
      return [];
  }
}

/** A text as a regular expression matches it: its own characters, none of them special. */
export const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
