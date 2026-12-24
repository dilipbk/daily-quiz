import type { PlayerType, SessionSource } from '@repo/game-rules';

import type { OpenSession } from './open-sessions';

/** What Play or a place on the seabed can hold. `quiz` is the first quiz left open. */
export type Thing = SessionSource | 'find_quiz' | 'send_challenge' | 'share';

export interface Places {
  play: Thing;
  left: Thing | null;
  right: Thing | null;
  /** The quizzes left open with no place on Today: Explore's first rows. */
  explore: readonly OpenSession[];
}

/**
 * What Play and the two places on the seabed hold (ADR 0137 decisions 2 to 4). A part that loads
 * or has failed is passed in as absent, so it holds up no other part (ADR 0132).
 */
export function placesOf({
  type,
  dailyDone,
  dailyBegun = false,
  daily5,
  challenge,
  quizzes,
}: {
  type: PlayerType | undefined;
  dailyDone: boolean;
  /** Left midway: also a Returning player then goes on with it. */
  dailyBegun?: boolean;
  /** The Daily 5 is here and not finished: still to play, or left midway. */
  daily5: boolean;
  /** A friend's challenge waits on the player. */
  challenge: boolean;
  /** The quizzes left open, without a Daily 5 or a challenge left midway. */
  quizzes: readonly OpenSession[];
}): Places {
  const quiz = quizzes.length > 0;
  let places: Omit<Places, 'explore'>;
  if (dailyDone) {
    const waiting = { daily_5: daily5, challenge, quiz };
    const order =
      type === 'returning'
        ? (['daily_5', 'challenge', 'quiz'] as const)
        : (['challenge', 'daily_5', 'quiz'] as const);
    const [play = 'find_quiz', ...rest] = order.filter((thing) => waiting[thing]);
    const left = rest.find((thing) => thing !== 'challenge') ?? 'send_challenge';
    places = { play, left, right: 'share' };
  } else if (type === 'first_day') {
    places = { play: 'global_daily', left: null, right: null };
  } else {
    const right = challenge ? 'challenge' : quiz ? 'quiz' : null;
    places =
      type === 'returning' && daily5 && !dailyBegun
        ? { play: 'daily_5', left: 'global_daily', right }
        : { play: 'global_daily', left: daily5 ? 'daily_5' : null, right };
  }
  const placed = Object.values(places).includes('quiz');
  return { ...places, explore: placed ? quizzes.slice(1) : quizzes };
}
