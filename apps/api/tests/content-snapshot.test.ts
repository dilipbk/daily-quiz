import { questionSetSchema } from '@repo/contracts';
import { questionSetFixture } from '@repo/contracts/fixtures';
import { describe, expect, it } from 'vitest';
import { defaultConfigValues } from '../src/config/values.ts';
import type { QuestionPins, StoredQuestion } from '../src/content/index.ts';
import { pinnedSetOf, pinsOf, questionSetOf, standardLimitOf } from '../src/content/snapshot.ts';

// BE-05, ADR 0024 S3: a set freezes each question's multiplier and Standard limit, and its rules.

// The contract's fixture set is 3 easy, 3 medium and 2 hard, with the spec's values written out.
const difficulties = [
  'easy',
  'easy',
  'easy',
  'medium',
  'medium',
  'medium',
  'hard',
  'hard',
] as const;
const frozen = new Set(['difficultyMultiplier', 'standardLimitMs']);
const rows = questionSetFixture.questions.map((question, i) => ({
  stored: Object.fromEntries(
    Object.entries(question).filter(([field]) => !frozen.has(field)),
  ) as StoredQuestion,
  difficulty: difficulties[i] ?? 'easy',
}));

describe('ADR 0024 S3: the snapshot of a set', () => {
  it('freezes the multiplier of each difficulty seed, each Standard limit and the rules, in play order', () => {
    const set = questionSetOf(rows, defaultConfigValues.tunables);

    expect(set).toEqual(questionSetFixture);
    expect(set.questions.map((question) => question.difficultyMultiplier)).toEqual([
      0.8, 0.8, 0.8, 1.15, 1.15, 1.15, 1.5, 1.5,
    ]);
    expect(questionSetSchema.safeParse(set).success).toBe(true);
  });

  it('takes its rules from the tunables it is given', () => {
    const { tunables } = defaultConfigValues;
    const scoring = { ...tunables.scoring, basePoints: tunables.scoring.basePoints + 1 };
    expect(questionSetOf(rows, { ...tunables, scoring }).rules.scoring).toEqual(scoring);
  });
});

describe("spec §10.3: a question's Standard limit, for its card and for play", () => {
  const { timing } = defaultConfigValues.tunables;
  const stored = (id: string): StoredQuestion => {
    const row = rows.find((held) => held.stored.id === id);
    if (row === undefined) throw new Error(`The fixture has no question "${id}".`);
    return row.stored;
  };

  it('is 10 s more with an image or a formula in the prompt or the answers', () => {
    expect(standardLimitOf(stored('q-largest-ocean'), timing)).toBe(20_000);
    expect(standardLimitOf(stored('q-which-is-a-mammal'), timing)).toBe(30_000);
    expect(standardLimitOf(stored('q-solve-for-x'), timing)).toBe(40_000);
  });

  it('is no longer for an image in the explanation, which the clock never runs on', () => {
    const plain = stored('q-largest-ocean');
    const { renderings } = stored('q-which-is-a-mammal');
    expect(renderings.media).not.toEqual([]);
    const explained = { ...plain, explanation: { ...plain.explanation, renderings } };
    expect(standardLimitOf(explained, timing)).toBe(20_000);
  });
});

describe('ADR 0124: the pins of a set', () => {
  const published = rows.map((row) => row.stored);

  it('rebuild the same set from the published versions, in play order whatever theirs', () => {
    const stored = JSON.parse(JSON.stringify(pinsOf(questionSetFixture))) as QuestionPins;
    expect(pinnedSetOf(stored, [...published].reverse())).toEqual(questionSetFixture);
  });

  it("hold nothing of a question's content", () => {
    expect(pinsOf(questionSetFixture).questions[0]).toEqual({
      id: 'q-largest-ocean',
      version: 1,
      difficultyMultiplier: 0.8,
      standardLimitMs: 20_000,
    });
  });

  it('are refused when a version they name is missing', () => {
    expect(() => pinnedSetOf(pinsOf(questionSetFixture), published.slice(1))).toThrow(
      'q-largest-ocean',
    );
  });
});
