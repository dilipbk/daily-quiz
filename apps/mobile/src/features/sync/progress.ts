import { endpoints, gameRulesSchema, type Progress } from '@repo/contracts';
import {
  cappedPendingXp,
  DEFAULT_GAME_RULES,
  optimisticStreak,
  optimisticXp,
  parseLocalDate,
  type GameRules,
} from '@repo/game-rules';
import { queryOptions, useQuery } from '@tanstack/react-query';

import { api } from '../../lib/api';
import { deviceZone } from '../../lib/local-day';
import { storage } from '../../lib/storage';
import { useFinished } from './outbox';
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

/**
 * The server's progress with the sessions it hasn't answered yet: a day added for each day they
 * credit (STK-02), and their XP capped per local day (XP-04). The server's figures replace them.
 */
export function useOptimisticProgress(): Progress | undefined {
  const { data } = useQuery(progressQuery());
  const unsent = useFinished().filter(({ sync }) => sync === 'waiting' || sync === 'failed');
  if (!data) return undefined;
  const rules = gameRules();
  const days = [...new Set(unsent.map(({ creditedDate }) => creditedDate))].sort();
  const streak = days.reduce((streak, date) => {
    const current = optimisticStreak(streak, date);
    return {
      ...streak,
      current,
      best: Math.max(streak.best, current),
      lastCreditedDate:
        streak.lastCreditedDate !== null && streak.lastCreditedDate > date
          ? streak.lastCreditedDate
          : date,
    };
  }, data.streak);
  const xp = unsent.map(({ creditedDate, xp }) => ({ date: parseLocalDate(creditedDate), xp }));
  return {
    ...data,
    streak,
    xp: {
      total: optimisticXp(data.xp.total, xp, rules),
      today: data.xp.today + (cappedPendingXp(xp, rules).get(parseLocalDate(data.asOfDate)) ?? 0),
    },
  };
}
