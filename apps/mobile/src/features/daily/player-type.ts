import type { Today } from '@repo/contracts';
import { addDays, parseLocalDate, playerTypeOf, type PlayerType } from '@repo/game-rules';
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useMMKVString } from 'react-native-mmkv';

import { playerTypeStore } from '../../lib/api/query-client';
import { type FinishedDaily, isNewDay, todayQuery, useFinished } from '../sync';

/** The day a finished daily counts for: the server's word for it, or this device's until then. */
export const creditedOn = ({ creditedDate, result }: FinishedDaily) =>
  result?.creditedDate ?? creditedDate;

/** The days finished on this device that the last answer doesn't count yet. */
const daysAdded = (data: Today, finished: readonly FinishedDaily[]) =>
  new Set(
    finished
      .filter((daily) => daily.sync !== 'refused')
      .map(creditedOn)
      .filter((day) => isNewDay(data, day)),
  );

/** How many of the 7 days up to `date` have something played, or nothing before an answer. */
export function useDaysOfWeek(date: string): number | undefined {
  const { data } = useQuery(todayQuery());
  const finished = useFinished();
  if (!data) return undefined;
  const first = addDays(parseLocalDate(date), -6);
  const days = new Set([...data.playedDates, ...daysAdded(data, finished)]);
  return [...days].filter((day) => day >= first && day <= date).length;
}

/**
 * The player type of a date (ADR 0136): worked out once, from the last answer and the days
 * finished on this device, then held until the date turns. `undefined` until there is an answer.
 */
export function usePlayerType(date: string): PlayerType | undefined {
  const { data } = useQuery(todayQuery());
  const finished = useFinished().filter(({ sync }) => sync !== 'refused');
  const [kept] = useMMKVString(date, playerTypeStore);
  let type = kept as PlayerType | undefined;
  if (!type && data) {
    const added = daysAdded(data, finished);
    type = playerTypeOf(
      {
        playedDates: [...data.playedDates, ...added].map(parseLocalDate),
        daysPlayed: data.daysPlayed + added.size,
        globalDailyFinished:
          data.globalDailyFinished || finished.some(({ source }) => source === 'global_daily'),
      },
      parseLocalDate(date),
    );
  }
  useEffect(() => {
    if (kept || !type) return;
    for (const key of playerTypeStore.getAllKeys()) playerTypeStore.remove(key);
    playerTypeStore.set(date, type);
  }, [date, kept, type]);
  return type;
}
