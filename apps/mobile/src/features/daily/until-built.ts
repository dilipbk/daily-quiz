import type { Challenge } from '@repo/contracts';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useMMKVString } from 'react-native-mmkv';

import { storage } from '../../lib/storage';
import { useFinished } from '../sync';
import { challengesQuery } from './queries';

const backFrom = ['challengeWon', 'challengeLost', 'challengeDrawn'];

/**
 * What only the fake server's scenarios show, until its ticket builds it.
 *
 * shortcut: `back` is the challenge the player is back from, which FE-17 names once it plays one;
 * `share` is whether Share has somewhere to go, which FE-18 gives it.
 */
export function useUntilBuilt() {
  const [stored = ''] = useMMKVString('scenario', storage);
  const scenario = __DEV__ ? stored : '';
  const isLate = scenario === 'challengeLate';
  const isBack = backFrom.includes(scenario);
  const { data, refetch } = useQuery({
    ...challengesQuery('finished'),
    enabled: isBack || isLate,
  });
  const [first] = data?.items ?? [];

  // The late result comes with the next one that syncs. FE-17 finds it in the outbox itself.
  const synced = useFinished().filter(({ sync }) => sync === 'synced').length;
  useEffect(() => {
    if (isLate && synced > 0) void refetch();
  }, [isLate, synced, refetch]);
  const waits = isLate && data !== undefined && !first;
  // Only a result this launch has waited for is news: a restart doesn't tell it again.
  const [waited, setWaited] = useState(false);
  if (waits && !waited) setWaited(true);

  const back: Challenge | undefined = isBack || waited ? first : undefined;
  return {
    back,
    /** The result came after the way back, so it moves no focus. */
    isLate,
    /** Who won isn't known yet. */
    waits,
    share: isBack || scenario === 'dayDone',
  };
}
