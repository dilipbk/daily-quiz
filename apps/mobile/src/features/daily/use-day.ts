import type { Challenge } from '@repo/contracts';
import {
  earnsFirstFreeze,
  freezeCoveredYesterday,
  type LocalDate,
  milestoneReachedOn,
  showsAtRisk,
} from '@repo/game-rules';
import { useQuery } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffectEvent, useState } from 'react';
import { AppState } from 'react-native';

import { useOnline } from '../../lib/api/online';
import {
  globalDailySessionQuery,
  globalDailySetQuery,
  placeOf,
  regraded,
  useFinished,
  useProgress,
} from '../session';
import { gameRules, progressQuery, todayQuery, useOptimisticProgress } from '../sync';
import { creditedOn, usePlayerType } from './player-type';
import { useUntilBuilt } from './until-built';
import { useDailyLoad } from './use-daily-load';
import type { useLocalDay } from './use-local-day';
import { usePlaces } from './use-places';
import type { ChallengeBack, Day } from './words';

/** Calls `onLeave` when the player leaves Today: for another screen, or for another app. */
function useLeave(onLeave: () => void) {
  const left = useEffectEvent(onLeave);
  useFocusEffect(
    useCallback(() => {
      const app = AppState.addEventListener('change', (state) => {
        if (state === 'background') left();
      });
      return () => {
        app.remove();
        left();
      };
    }, []),
  );
}

/** Today's points against a friend's, once the challenge has a result. */
function backOf(challenge: Challenge | undefined): Omit<ChallengeBack, 'next'> | undefined {
  if (challenge?.state !== 'won' && challenge?.state !== 'lost' && challenge?.state !== 'draw')
    return undefined;
  const { opponent, mine, theirs } = challenge;
  return { name: opponent.username, mine: mine.points, theirs: theirs.points };
}

/** Where the player stands with today, and everything that comes with loading it. */
export function useDay(
  date: LocalDate,
  { now, hour, minutesLeft }: ReturnType<typeof useLocalDay>,
) {
  const online = useOnline();
  const finished = useFinished();
  // The results already seen: those kept at the start, and each one Today has since been left on.
  const [seen, setSeen] = useState(() => new Set(finished.map(({ sessionId }) => sessionId)));
  const { back, share } = useUntilBuilt();
  const leave = () => {
    const ids = finished.map(({ sessionId }) => sessionId);
    if (back) ids.push(back.code);
    if (ids.some((id) => !seen.has(id))) setSeen(new Set([...seen, ...ids]));
  };
  useLeave(leave);

  // Also once it is done: Octo goes on holding its questions.
  const sessionQuery = useQuery(globalDailySessionQuery(date));
  const session = sessionQuery.data;
  const setQuery = useQuery(globalDailySetQuery(session));
  const set = session && setQuery.data;
  const kept = finished.find((daily) => daily.source === 'global_daily' && daily.date === date);
  // Finished on this phone, or on another one.
  const result = kept?.result ?? session?.result;
  const marks =
    kept?.marks ?? session?.result?.evaluation.grades.map(({ status }) => status === 'correct');
  const sessionId = kept?.sessionId ?? session?.id;
  const load = useDailyLoad(session ? setQuery : sessionQuery, session !== undefined, !marks);
  const progress = useProgress(session?.id ?? '');
  const begun = progress !== undefined && progress.answers.length > 0;
  const type = usePlayerType(date);
  const domains = set?.questions.map(({ domain }) => domain) ?? (kept ? [kept.domain] : []);

  const places = usePlaces({
    date,
    now,
    type,
    daily: { sessionId, begun, marks },
    canShare: share,
  });

  const streak = useOptimisticProgress(date)?.streak;
  const asOfDate = useQuery(progressQuery()).data?.asOfDate;
  const { data } = useQuery(todayQuery());
  // An answer from another date speaks of another yesterday.
  const today = data?.asOfDate === date ? data : undefined;
  const interests = data?.interests ?? [];
  const quiet = type === 'occasional' || type === 'returning';
  const atRisk = !!streak && !!asOfDate && !quiet && showsAtRisk(streak, { asOfDate, date, hour });
  const froze =
    !!streak &&
    !!asOfDate &&
    !!today &&
    freezeCoveredYesterday(streak, { asOfDate, date, playedDates: today.playedDates });

  // Only the first thing finished in a day can reach a milestone.
  const first = finished.find((daily) => daily.sync !== 'refused' && creditedOn(daily) === date);
  const milestone =
    streak && first && !seen.has(first.sessionId)
      ? (milestoneReachedOn(streak, date) ?? undefined)
      : undefined;
  const fresh = !!kept && !seen.has(kept.sessionId);
  const points = back && !seen.has(back.code) ? backOf(back) : undefined;

  const dayOf = (): Day => {
    const { holds } = places;
    const next = holds === 'daily_5' || holds === 'global_daily' ? holds : undefined;
    const challenge = points && { ...points, next };
    if (marks)
      return {
        state: 'after',
        domains,
        marks,
        percentile: result?.percentile,
        fresh,
        milestone,
        done: places.done,
        minutesLeft,
        challenge,
      };
    if (holds === 'daily_5') return { state: 'warm_up', interests, challenge };
    if (!set)
      return load.stage === 'failed'
        ? { state: 'failed', offline: !online }
        : { state: 'loading', date, slow: load.stage };
    if (begun) {
      const { questions, rules } = set;
      const answered = regraded(questions, rules.tunables, progress.answers).map(
        ({ grade }) => grade.status === 'correct',
      );
      // The last answer's explanation is still open, so that question is still the place.
      return {
        state: 'part',
        domains,
        marks: answered.slice(0, placeOf(progress, questions.length) - 1),
        challenge: points,
      };
    }
    return {
      state: 'before',
      date,
      domains,
      type,
      counted: streak?.lastCreditedDate === date,
      streak: streak?.current,
      earnsFirstFreeze: !!streak && earnsFirstFreeze(streak, gameRules()),
      atRisk,
      froze,
      milestone,
      interests,
      yesterday: today?.yesterday,
      offline: !online,
      challenge,
    };
  };
  const day = dayOf();
  /** What the player is back from, when the words say how it went. */
  const news =
    'challenge' in day && day.challenge
      ? back?.code
      : fresh
        ? sessionId
        : 'milestone' in day && day.milestone
          ? first?.sessionId
          : undefined;
  return {
    day,
    domain: domains[0] ?? '',
    finished: marks !== undefined,
    news,
    leave,
    sessionId,
    load,
    places,
    top: { type, streak, atRisk },
  };
}
