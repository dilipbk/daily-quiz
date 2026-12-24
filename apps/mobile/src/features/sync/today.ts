import { endpoints, type Today } from '@repo/contracts';
import { addDays, parseLocalDate } from '@repo/game-rules';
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
 * Whether a day is one `today` doesn't count yet. It lists 30 days back only (ADR 0139 decision 4),
 * so an older day may be in its count already, and is left out.
 */
export const isNewDay = ({ asOfDate, playedDates }: Today, date: string) =>
  !playedDates.includes(date) && date >= addDays(parseLocalDate(asOfDate), -30);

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
  const isNew = isNewDay(today, date);
  // A write makes the answer look new, so only for a change.
  if (!isNew && globalDailyFinished === today.globalDailyFinished) return;
  queryClient.setQueryData(queryKey, {
    ...today,
    playedDates: isNew ? [...playedDates, date] : playedDates,
    daysPlayed: daysPlayed + (isNew ? 1 : 0),
    globalDailyFinished,
  });
}
