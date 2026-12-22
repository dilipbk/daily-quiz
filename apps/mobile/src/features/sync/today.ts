import { endpoints } from '@repo/contracts';
import { queryOptions } from '@tanstack/react-query';

import { api } from '../../lib/api';
import { queryClient } from '../../lib/api/query-client';
import { deviceZone } from '../../lib/local-day';
import type { FinishedDaily } from './outbox';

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
 * Adds a synced day to the kept answer, so the day still counts once its record has left the
 * outbox, even if no newer answer has come (STK-01).
 */
export function keepDay(date: string, source: FinishedDaily['source']) {
  const { queryKey } = todayQuery();
  const today = queryClient.getQueryData(queryKey);
  if (!today) return;
  const { playedDates, daysPlayed } = today;
  const globalDailyFinished = today.globalDailyFinished || source === 'global_daily';
  const isNew = !playedDates.includes(date);
  // A write makes the answer look new, so only for a change.
  if (!isNew && globalDailyFinished === today.globalDailyFinished) return;
  queryClient.setQueryData(queryKey, {
    ...today,
    playedDates: isNew ? [...playedDates, date] : playedDates,
    daysPlayed: daysPlayed + (isNew ? 1 : 0),
    globalDailyFinished,
  });
}
