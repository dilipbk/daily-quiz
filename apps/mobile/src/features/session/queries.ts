import { endpoints, type Session } from '@repo/contracts';
import { queryOptions, skipToken } from '@tanstack/react-query';

import { api } from '../../lib/api';
import { queryClient } from '../../lib/api/query-client';
import { keepSession, keepSet, keptSession, keptSet } from '../sync/kept';
import { measureServerTime } from '../sync/server-clock';

export type GlobalDailySession = Extract<Session, { source: 'global_daily' }>;

/**
 * The player's session of a date's Global Daily. The API makes it once, so asking again is safe.
 * Each answer is kept for offline play (OFF-01).
 */
export const globalDailySessionQuery = (date: string) =>
  queryOptions({
    queryKey: ['session', 'global_daily', date],
    queryFn: async ({ signal }) => {
      const sentAt = Date.now();
      const session = (await api.call(
        endpoints.createSession,
        { body: { source: 'global_daily', date } },
        { signal },
      )) as GlobalDailySession;
      measureServerTime(session.serverTime, sentAt);
      keepSession(session);
      return session;
    },
    initialData: () => keptSession(date)?.session,
    initialDataUpdatedAt: () => keptSession(date)?.keptAt,
  });

/** The questions a session plays, once there is one. They never change under one content version. */
export const globalDailySetQuery = (session: GlobalDailySession | undefined) =>
  queryOptions({
    queryKey: ['dailySet', session?.date, session?.contentVersion],
    queryFn: session
      ? async ({ signal }) => {
          const { date, contentVersion } = session;
          const set = await api.call(
            endpoints.getGlobalDailySet,
            { params: { date, contentVersion } },
            { signal },
          );
          keepSet(session, set);
          return set;
        }
      : skipToken,
    staleTime: Infinity,
    initialData: () => (session ? keptSet(session)?.set : undefined),
    initialDataUpdatedAt: () => (session ? keptSet(session)?.keptAt : undefined),
  });

/** The result of a daily that was finished, here or on another device, as the server keeps it. */
export const resultOfSession = (session: Session | undefined) =>
  session?.result && {
    marks: session.result.evaluation.grades.map(({ status }) => status === 'correct'),
    creditedDate: session.result.creditedDate,
    percentile: session.result.percentile,
  };

/** A session this device has asked for. No endpoint returns one by its id. */
export const cachedSession = (sessionId: string) =>
  queryClient
    .getQueriesData<Session>({ queryKey: ['session'] })
    .map(([, session]) => session)
    .find((session) => session?.id === sessionId);

export { progressQuery } from '../sync/progress';
