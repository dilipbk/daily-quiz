import { normalizeAnswerText, specMvpTunables } from '@repo/quiz-engine';
import type { QuestionType } from '@repo/quiz-engine';
import type { Block } from '@repo/content-blocks';
import type { Path } from './path.ts';
import { visibleText } from './text.ts';

// What the content rules need to know per question type, one entry per engine type. The map is
// checked against the engine's `QuestionType`, so a sixth type fails the build here until it has
// an entry (ADR 0020).

/**
 * A question as the map reads it. The map is also read before the engine has checked the payload,
 * so every member reads it defensively and skips what isn't there.
 */
export interface LooseQuestion {
  readonly payload: unknown;
  readonly key: unknown;
}

export interface TypeEntry {
  /** Paths, from the payload, of every block list: what shorthand expands and `validateBlocks` checks. */
  readonly blockLists: (question: LooseQuestion) => Path[];
  /** Paths, from the payload, of every single image: an `image_choice` option's. */
  readonly mediaPaths: (question: LooseQuestion) => Path[];
  /** Every part a fact-check record marks against a source (FC-05, FC-10, FC-12). */
  readonly checkedParts: (question: LooseQuestion) => string[];
  /** Which EG-20 limit the payload's block lists are held to, if any. */
  readonly lengthKind: 'option' | 'item' | null;
  /**
   * The options or items a reader tells apart, each with its id, the path of its content from the
   * payload and its blocks (an image is the one-block list `[image]`). Empty for the types that
   * have none.
   */
  readonly entries: (question: LooseQuestion) => Entry[];
  /** The text answers the question accepts: what an id must not give away (TX-10). */
  readonly answerTexts: (question: LooseQuestion) => string[];
  /**
   * The one answer a question has, as written: the first accepted entry, or the correct option's
   * visible text; the correct image as `asset:<id>`. `undefined` for a type with no single answer.
   * `comparableAnswer` is the form two questions are compared in.
   */
  readonly answerOf: (question: LooseQuestion) => string | undefined;
}

/** An option or item: its id (`undefined` before the engine has checked it), its path and blocks. */
export interface Entry {
  readonly id: string | undefined;
  readonly path: Path;
  readonly blocks: readonly unknown[];
}

const fieldOf = (value: unknown, name: string): unknown =>
  typeof value === 'object' && value !== null && Object.hasOwn(value, name)
    ? (value as Record<string, unknown>)[name]
    : undefined;

const listOf = (payload: unknown, name: 'options' | 'items'): unknown[] => {
  const list = fieldOf(payload, name);
  return Array.isArray(list) ? list : [];
};

const idsOf = (entries: readonly unknown[]): string[] =>
  entries.map((entry) => fieldOf(entry, 'id')).filter((id) => typeof id === 'string');

const idOf = (entry: unknown): string | undefined => {
  const id = fieldOf(entry, 'id');
  return typeof id === 'string' ? id : undefined;
};

/** The path of one member of every entry in a payload list. */
const eachEntry =
  (list: 'options' | 'items', member: 'content' | 'image') =>
  (question: LooseQuestion): Path[] =>
    listOf(question.payload, list).map((_, index) => [list, index, member]);

const none = (): Path[] => [];
const noEntries = (): Entry[] => [];
const noAnswers = (): string[] => [];

const blocksOf = (value: unknown): readonly unknown[] => (Array.isArray(value) ? value : []);

/** The block lists of `eachEntry(list, 'content')`, with their blocks. */
const contentEntries =
  (list: 'options' | 'items') =>
  (question: LooseQuestion): Entry[] =>
    listOf(question.payload, list).map((entry, index) => ({
      id: idOf(entry),
      path: [list, index, 'content'],
      blocks: blocksOf(fieldOf(entry, 'content')),
    }));

const imageEntries = (question: LooseQuestion): Entry[] =>
  listOf(question.payload, 'options').map((entry, index) => ({
    id: idOf(entry),
    path: ['options', index, 'image'],
    blocks: [fieldOf(entry, 'image')],
  }));

/** The text of the correct option of a `single_choice`. */
const correctOptionText = (question: LooseQuestion): string[] => {
  const correct = fieldOf(question.key, 'correctOptionId');
  return listOf(question.payload, 'options')
    .filter((option) => fieldOf(option, 'id') === correct)
    .map((option) => visibleText(blocksOf(fieldOf(option, 'content')) as Block[]));
};

/** The asset of the correct option of an `image_choice`, marked apart from any text. */
const correctImage = (question: LooseQuestion): string | undefined => {
  const correct = fieldOf(question.key, 'correctOptionId');
  const option = listOf(question.payload, 'options').find(
    (entry) => fieldOf(entry, 'id') === correct,
  );
  const assetId = fieldOf(fieldOf(option, 'image'), 'assetId');
  return typeof assetId === 'string' ? `asset:${assetId}` : undefined;
};

const acceptedAnswers = (question: LooseQuestion): string[] => {
  const accepted = fieldOf(question.key, 'accepted');
  return Array.isArray(accepted) ? accepted.filter((text) => typeof text === 'string') : [];
};

/** The key, then each wrong option, then the explanation. */
const choiceParts = (question: LooseQuestion): string[] => {
  const correct = fieldOf(question.key, 'correctOptionId');
  const wrong = idsOf(listOf(question.payload, 'options')).filter((id) => id !== correct);
  return ['key', ...wrong.map((id) => `option:${id}`), 'explanation'];
};

const keyAndExplanation = (): string[] => ['key', 'explanation'];

const noAnswer = (): undefined => undefined;

export const typeMap = Object.freeze({
  single_choice: {
    blockLists: eachEntry('options', 'content'),
    mediaPaths: none,
    checkedParts: choiceParts,
    lengthKind: 'option',
    entries: contentEntries('options'),
    answerTexts: correctOptionText,
    answerOf: (question) => correctOptionText(question)[0],
  },
  true_false: {
    blockLists: none,
    mediaPaths: none,
    checkedParts: keyAndExplanation,
    lengthKind: null,
    entries: noEntries,
    answerTexts: noAnswers,
    answerOf: noAnswer,
  },
  image_choice: {
    blockLists: none,
    mediaPaths: eachEntry('options', 'image'),
    checkedParts: choiceParts,
    lengthKind: null,
    entries: imageEntries,
    answerTexts: noAnswers,
    answerOf: correctImage,
  },
  type_answer: {
    blockLists: none,
    mediaPaths: none,
    checkedParts: keyAndExplanation,
    lengthKind: null,
    entries: noEntries,
    answerTexts: acceptedAnswers,
    answerOf: (question) => acceptedAnswers(question)[0],
  },
  ordering: {
    blockLists: eachEntry('items', 'content'),
    mediaPaths: none,
    checkedParts: (question) => [
      'key',
      ...idsOf(listOf(question.payload, 'items')).map((id) => `item:${id}`),
      'explanation',
    ],
    lengthKind: 'item',
    entries: contentEntries('items'),
    answerTexts: noAnswers,
    answerOf: noAnswer,
  },
} satisfies Record<QuestionType, TypeEntry>);

/** A question in its file's locale: what `comparableAnswer` reads. */
export interface AnswerSource {
  readonly locale: string;
  readonly question: LooseQuestion & { readonly type: QuestionType };
}

/**
 * A question's answer in the form two questions are compared in (`bank.same_answer`,
 * `quiz.shared_answer`, `daily.shared_answer`): text normalized in the file's locale, so "France"
 * and "FRANCE", or "The Beatles" and "Beatles", are one answer. An image stays `asset:<id>`, which
 * no normalized text can equal, as normalizing drops every colon. `undefined` for a type with no
 * single answer, and for text that normalizes to nothing.
 */
export function comparableAnswer({ question, locale }: AnswerSource): string | undefined {
  const answer = typeMap[question.type].answerOf(question);
  if (answer === undefined || question.type === 'image_choice') return answer;
  const form = normalizeAnswerText(answer, locale, specMvpTunables.type_answer.articles);
  return form === '' ? undefined : form;
}

/** Two answers that compare equal, as a message shows them: once when written alike, else both. */
export const answersAsWritten = (here: string, there: string): string =>
  here === there ? `"${here}"` : `"${here}" here and "${there}" there`;
