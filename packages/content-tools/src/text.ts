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

/**
 * The text a reader reads in a piece of content, as lengths measure it: "H" + subscript "2" + "O"
 * reads "H2O". Blocks are joined with one space, and a block with nothing to read adds nothing.
 */
export const visibleText = (blocks: readonly Block[]): string =>
  blocks
    .map(blockText)
    .filter((text) => text !== '')
    .join(' ');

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
