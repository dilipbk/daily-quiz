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

/** One piece of content that passed `validateBlocks`. */
export interface Content extends ContentPlace {
  readonly blocks: Block[];
}

/** Where a block of `content` stands: a single image is the place itself. */
export const blockPath = (content: Content, index: number): Path =>
  content.role === 'media' ? content.path : [...content.path, index];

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

// Only a validated file builds (review item 2). `validateQuestion` approves the frozen file it
// returns when it found no error, and `buildEngineQuestion` builds nothing else: not a copy, not a
// file with an error. A WeakSet, so an approved file is let go with the caller's last reference.
const validated = new WeakSet<QuestionFile>();

/**
 * For `validateQuestion` alone: `file`, frozen and with no error, may build. Neither entry point
 * exports it, so no caller can approve a file of its own.
 */
export function approveForBuild(file: QuestionFile): void {
  validated.add(file);
}

/**
 * The engine's question for a file whose triple parses, whatever its other issues: the expanded
 * triple and nothing else. A typed key gets `maxTypos` as an own property, 0 unless the author set
 * it, so a typed answer forgives no typo by default and the engine's own default is never reached
 * (EG-33). The rules that grade a key (the typed rules and lint (a)) build with it, as they check
 * files that may still have errors. Neither entry point exports it: `buildEngineQuestion` is the
 * build the package offers. A triple that doesn't parse throws.
 */
export function buildForRules(file: QuestionFile): Question {
  const { type, payload, key } = expandShorthand(file).question;
  const triple =
    type === 'type_answer'
      ? { type, payload, key: { ...key, maxTypos: key.maxTypos ?? 0 } }
      : { type, payload, key };
  const parsed = mvpRegistry.questionSchema.safeParse(triple);
  if (!parsed.success) {
    throw new Error(
      `buildForRules: the question built from "${file.id}" doesn't parse as the engine's question. ${parsed.error.message}`,
    );
  }
  return parsed.data;
}

/**
 * The engine's question for a file `validateQuestion` returned with no error. Pending issues and
 * warnings are allowed, so a draft builds, as an editor's preview needs. Any other object throws,
 * even one equal to such a file: validate the file first, and pass the very file
 * `validateQuestion` returns. The result is built as `buildForRules` builds it, with a typed key's
 * `maxTypos` written.
 *
 * Building is not approval. An import or a publish (BE-04, CMS-01) must also check that the
 * file's level is `ready` in `validateBank`'s report: a draft builds, and the approval covers the
 * file's own rules only, so errors `validateBank` adds across files, such as `id.duplicate`, don't
 * withdraw it (P11).
 */
export function buildEngineQuestion(file: QuestionFile): Question {
  if (!validated.has(file)) {
    throw new Error(
      `buildEngineQuestion: "${file.id}" is not a file that validateQuestion returned with no error. Validate the file first, fix the errors validateQuestion reports, and pass the file it returns: a copy doesn't build.`,
    );
  }
  return buildForRules(file);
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
