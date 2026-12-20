import type { UseQueryResult } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { HostInstance } from 'react-native';

import { useSlowLoad } from '../../design-system/components';
import { announce } from '../../lib/a11y/announce';
import { focusOn } from '../../lib/a11y/focus-on';

/**
 * Where the Global Daily's load stands on Today (DS-04 5.1 to 5.3): the skeleton's slow stages,
 * then `failed` once a request fails, pauses offline or passes 10 s. `step` counts the requests
 * made so far (the session, then its set): each has its own 10 s. Nothing fails while not `enabled`.
 */
export function useDailyLoad(query: UseQueryResult, step: boolean, enabled: boolean) {
  const { t } = useTranslation();
  const [attempt, setAttempt] = useState(0);
  const fetching = query.fetchStatus === 'fetching';
  const slow = useSlowLoad(fetching && !query.isError, attempt * 2 + Number(step));
  const failed =
    enabled && (query.isError || slow === 'timedOut' || (query.isPending && !fetching));
  const errorRef = useRef<HostInstance>(null);
  // Handed over from the skeleton, focus moves to the card's words; otherwise they are said.
  const fromSkeleton = useRef(false);
  useEffect(() => {
    if (!failed) {
      fromSkeleton.current = query.isPending;
      return;
    }
    if (fromSkeleton.current) focusOn(errorRef.current);
    else announce(t('today.daily.error'));
  }, [failed, query.isPending, t]);
  return {
    stage: failed || slow === 'timedOut' ? ('failed' as const) : slow,
    retrying: query.isError && fetching,
    errorRef,
    retry: () => {
      setAttempt(attempt + 1);
      void query.refetch();
    },
  };
}
