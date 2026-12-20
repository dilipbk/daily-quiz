import { endpoints, type Progress } from '@repo/contracts';
import { DEFAULT_GAME_RULES, type DailyGoalTier } from '@repo/game-rules';
import { onlineManager } from '@tanstack/react-query';
import { useMMKVString } from 'react-native-mmkv';

import { api } from '../../lib/api';
import { ApiError } from '../../lib/api/api-error';
import { goalStore, queryClient } from '../../lib/api/query-client';
import { i18n } from '../../lib/i18n';
import { showToast } from '../shell';

// shortcut: the targets are the shipped game rules; read /config's tunables once the app has them (FE-07).
export const goalTargets = DEFAULT_GAME_RULES.dailyGoal;

// A goal the player picked and the server hasn't confirmed: shown at once, kept on the device
// and sent again until it lands (DS-04 board 6). Never the outbox: a goal is not a result.
const pendingKey = 'pendingDailyGoal';
const retryMs = 30_000;

export const usePendingGoal = () =>
  useMMKVString(pendingKey, goalStore)[0] as DailyGoalTier | undefined;

/** A refusal a resend can't change: a 4xx other than 408 and 429, as for the outbox (ADR 0130). */
const refused = (error: unknown) =>
  error instanceof ApiError &&
  error.status !== undefined &&
  error.status >= 400 &&
  error.status < 500 &&
  error.status !== 408 &&
  error.status !== 429;

let retry: ReturnType<typeof setTimeout> | undefined;
function retryLater() {
  retry ??= setTimeout(() => {
    retry = undefined;
    void sendPendingGoal();
  }, retryMs);
}

const forget = (tier: DailyGoalTier) => {
  // A newer pick waits for its own send.
  if (goalStore.getString(pendingKey) === tier) goalStore.remove(pendingKey);
};

/** Sends the goal waiting on the device, if any. */
export async function sendPendingGoal() {
  const tier = goalStore.getString(pendingKey) as DailyGoalTier | undefined;
  if (!tier) return;
  try {
    await api.call(endpoints.updateMe, { body: { dailyGoal: tier } });
  } catch (error) {
    if (refused(error)) {
      forget(tier);
      showToast({ kind: 'error', icon: 'alert', message: i18n.t('today.goal.saveFailed') });
      await queryClient.invalidateQueries({ queryKey: ['progress'] });
    } else if (
      error instanceof ApiError &&
      (error.status ?? 0) >= 500 &&
      onlineManager.isOnline()
    ) {
      retryLater();
    }
    return;
  }
  // Into the cache before the pick goes, so the ring never steps back to the old goal.
  queryClient.setQueryData<Progress>(
    ['progress'],
    (progress) => progress && { ...progress, dailyGoal: { tier, target: goalTargets[tier] } },
  );
  forget(tier);
  await queryClient.invalidateQueries({ queryKey: ['progress'] });
}

export function pickGoal(tier: DailyGoalTier) {
  goalStore.set(pendingKey, tier);
  void sendPendingGoal();
}
