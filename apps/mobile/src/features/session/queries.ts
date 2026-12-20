import { endpoints, type Session } from '@repo/contracts';
import { queryOptions, skipToken } from '@tanstack/react-query';

import { api } from '../../lib/api';
import { queryClient } from '../../lib/api/query-client';
import { deviceZone } from '../../lib/local-day';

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

/** The questions a session plays, once there is one. They never change under one content version. */
export const globalDailySetQuery = (session: GlobalDailySession | undefined) =>
  queryOptions({
    queryKey: ['dailySet', session?.date, session?.contentVersion],
    queryFn: session
      ? ({ signal }) =>
          api.call(
            endpoints.getGlobalDailySet,
            { params: { date: session.date, contentVersion: session.contentVersion } },
            { signal },
          )
      : skipToken,
    staleTime: Infinity,
  });

/** A session this device has asked for. No endpoint returns one by its id. */
export const cachedSession = (sessionId: string) =>
  queryClient
    .getQueriesData<Session>({ queryKey: ['session'] })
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
