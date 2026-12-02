import { sessionQuestionSchema } from '@repo/contracts';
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
  // as-written question, and today the schema takes a typed key with no maxTypos too. P1 makes
  // contracts refuse it, before BE-04; this test then turns round.
  it('until P1, the session question also takes the as-written typed question, with no maxTypos', () => {
    const file = fileOf(typedDraft({ accepted: ['Australia'] }));
    if (file.question.type !== 'type_answer') throw new Error('expected a type_answer question');
    expect(Object.hasOwn(file.question.key, 'maxTypos')).toBe(false);
    expect(sessionQuestionSchema.safeParse(sessionItem(file, file.question)).success).toBe(true);
  });
});
