import type { PlayMode } from '@repo/contracts';

/** A player's session of one quiz, as `findQuizSessions` reads it. */
export interface QuizAttempt {
  readonly mode: PlayMode;
  /** The player's highest attempt at the quiz. */
  readonly lastAttempt: number;
  readonly expiresAt: Date;
  readonly completion: object | null;
}

/**
 * What a request to play a quiz gets (ADR 0124): a session the player holds, a new one under the
 * next attempt, or a refusal. A completed first play wins over an open one: a first play that
 * expired can be completed late, after another was started.
 */
export function sessionToPlay<T extends QuizAttempt>(
  rows: readonly T[],
  mode: PlayMode,
  nowMs: number,
): { held: T } | { attempt: number } | { refused: 'quiz_not_completed' } {
  const isPractice = mode === 'practice';
  const completed = rows.find((row) => row.mode !== 'practice' && row.completion !== null);
  const open = rows.find(
    (row) =>
      (row.mode === 'practice') === isPractice &&
      row.completion === null &&
      row.expiresAt.getTime() > nowMs,
  );
  if (isPractice && completed === undefined) return { refused: 'quiz_not_completed' };
  const held = isPractice ? open : (completed ?? open);
  return held === undefined ? { attempt: (rows[0]?.lastAttempt ?? 0) + 1 } : { held };
}
