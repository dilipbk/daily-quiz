import { parseLocalDate, playerTypeOf, type PlayerType } from '@repo/game-rules';
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useMMKVString } from 'react-native-mmkv';

import { playerTypeStore } from '../../lib/api/query-client';
import { todayQuery, useFinished } from '../sync';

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
    const days = finished.map(({ creditedDate, result }) => result?.creditedDate ?? creditedDate);
    const dates = [...new Set([...data.playedDates, ...days])];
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
