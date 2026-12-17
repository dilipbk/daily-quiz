import type { PlayMode } from '@repo/contracts';

/** A player's session of one quiz, as `findQuizSessions` reads it. */
export interface QuizAttempt {
  readonly mode: PlayMode;
  readonly attempt: number;
  /** The player's highest attempt at the quiz. */
  readonly lastAttempt: number;
  readonly expiresAt: Date;
  readonly completion: object | null;
}

/**
 * What a request to play a quiz gets (ADR 0124): a session the player holds, a new one under the
 * next attempt, or a refusal. `rows` has at most one play in Standard or Relaxed, a completed one
 * before any other, and at most one replay in Practice, the newest.
 */
export function decide<T extends QuizAttempt>(
  rows: readonly T[],
  mode: PlayMode,
  nowMs: number,
): { held: T } | { attempt: number } | { refused: 'quiz_not_completed' } {
  const isOpen = (row: T) => row.completion === null && row.expiresAt.getTime() > nowMs;
  const play = rows.find((row) => row.mode !== 'practice');
  const replay = rows.find((row) => row.mode === 'practice');
  const next = { attempt: (rows[0]?.lastAttempt ?? 0) + 1 };

  if (mode === 'practice') {
    if (play === undefined || play.completion === null) return { refused: 'quiz_not_completed' };
    return replay !== undefined && isOpen(replay) ? { held: replay } : next;
  }
  return play !== undefined && (play.completion !== null || isOpen(play)) ? { held: play } : next;
}
