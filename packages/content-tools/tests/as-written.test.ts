import type { Question, QuestionType } from '@repo/quiz-engine';
import { describe, expect, it } from 'vitest';
import { buildEngineQuestion } from '../src/index.ts';
import type { AsWrittenQuestion } from '../src/index.ts';
import { common, fileOf, record, typedDraft } from './typed-draft.ts';
import type { Draft } from './typed-draft.ts';

// Review item 1: the question a file holds, as written, is not the engine's `Question`, for any
// type; only what `buildEngineQuestion` returns is. `pnpm typecheck` reads this file, so each
// `@ts-expect-error` below fails the build the day an as-written question assigns.

const drafts = {
  single_choice: {
    ...common,
    id: 'example-red-planet',
    question: {
      type: 'single_choice',
      payload: {
        options: [
          { id: 'a', content: 'Mars' },
          { id: 'b', content: 'Venus' },
          { id: 'c', content: 'Jupiter' },
        ],
      },
      key: { correctOptionId: 'a' },
    },
    factCheck: record(['key', 'option:b', 'option:c', 'explanation']),
  },
  true_false: {
    ...common,
    id: 'example-largest-ocean',
    question: { type: 'true_false', payload: {}, key: { value: true } },
    factCheck: record(['key', 'explanation']),
  },
  image_choice: {
    ...common,
    id: 'example-flag-nepal',
    question: {
      type: 'image_choice',
      payload: {
        options: [
          { id: 'a', image: { type: 'image', assetId: 'flag-np', alt: 'Two red pennants' } },
          { id: 'b', image: { type: 'image', assetId: 'flag-jp', alt: 'A red disc on white' } },
        ],
      },
      key: { correctOptionId: 'a' },
    },
    factCheck: record(['key', 'option:b', 'explanation']),
  },
  type_answer: typedDraft({ accepted: ['Australia'] }),
  ordering: {
    ...common,
    id: 'example-planets-from-sun',
    question: {
      type: 'ordering',
      payload: {
        items: [
          { id: 'earth', content: 'Earth' },
          { id: 'mercury', content: 'Mercury' },
          { id: 'venus', content: 'Venus' },
        ],
      },
      key: { order: ['mercury', 'venus', 'earth'] },
    },
    factCheck: record(['key', 'item:earth', 'item:mercury', 'item:venus', 'explanation']),
  },
} satisfies Record<QuestionType, Draft>;

type AsWritten<Type extends QuestionType> = Extract<AsWrittenQuestion, { type: Type }>;

/** The as-written question of a valid file of `type`. */
const asWritten = <Type extends QuestionType>(type: Type): AsWritten<Type> => {
  const { question } = fileOf(drafts[type]);
  if (question.type !== type) throw new Error(`expected a ${type} question`);
  return question as AsWritten<Type>;
};

/** Every array and object in `value` is frozen. */
const frozenThrough = (value: unknown): boolean =>
  typeof value !== 'object' ||
  value === null ||
  (Object.isFrozen(value) && Object.values(value).every(frozenThrough));

describe('the as-written question has a type of its own (review item 1)', () => {
  it("is not the engine's Question for any of the five types; the built question is", () => {
    // @ts-expect-error -- as written, a single_choice question is not the engine's Question
    const singleChoice: Question = asWritten('single_choice');
    // @ts-expect-error -- as written, a true_false question is not the engine's Question
    const trueFalse: Question = asWritten('true_false');
    // @ts-expect-error -- as written, an image_choice question is not the engine's Question
    const imageChoice: Question = asWritten('image_choice');
    // @ts-expect-error -- as written, a type_answer question is not the engine's Question
    const typeAnswer: Question = asWritten('type_answer');
    // @ts-expect-error -- as written, an ordering question is not the engine's Question
    const ordering: Question = asWritten('ordering');

    const built: Question[] = Object.values(drafts).map((draft) =>
      buildEngineQuestion(fileOf(draft)),
    );

    const asWrittenTypes = [singleChoice, trueFalse, imageChoice, typeAnswer, ordering].map(
      (question) => question.type,
    );
    expect(asWrittenTypes).toEqual(Object.keys(drafts));
    expect(built.map((question) => question.type)).toEqual(Object.keys(drafts));
  });

  it('is frozen all the way down, as its type says, for each type', () => {
    for (const [type, draft] of Object.entries(drafts)) {
      expect(frozenThrough(fileOf(draft)), type).toBe(true);
    }
  });

  it('is a frozen copy: the value given to validateQuestion stays as it was', () => {
    const prompt = [{ type: 'paragraph', children: [{ type: 'text', text: 'Which one is it?' }] }];
    const draft = { ...drafts.true_false, prompt };
    const file = fileOf(draft);
    expect(file.prompt).toEqual(prompt);
    expect(file.prompt).not.toBe(prompt);
    expect(Object.isFrozen(prompt)).toBe(false);
    expect(Object.isFrozen(prompt[0])).toBe(false);
  });
});
