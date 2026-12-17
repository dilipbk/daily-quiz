import type { Difficulty } from '@repo/content-tools';
import type { Config, QuestionSet, SessionQuestion } from '@repo/contracts';
import { difficultyMultiplier, mvpRegistry, standardLimitMs } from '@repo/quiz-engine';
import type { TimingConfig } from '@repo/quiz-engine';
import type { StoredQuestion } from './service.ts';

// What a set freezes when it is built (ADR 0024 S3): each question's multiplier and Standard
// limit, and the rules it is scored with. A daily is built once, at publish (ADR 0119).

type Tunables = Pick<Config['tunables'], 'scoring' | 'timing' | 'questionTypes'>;

// shortcut: the seeds of spec §11.5, not ratings, until BE-18 stores question ratings.
const seedRating: Readonly<Record<Difficulty, number>> = { easy: 1200, medium: 1500, hard: 1800 };

export interface SnapshotRow {
  readonly stored: StoredQuestion;
  readonly difficulty: Difficulty;
}

/**
 * A question's Standard limit (spec §10.3), longer for media or math shown while the clock runs:
 * the prompt's and the answers', not the explanation's.
 */
export function standardLimitOf(
  { question, renderings: { math, media } }: Pick<StoredQuestion, 'question' | 'renderings'>,
  timing: TimingConfig,
): number {
  const timeClass = mvpRegistry.get(question.type)?.timeClass;
  if (timeClass === undefined) throw new Error(`No question type "${question.type}".`);
  return standardLimitMs(timeClass, math.length + media.length > 0, timing);
}

const sessionQuestionOf = (
  { stored, difficulty }: SnapshotRow,
  { scoring, timing }: Tunables,
): SessionQuestion => ({
  ...stored,
  difficultyMultiplier: difficultyMultiplier(seedRating[difficulty], scoring.difficulty),
  standardLimitMs: standardLimitOf(stored, timing),
});

/** The immutable snapshot of some published questions, in the order given. */
export function questionSetOf(rows: readonly SnapshotRow[], tunables: Tunables): QuestionSet {
  return {
    rules: { scoring: tunables.scoring, tunables: tunables.questionTypes },
    questions: rows.map((row) => sessionQuestionOf(row, tunables)),
  };
}
