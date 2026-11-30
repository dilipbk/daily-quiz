import type { QuestionType } from '@repo/quiz-engine';
import type { Path } from './path.ts';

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

/** The path of one member of every entry in a payload list. */
const eachEntry =
  (list: 'options' | 'items', member: 'content' | 'image') =>
  (question: LooseQuestion): Path[] =>
    listOf(question.payload, list).map((_, index) => [list, index, member]);

const none = (): Path[] => [];

/** The key, then each wrong option, then the explanation. */
const choiceParts = (question: LooseQuestion): string[] => {
  const correct = fieldOf(question.key, 'correctOptionId');
  const wrong = idsOf(listOf(question.payload, 'options')).filter((id) => id !== correct);
  return ['key', ...wrong.map((id) => `option:${id}`), 'explanation'];
};

const keyAndExplanation = (): string[] => ['key', 'explanation'];

export const typeMap = Object.freeze({
  single_choice: {
    blockLists: eachEntry('options', 'content'),
    mediaPaths: none,
    checkedParts: choiceParts,
    lengthKind: 'option',
  },
  true_false: {
    blockLists: none,
    mediaPaths: none,
    checkedParts: keyAndExplanation,
    lengthKind: null,
  },
  image_choice: {
    blockLists: none,
    mediaPaths: eachEntry('options', 'image'),
    checkedParts: choiceParts,
    lengthKind: null,
  },
  type_answer: {
    blockLists: none,
    mediaPaths: none,
    checkedParts: keyAndExplanation,
    lengthKind: null,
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
  },
} satisfies Record<QuestionType, TypeEntry>);
