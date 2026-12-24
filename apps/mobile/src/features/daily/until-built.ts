import type { Challenge } from '@repo/contracts';
import { useQuery } from '@tanstack/react-query';
import { useMMKVString } from 'react-native-mmkv';

import { storage } from '../../lib/storage';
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
  const isBack = backFrom.includes(scenario);
  const { data } = useQuery({ ...challengesQuery('finished'), enabled: isBack });
  const [first] = data?.items ?? [];
  const back: Challenge | undefined = isBack ? first : undefined;
  return { back, share: isBack || scenario === 'dayDone' };
}
