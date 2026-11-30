import type { Block } from '@repo/content-blocks';
import type { QuestionType } from '@repo/quiz-engine';
import { setIn, valueAt } from './path.ts';
import type { Path } from './path.ts';
import { typeMap } from './types.ts';

// The build step only expands shorthand (format decision B). Content is never rewritten
// (ADR 0008 §3): text stays exactly as written.

/** What the build reads of a question file: where its content stands. */
export interface ContentHolder {
  readonly prompt: unknown;
  readonly explanation: unknown;
  readonly question: {
    readonly type: QuestionType;
    readonly payload: unknown;
    readonly key: unknown;
  };
}

/** A block list, or (`media`) a single image that is checked as a list of one. */
export type ContentRole = 'prompt' | 'explanation' | 'payload' | 'media';

export interface ContentPlace {
  /** From the root of the file. */
  readonly path: Path;
  readonly role: ContentRole;
}

/**
 * Every place content stands in a question file, in the order rules report them: the prompt, the
 * explanation, the payload's block lists, then the payload's single images.
 */
export const contentPlaces = (file: ContentHolder): ContentPlace[] => {
  const entry = typeMap[file.question.type];
  const inPayload = (path: Path): Path => ['question', 'payload', ...path];
  return [
    { path: ['prompt'], role: 'prompt' },
    { path: ['explanation'], role: 'explanation' },
    ...entry
      .blockLists(file.question)
      .map((path) => ({ path: inPayload(path), role: 'payload' as const })),
    ...entry
      .mediaPaths(file.question)
      .map((path) => ({ path: inPayload(path), role: 'media' as const })),
  ];
};

/** One paragraph holding `text` as written: never trimmed, never read as Markdown. */
const paragraphOf = (text: string): Block[] => [
  { type: 'paragraph', children: [{ type: 'text', text }] },
];

/** A file as `expandShorthand` returns it: its prompt and explanation are no longer text. */
export type Expanded<File extends ContentHolder> = Omit<File, 'prompt' | 'explanation'> & {
  prompt: Exclude<File['prompt'], string>;
  explanation: Exclude<File['explanation'], string>;
};

/**
 * The file with each string that stands where a block list belongs (the prompt, the explanation
 * and the payload's lists) turned into one paragraph. It returns a new object and leaves its
 * input as it was. It checks nothing: `validateQuestion` does.
 */
export const expandShorthand = <File extends ContentHolder>(file: File): Expanded<File> =>
  contentPlaces(file)
    .filter((place) => place.role !== 'media')
    .reduce<File>(
      (expanded, { path }) => {
        const value = valueAt(expanded, path);
        return typeof value === 'string' ? setIn(expanded, path, paragraphOf(value)) : expanded;
      },
      { ...file },
    ) as Expanded<File>; // every string at the prompt and the explanation was replaced above
