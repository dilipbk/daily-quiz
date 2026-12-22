import { endpoints } from '@repo/contracts';
import { parseLocalDate, playerTypeOf, type PlayerType } from '@repo/game-rules';
import { queryOptions, useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useMMKVString } from 'react-native-mmkv';

import { api } from '../../lib/api';
import { playerTypeStore } from '../../lib/api/query-client';
import { deviceZone } from '../../lib/local-day';
import { useFinished } from '../sync';

/** The player's days played, yesterday's result and interests (ADR 0139). */
export const todayQuery = () =>
  queryOptions({
    queryKey: ['today'],
    queryFn: ({ signal }) =>
      api.call(
        endpoints.getToday,
        {
          query: {
            timeZone: deviceZone(),
            utcOffsetMinutes: -new Date().getTimezoneOffset(),
          },
        },
        { signal },
      ),
  });

/**
 * The player type of a date (ADR 0136): worked out once, from the last answer and the days
 * finished on this device, then held until the date turns. `undefined` until there is an answer.
 */
export function usePlayerType(date: string): PlayerType | undefined {
  const { data } = useQuery(todayQuery());
  const finished = useFinished();
  const [kept] = useMMKVString(date, playerTypeStore);
  let type = kept as PlayerType | undefined;
  if (!type && data) {
    const dates = [...new Set([...data.playedDates, ...finished.map((one) => one.creditedDate)])];
    type = playerTypeOf(
      {
        playedDates: dates.map(parseLocalDate),
        daysPlayed: data.daysPlayed + dates.length - data.playedDates.length,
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
