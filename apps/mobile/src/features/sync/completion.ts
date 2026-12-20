import type { Completion } from '@repo/contracts';
import { localDateOf } from '@repo/game-rules';
import { engineVersion } from '@repo/quiz-engine';

import { deviceZone } from '../../lib/local-day';
import type { GivenAnswer } from '../session/session-machine';
import { serverOffsetMs } from './server-clock';

const iso = (ms: number) => new Date(ms).toISOString();

/**
 * What a finished session sends (§19.3), and the device's date at its finish, which the streak
 * counts (STK-03). Every answer is timed, as Standard is, and none paused, until FE-03.
 */
export function completionOf(
  answers: readonly GivenAnswer[],
  startedAt: number,
  completedAt = Date.now(),
): { completion: Completion; creditedDate: string } {
  const timeZone = deviceZone();
  return {
    completion: {
      engineVersion,
      startedAt: iso(startedAt),
      completedAt: iso(completedAt),
      serverOffsetMs: serverOffsetMs(),
      timeZone,
      utcOffsetMinutes: -new Date(completedAt).getTimezoneOffset(),
      answers: answers.map(({ questionId, answer, elapsedMs, pausedMs, timed }) => ({
        questionId,
        answer,
        elapsedMs,
        timed,
        pausedMs,
      })),
    },
    creditedDate: localDateOf(completedAt, timeZone),
  };
}
