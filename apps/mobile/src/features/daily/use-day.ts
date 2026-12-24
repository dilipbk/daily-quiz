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
import { useTranslation } from 'react-i18next';
import { AppState } from 'react-native';

import { useOnline } from '../../lib/api/online';
import { globalDailySetQuery, placeOf, regraded, useFinished } from '../session';
import {
  gameRules,
  noteCorrection,
  progressQuery,
  todayQuery,
  useCorrection,
  useOptimisticProgress,
} from '../sync';
import { creditedOn, usePlayerType } from './player-type';
import { useUntilBuilt } from './until-built';
import { useDailyLoad } from './use-daily-load';
import { useEight } from './use-eight';
import type { useLocalDay } from './use-local-day';
import { usePlaces } from './use-places';
import { type ChallengeBack, type Day, wordsOf } from './words';

/** A shorter look is no visit: a notification opens Today only on the way to its own screen. */
const visitMs = 500;

/** Calls `onLeave` when the player leaves Today: for another screen, or for another app. */
function useLeave(onLeave: () => void) {
  const leave = useEffectEvent(onLeave);
  useFocusEffect(
    useCallback(() => {
      let since = performance.now();
      const left = () => {
        if (performance.now() - since >= visitMs) leave();
        since = Infinity;
      };
      const app = AppState.addEventListener('change', (state) => {
        if (state === 'background') left();
        else if (state === 'active') since = performance.now();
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

/** A rank is news of its own: it can come after its score was seen (DLY-06). */
const rankOf = (sessionId: string) => `rank:${sessionId}`;

/** Where the player stands with today, and everything that comes with loading it. */
export function useDay(
  date: LocalDate,
  { now, hour, minutesLeft }: ReturnType<typeof useLocalDay>,
) {
  const { t } = useTranslation();
  const online = useOnline();
  const finished = useFinished();
  // The news already seen: what was kept at the start, and what Today has since been left on.
  const [seen, setSeen] = useState(
    () =>
      new Set(
        finished.flatMap(({ sessionId, sync }) =>
          sync === 'synced' ? [sessionId, rankOf(sessionId)] : [sessionId],
        ),
      ),
  );
  const { back, isLate, waits: challengeWaits, share } = useUntilBuilt();
  const correction = useCorrection();

  // Also once it is done: Octo goes on holding its questions.
  const eight = useEight(date);
  const { session, kept, result, progress, begun, marks, sessionId } = eight;
  const setQuery = useQuery(globalDailySetQuery(session));
  const set = session && setQuery.data;
  const load = useDailyLoad(session ? setQuery : eight.query, session !== undefined, !marks);
  const type = usePlayerType(date);
  const domains = set?.questions.map(({ domain }) => domain) ?? (kept ? [kept.domain] : []);

  const places = usePlaces({
    date,
    now,
    type,
    daily: eight,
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

  const corrected = correction === undefined ? undefined : streak?.current;

  const dayOf = (): Day => {
    const { holds } = places;
    const next = holds === 'daily_5' || holds === 'global_daily' ? holds : undefined;
    const challenge = points && { ...points, next };
    if (marks)
      return {
        state: 'after',
        domains,
        marks,
        percentile: kept ? kept.result?.percentile : result?.percentile,
        fresh,
        rankIsNew: kept?.sync === 'synced' && !seen.has(rankOf(kept.sessionId)),
        sync:
          kept?.sync !== 'waiting' && kept?.sync !== 'failed'
            ? undefined
            : online
              ? kept.sync
              : 'offline',
        corrected,
        milestone,
        done: places.done,
        minutesLeft,
        challenge,
        challengeWaits,
      };
    if (holds === 'daily_5')
      return { state: 'warm_up', interests, corrected, challenge, challengeWaits };
    if (!set)
      return load.stage === 'failed'
        ? { state: 'failed', offline: !online }
        : { state: 'loading', date, slow: load.stage };
    if (begun && progress) {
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
        challengeWaits,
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
      corrected,
      milestone,
      interests,
      yesterday: today?.yesterday,
      offline: !online,
      challenge,
      challengeWaits,
    };
  };
  const day = dayOf();
  const words = wordsOf(day, t);
  const leave = () => {
    const ids = finished.map(({ sessionId }) => sessionId);
    if (words.tells === 'challenge' && back) ids.push(back.code);
    if (words.tells === 'streak') noteCorrection(undefined);
    if (words.tells === 'rank' && kept) ids.push(rankOf(kept.sessionId));
    if (ids.some((id) => !seen.has(id))) setSeen(new Set([...seen, ...ids]));
  };
  useLeave(leave);
  /** What the player is back from, when the words say how it went. */
  const news =
    words.tells === 'challenge' && !isLate
      ? back?.code
      : fresh
        ? sessionId
        : 'milestone' in day && day.milestone
          ? first?.sessionId
          : undefined;
  const { tells, headline, line, said } = words;
  /** What changes while Today is open, under a key that stays the same while it is the same news. */
  const unsent = tells === 'sync' && day.state === 'after' ? day.sync : undefined;
  // A result being sent as it should is no news.
  const isNews = !!tells && unsent !== 'waiting';
  const about = tells === 'streak' ? correction : tells === 'challenge' ? back?.code : sessionId;
  const change =
    isNews && line
      ? {
          key: `${unsent ?? tells}:${about ?? ''}`,
          text: tells === 'challenge' ? `${headline}. ${said ?? ''}.` : line,
        }
      : undefined;
  return {
    day,
    words,
    change,
    /** The result that Try now sends again. */
    unsent: unsent === 'failed' ? kept : undefined,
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
