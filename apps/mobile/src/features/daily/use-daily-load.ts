import type { UseQueryResult } from '@tanstack/react-query';
import { useState } from 'react';

import { useSlowLoad } from '../../design-system/components';

/**
 * Where the Global Daily's load stands on Today: its slow stages, then `failed` once a request
 * fails, pauses offline or passes 10 s. `step` counts the requests made so far (the session, then
 * its set): each has its own 10 s. Nothing fails while not `enabled`.
 */
export function useDailyLoad(query: UseQueryResult, step: boolean, enabled: boolean) {
  const [attempt, setAttempt] = useState(0);
  const fetching = query.fetchStatus === 'fetching';
  const slow = useSlowLoad(fetching && !query.isError, attempt * 2 + Number(step));
  const failed =
    enabled && (query.isError || slow === 'timedOut' || (query.isPending && !fetching));
  return {
    stage: failed || slow === 'timedOut' ? ('failed' as const) : slow,
    retrying: query.isError && fetching,
    retry: () => {
      setAttempt(attempt + 1);
      void query.refetch();
    },
  };
}
