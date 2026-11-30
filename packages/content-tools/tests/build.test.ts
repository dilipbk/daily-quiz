import { correct, gradeAnswer, incorrect, mvpRegistry, specMvpTunables } from '@repo/quiz-engine';
import type { Question } from '@repo/quiz-engine';
import { describe, expect, it } from 'vitest';
import { buildEngineQuestion } from '../src/index.ts';
import type { QuestionFile } from '../src/index.ts';
import { common, fileOf, record, typedDraft } from './typed-draft.ts';

// Done-when 4: a typed answer with no maxTypos forgives no typo (EG-33). The build writes the
// owner's default into every typed key, so the engine's own default is never reached.

type TypedQuestion = Extract<Question, { type: 'type_answer' }>;

const typed = (question: Question): TypedQuestion => {
  if (question.type !== 'type_answer') throw new Error('expected a type_answer question');
  return question;
};

const grade = (question: Question, text: string) =>
  gradeAnswer(
    mvpRegistry,
    question,
    { type: 'type_answer', response: { text } },
    { locale: 'en', tunables: specMvpTunables },
  );

const built = (accepted: string[], maxTypos?: number) =>
  buildEngineQuestion(fileOf(typedDraft({ accepted, maxTypos })));

describe('buildEngineQuestion: maxTypos (EG-33)', () => {
  it('writes maxTypos 0 when the file omits it (EG-33)', () => {
    const file = fileOf(typedDraft({ accepted: ['Australia'] }));
    expect(Object.hasOwn(typed(file.question).key, 'maxTypos')).toBe(false);

    const { key } = typed(buildEngineQuestion(file));
    expect(Object.hasOwn(key, 'maxTypos')).toBe(true);
    expect(key.maxTypos).toBe(0);
  });

  it.each([0, 1, 2])('keeps the maxTypos the author set: %d', (maxTypos) => {
    expect(typed(built(['Kilimanjaro'], maxTypos)).key.maxTypos).toBe(maxTypos);
  });

  it("'Kilimanajro' is incorrect with no maxTypos and correct with maxTypos 1", () => {
    expect(grade(built(['Kilimanjaro']), 'Kilimanajro')).toEqual(incorrect());
    expect(grade(built(['Kilimanjaro'], 1), 'Kilimanajro')).toEqual(correct());
  });

  it("'Austria' is incorrect for 'Australia' (contrast: the raw engine key grades it correct)", () => {
    const file = fileOf(typedDraft({ accepted: ['Australia'] }));
    expect(grade(buildEngineQuestion(file), 'Austria')).toEqual(incorrect());
    // The same key as the file holds it, with no maxTypos: the engine's default forgives two.
    expect(grade(file.question, 'Austria')).toEqual(correct());
  });

  // Measured on the engine on 2026-11-23 (ADR 0021, editorial-guidelines §7): one near-miss
  // against each setting, where "absent" in the file now builds as 0.
  it.each<[string, string, Record<'absent' | '0' | '1' | '2', 'correct' | 'incorrect'>]>([
    ['Austria', 'Australia', { absent: 'incorrect', 0: 'incorrect', 1: 'incorrect', 2: 'correct' }],
    ['ethanol', 'methanol', { absent: 'incorrect', 0: 'incorrect', 1: 'correct', 2: 'correct' }],
    ['Manet', 'Monet', { absent: 'incorrect', 0: 'incorrect', 1: 'correct', 2: 'correct' }],
    [
      'George Bush',
      'George W. Bush',
      { absent: 'incorrect', 0: 'incorrect', 1: 'incorrect', 2: 'correct' },
    ],
  ])('%s for %s grades as measured at each maxTypos once built', (typedText, answer, grades) => {
    const settings = [
      ['absent', undefined],
      ['0', 0],
      ['1', 1],
      ['2', 2],
    ] as const;
    for (const [setting, maxTypos] of settings) {
      expect(grade(built([answer], maxTypos), typedText).status, setting).toBe(grades[setting]);
    }
  });
});

describe('buildEngineQuestion: the triple', () => {
  const choiceDraft = {
    ...common,
    id: 'example-red-planet',
    domain: 'science',
    topic: 'space',
    question: {
      type: 'single_choice',
      payload: {
        options: [
          { id: 'a', content: 'Mars' },
          { id: 'b', content: 'Venus' },
        ],
      },
      key: { correctOptionId: 'a' },
    },
    factCheck: record(['key', 'option:b', 'explanation']),
  };

  it('returns only type, payload and key, expanded, and leaves other keys as they are', () => {
    const file = fileOf(choiceDraft);
    const question = buildEngineQuestion(file);
    expect(Object.keys(question)).toEqual(['type', 'payload', 'key']);
    expect(question).toEqual({
      type: 'single_choice',
      payload: {
        options: [
          { id: 'a', content: [{ type: 'paragraph', children: [{ type: 'text', text: 'Mars' }] }] },
          {
            id: 'b',
            content: [{ type: 'paragraph', children: [{ type: 'text', text: 'Venus' }] }],
          },
        ],
      },
      key: { correctOptionId: 'a' },
    });
  });

  it('returns a new question and leaves the file as it was', () => {
    const file = fileOf(typedDraft({ accepted: ['Australia'] }));
    const before = JSON.stringify(file);
    const question = buildEngineQuestion(file);
    expect(question.key).not.toBe(file.question.key);
    expect(JSON.stringify(file)).toBe(before);
  });

  it('throws when the question does not parse: callers validate first', () => {
    const file = fileOf(typedDraft({ accepted: ['Australia'] }));
    const broken = {
      ...file,
      question: { ...file.question, key: { accepted: [] } },
    } as unknown as QuestionFile;
    expect(() => buildEngineQuestion(broken)).toThrow(Error);
  });
});
