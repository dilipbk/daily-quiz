import { endpoints, type Session } from '@repo/contracts';
import { queryOptions } from '@tanstack/react-query';

import { api } from '../../lib/api';
import { queryClient } from '../../lib/api/query-client';
import { keepSession, keepSet, keptSession, keptSet } from '../sync/kept';
import { settle } from '../sync/outbox';
import { measureServerTime } from '../sync/server-clock';

export type GlobalDailySession = Extract<Session, { source: 'global_daily' }>;

/**
 * The player's session of a date's Global Daily. The API makes it once, so asking again is safe.
 * Each answer is kept for offline play (OFF-01), and a completed one settles its outbox record.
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
      if (session.result) settle(session.id, { result: session.result });
      return session;
    },
    initialData: () => keptSession(date)?.session,
    initialDataUpdatedAt: () => keptSession(date)?.keptAt,
  });

/** The questions a session plays. They never change under one content version. */
export const globalDailySetQuery = (session: GlobalDailySession) =>
  queryOptions({
    queryKey: ['dailySet', session.date, session.contentVersion],
    queryFn: async ({ signal }) => {
      const { date, contentVersion } = session;
      const set = await api.call(
        endpoints.getGlobalDailySet,
        { params: { date, contentVersion } },
        { signal },
      );
      keepSet(session, set);
      return set;
    },
    staleTime: Infinity,
    initialData: () => keptSet(session)?.set,
    initialDataUpdatedAt: () => keptSet(session)?.keptAt,
  });

/** A session this device has asked for. No endpoint returns one by its id. */
export const cachedSession = (sessionId: string) =>
  queryClient
    .getQueriesData<GlobalDailySession>({ queryKey: ['session'] })
    .map(([, session]) => session)
    .find((session) => session?.id === sessionId);

export { progressQuery } from '../sync/progress';
