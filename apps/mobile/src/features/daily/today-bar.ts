import type { TodayColors } from '@repo/design-tokens';
import { usePathname } from 'expo-router';
import { useEffect, useSyncExternalStore } from 'react';

let colors: TodayColors | undefined;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
function setColors(next: TodayColors | undefined) {
  colors = next;
  for (const listener of listeners) listener();
}

/** Tells the tab bar, which floats over Today's seabed, the colours of the page. */
export function useTellTabBar(next: TodayColors) {
  useEffect(() => {
    setColors(next);
    return () => {
      setColors(undefined);
    };
  }, [next]);
}

/** The colours the tab bar floats over, or nothing unless Today is on screen. */
export function useTodayBar() {
  const drawn = useSyncExternalStore(subscribe, () => colors);
  return usePathname() === '/' ? drawn : undefined;
}
