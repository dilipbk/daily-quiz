import { localDateOf, nextDateAt } from '@repo/game-rules';
import { focusManager } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';

import { deviceZone } from '../../lib/local-day';

const MINUTE_MS = 60_000;

/** Wakes on each minute's turn, and on a return to the app, where the zone may have changed. */
function onMinute(onChange: () => void) {
  let timer: ReturnType<typeof setTimeout>;
  const wait = () => {
    timer = setTimeout(
      () => {
        onChange();
        wait();
      },
      MINUTE_MS - (Date.now() % MINUTE_MS),
    );
  };
  wait();
  const unsubscribe = focusManager.subscribe(onChange);
  return () => {
    clearTimeout(timer);
    unsubscribe();
  };
}

const snapshot = () => `${String(Math.floor(Date.now() / MINUTE_MS))} ${deviceZone()}`;

/**
 * The device's date and hour, and the whole minutes left in the date (DLY-04). A date turns on a
 * minute, so this changes once a minute at most. 0 minutes left is the last minute.
 */
export function useLocalDay() {
  const minuteAndZone = useSyncExternalStore(onMinute, snapshot, snapshot);
  const space = minuteAndZone.indexOf(' ');
  const now = Number(minuteAndZone.slice(0, space)) * MINUTE_MS;
  const zone = minuteAndZone.slice(space + 1);
  return {
    now,
    date: localDateOf(now, zone),
    hour: new Date(now).getHours(),
    minutesLeft: (nextDateAt(now, zone) - now) / MINUTE_MS - 1,
  };
}
