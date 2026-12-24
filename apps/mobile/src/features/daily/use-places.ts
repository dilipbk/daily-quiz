import type { Challenge } from '@repo/contracts';
import type { PlayerType } from '@repo/game-rules';
import { useQuery } from '@tanstack/react-query';
import type { Href } from 'expo-router';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';

import { useOnline } from '../../lib/api/online';
import { useFlag } from '../../lib/flags/flags';
import { formatDuration } from '../../lib/i18n/duration';
import { useFinished, useProgress } from '../session';
import { type OpenSession, useOpenSessions } from './open-sessions';
import { placesOf, type Thing } from './places';
import { challengesQuery, daily5SessionQuery, quizQuery } from './queries';
import type { SeatProps } from './scene/seat';

export interface Offer {
  label: string;
  route: Href;
  /** Nothing is left to play: Play is only an outline. */
  find?: boolean;
}

export type SeatOffer = Omit<SeatProps, 'colors' | 'onPress'> & { route: Href };

const HOUR_MS = 3_600_000;

/** How long a challenge can still be played, in whole hours until its last one. */
function endsIn(ms: number, form: 'shown' | 'spoken', t: TFunction) {
  if (ms < 60_000) return t(`today.seat.lastMinute.${form}`);
  if (ms >= HOUR_MS) return t(`today.seat.endsHours.${form}`, { count: Math.floor(ms / HOUR_MS) });
  return t('today.seat.ends', { duration: formatDuration(ms, 'hours', form) });
}

const doneOf = ({ answered, total }: OpenSession) => ({ done: answered, total });

function challengeSeat(
  challenge: Challenge,
  { more, session, now }: { more: number; session: OpenSession | undefined; now: number },
  t: TFunction,
): SeatOffer {
  const name = challenge.opponent?.username ?? '';
  const seat = {
    art: 'challenge',
    initial: name.charAt(0).toUpperCase(),
    // Compete until FE-17 plays a challenge.
    route: '/compete',
  } as const;
  if (challenge.state === 'in_progress') {
    const label = t('today.seat.finishLabel', { name });
    return {
      ...seat,
      label: t('today.seat.finish', { name }),
      detail: session && t('today.seat.done', doneOf(session)),
      spoken: session ? t('today.seat.withDone', { label, ...doneOf(session) }) : label,
    };
  }
  const points = 'theirs' in challenge ? challenge.theirs.points : 0;
  const left = Date.parse(challenge.expiresAt) - now;
  const detail = (form: 'shown' | 'spoken') =>
    left < 24 * HOUR_MS
      ? endsIn(left, form, t)
      : more > 0
        ? t(`today.seat.more.${form}`, { count: more })
        : undefined;
  const label = t('today.seat.beatLabel', { name, points });
  const spoken = detail('spoken');
  return {
    ...seat,
    label: t('today.seat.beat', { name }),
    detail: detail('shown'),
    spoken: spoken ? t('today.seat.withMore', { label, detail: spoken }) : label,
  };
}

/**
 * What Play and the seabed offer (ADR 0137 decisions 2 to 4), each only when it has somewhere to
 * go. Each part loads and fails alone (ADR 0132). `play` is nothing while it holds the Global
 * Daily, which has its own words.
 */
export function usePlaces({
  date,
  now,
  type,
  daily,
  canShare,
}: {
  date: string;
  now: number;
  type: PlayerType | undefined;
  /** Today's eight. */
  daily: { sessionId: string | undefined; begun: boolean; marks: readonly boolean[] | undefined };
  canShare: boolean;
}) {
  const { t } = useTranslation();
  const online = useOnline();
  const explore = useFlag('explore');
  const dailyDone = daily.marks !== undefined;

  const { data: daily5 } = useQuery(daily5SessionQuery(date));
  const daily5At = useProgress(daily5?.id ?? '');
  const daily5Done =
    useFinished().some(({ sessionId }) => sessionId === daily5?.id) || !!daily5?.result;

  const challengesLoad = useQuery(challengesQuery('to_play'));
  const allChallenges = challengesLoad.data?.items ?? [];
  // Offline a friend's challenge hides (DS-04 decision 10).
  const challenges = online
    ? allChallenges.filter(({ expiresAt }) => Date.parse(expiresAt) > now)
    : [];
  const [challenge] = challenges;

  const sessions = useOpenSessions();
  // shortcut: a challenge's session is told by its quiz until a challenge names its session.
  const quizzes = sessions.filter(
    ({ quizId }) =>
      quizId !== undefined &&
      !allChallenges.some(({ state, quiz }) => state === 'in_progress' && quiz.id === quizId),
  );
  const [quiz] = quizzes;
  const { data: quizData } = useQuery({
    ...quizQuery(quiz?.quizId ?? ''),
    enabled: quiz !== undefined,
  });

  const places = placesOf({
    type,
    dailyDone,
    dailyBegun: daily.begun,
    daily5: !!daily5 && !daily5Done,
    challenge: !!challenge,
    quizzes,
  });

  const playOffer = (): Offer | undefined => {
    if (places.play === 'challenge' && challenge) {
      const name = challenge.opponent?.username ?? '';
      const started = challenge.state === 'in_progress';
      return {
        label: t(started ? 'today.play.finishChallenge' : 'today.turn.play', { name }),
        route: '/compete',
      };
    }
    if (places.play === 'daily_5' && daily5)
      return {
        label: t(daily5At ? 'today.play.finishDaily5' : 'today.play.daily5'),
        route: `/play/${daily5.id}`,
      };
    if (places.play === 'quiz' && quiz)
      return { label: t('today.play.finishQuiz'), route: `/play/${quiz.sessionId}` };
    if (places.play === 'find_quiz' && explore)
      return { label: t('today.play.findQuiz'), route: '/explore', find: true };
    return undefined;
  };

  const seatOf = (thing: Thing | null): SeatOffer | undefined => {
    switch (thing) {
      case 'challenge': {
        if (!challenge) return undefined;
        const session = sessions.find(({ quizId }) => quizId === challenge.quiz.id);
        return challengeSeat(challenge, { more: challenges.length - 1, session, now }, t);
      }
      case 'daily_5': {
        if (!daily5) return undefined;
        const seat = { art: 'daily5', route: `/play/${daily5.id}` } as const;
        if (!daily5At)
          return { ...seat, label: t('today.play.daily5'), spoken: t('today.seat.daily5') };
        const label = t('today.play.finishDaily5');
        const done = { done: daily5At.answers.length, total: daily5.set.questions.length };
        return {
          ...seat,
          label,
          detail: t('today.seat.done', done),
          spoken: t('today.seat.withDone', { label, ...done }),
        };
      }
      case 'global_daily':
        return daily.sessionId === undefined
          ? undefined
          : {
              art: 'eight',
              label: t('today.eight.play'),
              spoken: t('today.seat.eight'),
              route: `/play/${daily.sessionId}`,
            };
      case 'quiz': {
        if (!quiz) return undefined;
        const label = quizData
          ? t('today.seat.quiz', { title: quizData.title })
          : t('today.seat.quizUntitled');
        return {
          art: 'quiz',
          label: t('today.seat.quizUntitled'),
          spoken: t('today.seat.withDone', { label, ...doneOf(quiz) }),
          route: `/play/${quiz.sessionId}`,
        };
      }
      case 'send_challenge':
        return {
          art: 'bottle',
          label: t('today.seat.send'),
          spoken: t('today.seat.sendLabel'),
          route: '/compete',
        };
      case 'share': {
        const { marks, sessionId } = daily;
        // The result, until FE-18 shares it.
        if (!canShare || !marks || sessionId === undefined) return undefined;
        const score = { correct: marks.filter(Boolean).length, total: marks.length };
        return {
          art: 'score',
          label: t('today.seat.share'),
          spoken: t('today.seat.shareLabel', score),
          score: { text: t('today.seat.score', score), marks },
          route: `/play/${sessionId}`,
        };
      }
      default:
        return undefined;
    }
  };

  // The seabed waits for the player type, which decides what lies on it.
  const known = type !== undefined || dailyDone;
  return {
    /** What Play holds, whether or not it can offer it yet. */
    holds: places.play,
    play: playOffer(),
    left: known ? seatOf(places.left) : undefined,
    right: known ? seatOf(places.right) : undefined,
    /** The quizzes left open that Today has no place for. */
    explore: known ? places.explore : [],
    /** Nothing is left to play today, as far as this phone can tell. */
    done: places.play === 'find_quiz' && daily5Done && (!online || challengesLoad.isSuccess),
  };
}
