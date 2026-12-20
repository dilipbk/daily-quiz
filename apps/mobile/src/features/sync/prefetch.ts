import { addDays, localDateOf, nextDateAt } from '@repo/game-rules';

import { queryClient } from '../../lib/api/query-client';
import { getFlag } from '../../lib/flags/flags';
import { deviceZone } from '../../lib/local-day';
import { useWake } from '../../lib/use-wake';
import { globalDailySessionQuery, globalDailySetQuery } from '../session/queries';
import { keptSession, keptSet, pruneKept } from './kept';

// The prefetch of today's and tomorrow's Global Daily (OFF-01, DLY-07), at a random time so that
// devices don't all ask at once (roadmap §7, spec §15.4; ADR 0130).

/** After launch, a return to the app or a reconnection: a push burst spreads over a minute. */
const afterWakeMs = [5000, 60_000] as const;
/** After the date turns with the app open: local midnight is no spike. */
const afterMidnightMs = [0, 15 * 60_000] as const;

/** Fetches and keeps each of today and tomorrow that isn't kept. A failure waits for the next try. */
export async function prefetchDailies() {
  pruneKept();
  const today = localDateOf(Date.now(), deviceZone());
  for (const date of [today, addDays(today, 1)]) {
    try {
      const kept = keptSession(date);
      const session = kept?.session ?? (await queryClient.query(globalDailySessionQuery(date)));
      if (!keptSet(session)) await queryClient.query(globalDailySetQuery(session));
    } catch {
      // Offline, or tomorrow isn't published yet: the next wake asks again.
    }
  }
}

let timer: ReturnType<typeof setTimeout> | undefined;
let midnight: ReturnType<typeof setTimeout> | undefined;

function prefetchWithin([minMs, maxMs]: readonly [number, number]) {
  clearTimeout(timer);
  timer = setTimeout(
    () => {
      void prefetchDailies().finally(wakeAtMidnight);
    },
    minMs + Math.random() * (maxMs - minMs),
  );
}

function wakeAtMidnight() {
  clearTimeout(midnight);
  const now = Date.now();
  midnight = setTimeout(
    () => {
      prefetchWithin(afterMidnightMs);
    },
    nextDateAt(now, deviceZone()) - now,
  );
}

/** Schedules a prefetch, while the Global Daily is on: its flag is the kill switch. */
export function wakePrefetch() {
  if (!getFlag('globalDaily')) return;
  prefetchWithin(afterWakeMs);
  wakeAtMidnight();
}

/** For the root layout only. */
export const usePrefetch = () => {
  useWake(wakePrefetch);
};
