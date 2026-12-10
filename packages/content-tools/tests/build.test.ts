import { correct, gradeAnswer, incorrect, mvpRegistry, specMvpTunables } from '@repo/quiz-engine';
import type { Question } from '@repo/quiz-engine';
import { describe, expect, it } from 'vitest';
import { buildForRules } from '../src/build.ts';
import { buildEngineQuestion, levelOf } from '../src/index.ts';
import type { QuestionFile } from '../src/index.ts';
import { common, fileOf, issuesOf, record, typedDraft } from './typed-draft.ts';

// Done-when 4: a typed answer with no maxTypos forgives no typo (EG-33). The build writes the
// owner's default into every typed key, so the engine's own default is never reached.

// Node's and the browser's global; this package's tsconfig holds the types of neither.
declare const structuredClone: <Value>(value: Value) => Value;

type TypedQuestion = Extract<Question, { type: 'type_answer' }>;

const typed = (question: Question): TypedQuestion => {
  if (question.type !== 'type_answer') throw new Error('expected a type_answer question');
  return question;
};

/**
 * What `gradeAnswer` takes: any `{ type, payload, key }`, so no type here stops an as-written
 * question reaching it (review item 4). Since ENG-05 the contract refuses one on the wire; the
 * engine itself still grades a raw triple with its own default (ADR 0021 R6, ADR 0096).
 */
type Gradable = Parameters<typeof gradeAnswer>[1];

const grade = (question: Gradable, text: string) =>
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
    if (file.question.type !== 'type_answer') throw new Error('expected a type_answer question');
    expect(Object.hasOwn(file.question.key, 'maxTypos')).toBe(false);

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
    // gradeAnswer takes any { type, payload, key }: the contract refuses this key on the wire since
    // ENG-05 (ADR 0096), and the engine is left as it is (review item 4).
    expect(grade(file.question, 'Austria')).toEqual(correct());
  });

  // Measured on the engine on 2026-11-23 (ADR 0021, editorial-guidelines §7): one near-miss
  // against each setting, where "absent" in the file now builds as 0. EG-35 refuses a typo on
  // "George W. Bush", so that file has an error at 1 and 2 and is built as the rules build it.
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
      const question = buildForRules(fileOf(typedDraft({ accepted: [answer], maxTypos })));
      expect(grade(question, typedText).status, setting).toBe(grades[setting]);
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
          { id: 'c', content: 'Jupiter' },
        ],
      },
      key: { correctOptionId: 'a' },
    },
    factCheck: record(['key', 'option:b', 'option:c', 'explanation']),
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
          {
            id: 'c',
            content: [{ type: 'paragraph', children: [{ type: 'text', text: 'Jupiter' }] }],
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
});

// Review item 2: only the very file `validateQuestion` returned with no error builds. Pending
// issues and warnings are allowed, so a draft builds; anything else throws.

describe('buildEngineQuestion builds only a file that validated', () => {
  const validateFirst = /validate the file first/i;

  it("throws for a file with maxTypos 3, past EG-34's cap", () => {
    const draft = typedDraft({ accepted: ['Kilimanjaro'], maxTypos: 3 });
    expect(issuesOf(draft).filter((found) => found.severity === 'error')).toEqual([
      expect.objectContaining({ code: 'schema.invalid_value', rules: ['EG-34'] }),
    ]);
    expect(() => buildEngineQuestion(fileOf(draft))).toThrow(validateFirst);
  });

  it('throws for a hand-made object equal to an approved file', () => {
    const file = fileOf(typedDraft({ accepted: ['Australia'] }));
    const handMade = JSON.parse(JSON.stringify(file)) as QuestionFile;
    expect(handMade).toEqual(file);
    expect(() => buildEngineQuestion(handMade)).toThrow(validateFirst);
    expect(() => buildEngineQuestion({ ...file })).toThrow(validateFirst);
  });

  it('throws for a structuredClone of an approved file', () => {
    const file = fileOf(typedDraft({ accepted: ['Australia'] }));
    const clone = structuredClone(file);
    expect(clone).toEqual(file);
    expect(() => buildEngineQuestion(clone)).toThrow(validateFirst);
  });

  it('builds an approved file, with maxTypos 0 when the file omits it', () => {
    const file = fileOf(typedDraft({ accepted: ['Australia'] }));
    expect(typed(buildEngineQuestion(file)).key.maxTypos).toBe(0);
  });

  it('builds a draft: pending issues and warnings are allowed', () => {
    const draft = { ...typedDraft({ accepted: ['Australia'] }), factCheck: undefined };
    const issues = issuesOf(draft);
    expect(levelOf(issues)).toBe('draft');
    expect(typed(buildEngineQuestion(fileOf(draft))).key.maxTypos).toBe(0);
  });

  it('the approved file is frozen, so it cannot change after approval', () => {
    const file = fileOf(typedDraft({ accepted: ['Australia'] }));
    if (file.question.type !== 'type_answer') throw new Error('expected a type_answer question');
    const key: { maxTypos?: number } = file.question.key;
    expect(() => {
      key.maxTypos = 3;
    }).toThrow(TypeError);
    expect(typed(buildEngineQuestion(file)).key.maxTypos).toBe(0);
  });
});
