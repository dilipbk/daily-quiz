import { sessionQuestionSchema } from '@repo/contracts';
import { describe, expect, it } from 'vitest';
import { buildEngineQuestion } from '../src/index.ts';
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
      ],
    },
    key: { correctOptionId: 'a' },
  },
  factCheck: record(['key', 'option:b', 'explanation']),
};

describe('the contract with @repo/contracts', () => {
  it("a built question, its prompt, explanation and sources parse as contracts' sessionQuestionSchema", () => {
    const drafts = [
      typedDraft({ accepted: ['Australia', 'Commonwealth of Australia'], rejected: ['Austria'] }),
      choiceDraft,
    ];
    for (const draft of drafts) {
      const file = fileOf(draft);
      const noRenderings = { media: [], math: [], code: [] };
      // The id, version, multiplier and limit are the publish step's (BE-04): placeholders here.
      const item = {
        id: 'placeholder-0001',
        version: 1,
        domain: file.domain,
        locale: file.locale,
        difficultyMultiplier: 1,
        standardLimitMs: 30000,
        prompt: file.prompt,
        renderings: noRenderings,
        question: buildEngineQuestion(file),
        explanation: { blocks: file.explanation, sources: file.sources, renderings: noRenderings },
      };

      const parsed = sessionQuestionSchema.safeParse(item);
      expect(parsed.error?.issues, file.id).toBeUndefined();
      expect(parsed.data?.question).toEqual(item.question);
    }
  });
});
