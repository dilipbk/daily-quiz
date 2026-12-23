import type { PlayerType } from '@repo/game-rules';
import { useQuery } from '@tanstack/react-query';
import type { Href } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { useOnline } from '../../lib/api/online';
import { useFlag } from '../../lib/flags/flags';
import { useFinished, useProgress } from '../session';
import { useOpenSessions } from './open-sessions';
import { placesOf } from './places';
import { challengesQuery, daily5SessionQuery } from './queries';

export interface Offer {
  label: string;
  route: Href;
  /** Nothing is left to play: Play is only an outline. */
  find?: boolean;
}

/**
 * What Play offers once today's eight is done (ADR 0137 decision 2), or nothing when Explore is
 * off and no quiz is left. Each part loads and fails alone (ADR 0132).
 */
export function useAfterEight(
  date: string,
  type: PlayerType | undefined,
  dailyDone: boolean,
): Offer | undefined {
  const { t } = useTranslation();
  const online = useOnline();
  const explore = useFlag('explore');
  const { data: daily5 } = useQuery(daily5SessionQuery(date));
  const daily5Left = useProgress(daily5?.id ?? '') !== undefined;
  const daily5Done =
    useFinished().some(({ sessionId }) => sessionId === daily5?.id) || !!daily5?.result;
  const challenges = useQuery(challengesQuery('to_play')).data?.items ?? [];
  // Offline a friend's challenge hides (DS-04 decision 10).
  const [challenge] = online ? challenges : [];
  // shortcut: a challenge's session is told by its quiz until a challenge names its session.
  const quizzes = useOpenSessions().filter(
    ({ quizId }) =>
      quizId !== undefined &&
      !challenges.some(({ state, quiz }) => state === 'in_progress' && quiz.id === quizId),
  );
  const { play } = placesOf({
    type,
    dailyDone,
    daily5: !!daily5 && !daily5Done,
    challenge: !!challenge,
    quizzes,
  });

  if (play === 'challenge' && challenge) {
    const name = challenge.opponent?.username ?? '';
    const started = challenge.state === 'in_progress';
    // Compete until FE-17 plays a challenge.
    return {
      label: t(started ? 'today.play.finishChallenge' : 'today.turn.play', { name }),
      route: '/compete',
    };
  }
  if (play === 'daily_5' && daily5)
    return {
      label: t(daily5Left ? 'today.play.finishDaily5' : 'today.play.daily5'),
      route: `/play/${daily5.id}`,
    };
  if (play === 'quiz' && quizzes[0])
    return { label: t('today.play.finishQuiz'), route: `/play/${quizzes[0].sessionId}` };
  if (play === 'find_quiz' && explore)
    return { label: t('today.play.findQuiz'), route: '/explore', find: true };
  return undefined;
}
