import type { Block } from '@repo/content-blocks';
import { mvpRegistry } from '@repo/quiz-engine';
import type { Question, QuestionType } from '@repo/quiz-engine';
import { setIn, valueAt } from './path.ts';
import type { Path } from './path.ts';
import type { QuestionFile } from './schemas.ts';
import { typeMap } from './types.ts';

// The build step only expands shorthand (format decision B) and writes a typed key's `maxTypos`
// (EG-33). Content is never rewritten (ADR 0008 §3): text stays exactly as written.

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

/**
 * The engine's question for a file that `validateQuestion` passed: the expanded triple and nothing
 * else. A typed key gets `maxTypos` as an own property, 0 unless the author set it, so a typed
 * answer forgives no typo by default and the engine's own default is never reached (EG-33). The
 * result is parsed with the engine's schema; a file that doesn't parse throws, as callers
 * validate first.
 */
export function buildEngineQuestion(file: QuestionFile): Question {
  const { type, payload, key } = expandShorthand(file).question;
  const triple =
    type === 'type_answer'
      ? { type, payload, key: { ...key, maxTypos: key.maxTypos ?? 0 } }
      : { type, payload, key };
  const parsed = mvpRegistry.questionSchema.safeParse(triple);
  if (!parsed.success) {
    throw new Error(
      `buildEngineQuestion: the question of "${file.id}" doesn't parse; validate the file first. ${parsed.error.message}`,
    );
  }
  return parsed.data;
}

/**
 * Throws unless `built` is a question as `buildEngineQuestion` returns it, with a typed key's
 * `maxTypos` as an own property. A rule that grades an unbuilt key would meet the engine's own
 * default typos instead of the author's 0 (EG-33), and judge a key no player meets.
 */
export function assertBuiltKey(built: Question): void {
  if (built.type === 'type_answer' && !Object.hasOwn(built.key, 'maxTypos')) {
    throw new Error(
      'assertBuiltKey: this typed key has no maxTypos of its own, so the engine would grade it with its own default. Pass the question buildEngineQuestion returns.',
    );
  }
}
