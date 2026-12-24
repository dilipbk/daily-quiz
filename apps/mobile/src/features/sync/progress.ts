import { endpoints, gameRulesSchema, type Progress } from '@repo/contracts';
import {
  DEFAULT_GAME_RULES,
  optimisticProgress,
  parseLocalDate,
  type GameRules,
} from '@repo/game-rules';
import { queryOptions, useQuery } from '@tanstack/react-query';

import { api } from '../../lib/api';
import { deviceZone } from '../../lib/local-day';
import { storage } from '../../lib/storage';
import { type FinishedDaily, useFinished } from './outbox';
import { measureServerTime } from './server-clock';

/** The player's streak and XP, as the server last worked them out for the device's zone. */
export const progressQuery = () =>
  queryOptions({
    queryKey: ['progress'],
    queryFn: async ({ signal }) => {
      const sentAt = Date.now();
      const progress = await api.call(
        endpoints.getProgress,
        {
          query: {
            timeZone: deviceZone(),
            utcOffsetMinutes: -new Date().getTimezoneOffset(),
          },
        },
        { signal },
      );
      measureServerTime(progress.serverTime, sentAt);
      return progress;
    },
  });

/** The rules `/config` last sent, or the built-in ones. */
export function gameRules(): GameRules {
  try {
    return gameRulesSchema.parse(JSON.parse(storage.getString('gameRules') ?? ''));
  } catch {
    return DEFAULT_GAME_RULES;
  }
}

/** `progress` on the device's `date`, with the sessions the server hasn't answered. */
export function withUnsent(progress: Progress, finished: readonly FinishedDaily[], date: string) {
  const pending = finished
    .filter(({ sync }) => sync === 'waiting' || sync === 'failed')
    .map(({ creditedDate, xp }) => ({ date: parseLocalDate(creditedDate), xp }));
  return optimisticProgress(progress, pending, parseLocalDate(date), gameRules());
}

/** The server's progress on the device's `date`, with the sessions it hasn't answered (STK-02, XP-04). */
export function useOptimisticProgress(date: string): Progress | undefined {
  const { data } = useQuery(progressQuery());
  const finished = useFinished();
  return data && withUnsent(data, finished, date);
}
