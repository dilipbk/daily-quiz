import { useQuery } from '@tanstack/react-query';

import { globalDailySessionQuery, resultOfSession, useFinished, useProgress } from '../session';

/** Today's eight: its session, the answers so far, and how it went, here or on another phone. */
export function useEight(date: string) {
  const query = useQuery(globalDailySessionQuery(date));
  const session = query.data;
  const kept = useFinished().find(
    (daily) => daily.source === 'global_daily' && daily.date === date,
  );
  const result = resultOfSession(session);
  const progress = useProgress(session?.id ?? '');
  const answers = progress?.answers ?? [];
  return {
    query,
    session,
    kept,
    result,
    progress,
    begun: answers.length > 0,
    marks: kept?.marks ?? result?.marks,
    sessionId: kept?.sessionId ?? session?.id,
  };
}
