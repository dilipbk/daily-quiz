import { useEffect, useSyncExternalStore } from 'react';

let ink: string | undefined;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
function setInk(next: string | undefined) {
  ink = next;
  for (const listener of listeners) listener();
}

/** Tells the tab bar, which floats over Today's seabed, which ink can be read there. */
export function useTellTabBar(next: string) {
  useEffect(() => {
    setInk(next);
    return () => {
      setInk(undefined);
    };
  }, [next]);
}

/** The ink for the selected tab over Today's picture, or nothing while Today isn't drawn. */
export const useTodayInk = () => useSyncExternalStore(subscribe, () => ink);
