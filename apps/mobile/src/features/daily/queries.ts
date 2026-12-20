import { endpoints, type Session } from '@repo/contracts';
import { queryOptions } from '@tanstack/react-query';

import { api } from '../../lib/api';

/** The player's username and avatar (ADR 0131). */
export const profileQuery = () =>
  queryOptions({
    queryKey: ['profile'],
    queryFn: ({ signal }) => api.call(endpoints.getProfile, {}, { signal }),
  });

export type Daily5Session = Extract<Session, { source: 'daily_5' }>;

/** The player's Daily 5 of a date (D5-01). The API makes it once, so asking again is safe. */
export const daily5SessionQuery = (date: string) =>
  queryOptions({
    queryKey: ['session', 'daily_5', date],
    queryFn: ({ signal }) =>
      api.call(
        endpoints.createSession,
        { body: { source: 'daily_5', date } },
        { signal },
      ) as Promise<Daily5Session>,
  });
