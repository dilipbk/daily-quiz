import { endpoints, type ChallengeStatus, type Session } from '@repo/contracts';
import { queryOptions } from '@tanstack/react-query';

import { api } from '../../lib/api';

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

/** The player's challenges with one status, first page: `to_play` is "Your turn" (CHL-03). */
export const challengesQuery = (status: ChallengeStatus) =>
  queryOptions({
    queryKey: ['challenges', status],
    queryFn: ({ signal }) => api.call(endpoints.listChallenges, { query: { status } }, { signal }),
  });

/** A quiz's title and domain, for a session of it left midway. */
export const quizQuery = (quizId: string) =>
  queryOptions({
    queryKey: ['quiz', quizId],
    queryFn: ({ signal }) => api.call(endpoints.getQuiz, { params: { quizId } }, { signal }),
  });
