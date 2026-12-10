import { publishedQuestionSchema, sessionQuestionSchema } from '@repo/contracts';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { buildEngineQuestion } from '../src/index.ts';
import type { QuestionFile } from '../src/index.ts';
import { common, fileOf, record, typedDraft } from './typed-draft.ts';

// What the pipeline builds is what the wire carries: a built question with the file's prompt,
// explanation and sources parses as contracts' session question. Until contracts exports its
// source-link schema (proposed ticket P8), this test holds the two `{ title, url }` shapes together.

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

const noRenderings = { media: [], math: [], code: [] };

/** A session question holding `question`, with the file's prompt, explanation and sources. */
const sessionItem = (file: QuestionFile, question: unknown) => ({
  // The id, version, multiplier and limit are the publish step's (BE-04): placeholders here.
  id: 'placeholder-0001',
  version: 1,
  domain: file.domain,
  locale: file.locale,
  difficultyMultiplier: 1,
  standardLimitMs: 30000,
  prompt: file.prompt,
  renderings: noRenderings,
  question,
  explanation: { blocks: file.explanation, sources: file.sources, renderings: noRenderings },
});

describe('the contract with @repo/contracts', () => {
  it("a built question, its prompt, explanation and sources parse as contracts' sessionQuestionSchema", () => {
    const drafts = [
      typedDraft({ accepted: ['Australia', 'Commonwealth of Australia'], rejected: ['Austria'] }),
      choiceDraft,
    ];
    for (const draft of drafts) {
      const file = fileOf(draft);
      const item = sessionItem(file, buildEngineQuestion(file));

      const parsed = sessionQuestionSchema.safeParse(item);
      expect(parsed.error?.issues, file.id).toBeUndefined();
      expect(parsed.data?.question).toEqual(item.question);
    }
  });

  // Review item 4: `parse` takes `unknown`, so no type here stops a caller handing it the
  // as-written question. Since ENG-05 the contract refuses a typed key with no maxTypos, so the
  // as-written question can't reach a device or the grader as a session question.
  it('QT-03: the as-written typed question, with no maxTypos, is refused as a session question (ENG-05)', () => {
    const file = fileOf(typedDraft({ accepted: ['Australia'] }));
    if (file.question.type !== 'type_answer') throw new Error('expected a type_answer question');
    expect(Object.hasOwn(file.question.key, 'maxTypos')).toBe(false);

    const parsed = sessionQuestionSchema.safeParse(sessionItem(file, file.question));
    expect(parsed.error?.issues.map(({ path }) => path)).toEqual([['question', 'key', 'maxTypos']]);
  });

  it("QT-03: every built typed question parses as contracts' publishedQuestionSchema", () => {
    const letter = fc.constantFrom(...Array.from('abcdefghijklmnopqrstuvwxyz'));
    const entry = fc.string({ unit: letter, minLength: 5, maxLength: 20 });
    fc.assert(
      fc.property(
        fc.uniqueArray(entry, { minLength: 1, maxLength: 3 }),
        fc.constantFrom(undefined, 0, 1, 2),
        (accepted, maxTypos) => {
          const built = buildEngineQuestion(fileOf(typedDraft({ accepted, maxTypos })));
          expect(publishedQuestionSchema.safeParse(built).error?.issues).toBeUndefined();
        },
      ),
    );
  });
});
