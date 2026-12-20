import { endpoints } from '@repo/contracts';
import type { DailyGoalTier } from '@repo/game-rules';
import { useMMKVString } from 'react-native-mmkv';

import { api } from '../../lib/api';
import { queryClient } from '../../lib/api/query-client';
import { storage } from '../../lib/storage';

// A goal the player picked and the server hasn't confirmed: shown at once, kept on the device
// and sent again until it lands (DS-04 board 6). Never the outbox: a goal is not a result.
const pendingKey = 'pendingDailyGoal';

export const usePendingGoal = () =>
  useMMKVString(pendingKey, storage)[0] as DailyGoalTier | undefined;

/** Sends the goal waiting on the device, if any. A failure keeps it for the next try. */
export async function sendPendingGoal() {
  const tier = storage.getString(pendingKey) as DailyGoalTier | undefined;
  if (!tier) return;
  try {
    await api.call(endpoints.updateMe, { body: { dailyGoal: tier } });
  } catch {
    return;
  }
  // A newer pick waits for its own send.
  if (storage.getString(pendingKey) === tier) storage.remove(pendingKey);
  await queryClient.invalidateQueries({ queryKey: ['progress'] });
}

export function pickGoal(tier: DailyGoalTier) {
  storage.set(pendingKey, tier);
  void sendPendingGoal();
}
