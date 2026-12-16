import type { Completion, PlayMode } from '@repo/contracts';
import { isValidTimeZone } from '@repo/game-rules';
import type { Grade } from '@repo/quiz-engine';

// Plausibility v0 (SEC-05, ADR 0121): what one completion shows against itself and the server's
// two times. Nothing here refuses a completion, because every signal has an honest cause.

export type Signal =
  | 'timed_mismatch'
  | 'unanswered_untimed'
  | 'too_fast'
  | 'clock_reversed'
  | 'completed_at_out_of_range'
  | 'unknown_zone'
  | 'offset_not_of_zone';

/** Faster than a person reads a question and taps. */
const FASTEST_ANSWER_MS = 200;
/** How far outside the session's creation and the arrival a claimed instant is still believed. */
const CLOCK_TOLERANCE_MS = 5 * 60_000;

/** Whether an answer is scored against the limit: the mode says so, not the device (ADR 0084). */
export function isTimed(mode: PlayMode, sent: boolean): boolean {
  return mode === 'practice' ? sent : mode === 'standard';
}

/**
 * The instant the day is credited from: the device's, held between the session's creation and the
 * arrival, or the arrival when the claim is too far outside them to be believed.
 */
export function creditedInstant(
  { completedAt, serverOffsetMs }: Pick<Completion, 'completedAt' | 'serverOffsetMs'>,
  createdAtMs: number,
  receivedAtMs: number,
): { instantMs: number; inRange: boolean } {
  const claimedMs = Date.parse(completedAt) + (serverOffsetMs ?? 0);
  const inRange =
    claimedMs >= createdAtMs - CLOCK_TOLERANCE_MS && claimedMs <= receivedAtMs + CLOCK_TOLERANCE_MS;
  const instantMs = inRange
    ? Math.min(Math.max(claimedMs, createdAtMs), receivedAtMs)
    : receivedAtMs;
  return { instantMs, inRange };
}

/** Minutes east of UTC in a zone the runtime knows. */
function offsetOf(timeZone: string, instantMs: number): number {
  const text = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'longOffset' }).format(
    instantMs,
  );
  const [, sign, hours, minutes] = /GMT(?:([+-])(\d\d):(\d\d))?/.exec(text) ?? [];
  return (sign === '-' ? -1 : 1) * (Number(hours ?? 0) * 60 + Number(minutes ?? 0));
}

export function signalsOf({
  mode,
  completion,
  grades,
  inRange,
}: {
  mode: PlayMode;
  completion: Completion;
  /** The server's, in the order of the answers. */
  grades: readonly Grade[];
  /** Whether the claimed instant was believed (`creditedInstant`). */
  inRange: boolean;
}): Signal[] {
  const { answers, startedAt, completedAt, timeZone, utcOffsetMinutes } = completion;
  const known = isValidTimeZone(timeZone);
  const fired: Record<Signal, boolean> = {
    timed_mismatch: answers.some((entry) => entry.timed !== isTimed(mode, entry.timed)),
    unanswered_untimed: answers.some(
      (entry) => entry.answer === null && !isTimed(mode, entry.timed),
    ),
    too_fast: answers.some(
      (entry, i) => grades[i]?.status === 'correct' && entry.elapsedMs < FASTEST_ANSWER_MS,
    ),
    clock_reversed: completedAt < startedAt,
    completed_at_out_of_range: !inRange,
    unknown_zone: !known,
    // By the device's own clock, which is what it read the offset at.
    offset_not_of_zone: known && offsetOf(timeZone, Date.parse(completedAt)) !== utcOffsetMinutes,
  };
  return (Object.keys(fired) as Signal[]).filter((signal) => fired[signal]);
}

/** Whether a completion counts in other players' percentile. */
export const isRanked = (signals: readonly Signal[]): boolean => !signals.includes('too_fast');
