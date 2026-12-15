import { questionSetSchema } from '@repo/contracts';
import { questionSetFixture } from '@repo/contracts/fixtures';
import { describe, expect, it } from 'vitest';
import { defaultConfigValues } from '../src/config/values.ts';
import type { StoredQuestion } from '../src/content/index.ts';
import { questionSetOf } from '../src/content/snapshot.ts';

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
