import { endpoints, type DailySet, type Session } from '@repo/contracts';
import { queryOptions } from '@tanstack/react-query';

import { api } from '../../lib/api';
import { queryClient } from '../../lib/api/query-client';
import { deviceZone } from '../../lib/local-day';
import { rendererOf } from '../../question-types';

export type GlobalDailySession = Extract<Session, { source: 'global_daily' }>;

/** The player's session of a date's Global Daily. The API makes it once, so asking again is safe. */
export const globalDailySessionQuery = (date: string) =>
  queryOptions({
    queryKey: ['session', 'global_daily', date],
    queryFn: ({ signal }) =>
      api.call(
        endpoints.createSession,
        { body: { source: 'global_daily', date } },
        { signal },
      ) as Promise<GlobalDailySession>,
  });

/** The questions a session plays. They never change under one content version. */
export const globalDailySetQuery = ({ date, contentVersion }: GlobalDailySession) =>
  queryOptions({
    queryKey: ['dailySet', date, contentVersion],
    queryFn: ({ signal }) =>
      api.call(endpoints.getGlobalDailySet, { params: { date, contentVersion } }, { signal }),
    staleTime: Infinity,
  });

/** shortcut: the set's questions of the types with a renderer, until every type is drawn. */
export const playable = (set: DailySet) => set.questions.filter(rendererOf);

/** A session this device has asked for. No endpoint returns one by its id. */
export const cachedSession = (sessionId: string) =>
  queryClient
    .getQueriesData<GlobalDailySession>({ queryKey: ['session'] })
    .map(([, session]) => session)
    .find((session) => session?.id === sessionId);

/** The player's streak and XP, as the server last worked them out for the device's zone. */
export const progressQuery = () =>
  queryOptions({
    queryKey: ['progress'],
    queryFn: ({ signal }) =>
      api.call(
        endpoints.getProgress,
        {
          query: {
            timeZone: deviceZone(),
            utcOffsetMinutes: -new Date().getTimezoneOffset(),
          },
        },
        { signal },
      ),
  });
