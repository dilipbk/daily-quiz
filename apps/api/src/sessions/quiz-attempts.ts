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
 * next attempt, or a refusal. A completed first play wins over an open one: a play that expired can
 * be completed late, after another was started.
 */
export function decide<T extends QuizAttempt>(
  rows: readonly T[],
  mode: PlayMode,
  nowMs: number,
): { held: T } | { attempt: number } | { refused: 'quiz_not_completed' } {
  const isOpen = (row: T) => row.completion === null && row.expiresAt.getTime() > nowMs;
  const plays = rows.filter((row) => row.mode !== 'practice');
  const play = plays.find((row) => row.completion !== null) ?? plays[0];
  const replay = rows.find((row) => row.mode === 'practice');
  const next = { attempt: (rows[0]?.lastAttempt ?? 0) + 1 };

  if (mode === 'practice') {
    if (play === undefined || play.completion === null) return { refused: 'quiz_not_completed' };
    return replay !== undefined && isOpen(replay) ? { held: replay } : next;
  }
  return play !== undefined && (play.completion !== null || isOpen(play)) ? { held: play } : next;
}
