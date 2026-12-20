import { useMMKVString } from 'react-native-mmkv';

import { useLargeText } from '../design-system/use-large-text';
import { storage } from './storage';

/** The player's timer (A11Y-08). It never changes a score (D13). */
export type TimerSetting = 'standard' | 'x1.5' | 'x2' | 'untimed';

export const timerSettings: readonly TimerSetting[] = ['standard', 'x1.5', 'x2', 'untimed'];
/** shortcut: set from the dev screen until FE-20 builds Settings, Play, Timer. */
export const timerSettingKey = 'timerSetting';

/** How many times the Standard limit the clock runs; Untimed has no clock. */
export const timerFactor = { standard: 1, 'x1.5': 1.5, x2: 2, untimed: null } as const;

/** The player's choice, or Untimed at the accessibility text sizes and Standard otherwise (ADR 0115). */
export function useTimerSetting(): TimerSetting {
  const [stored] = useMMKVString(timerSettingKey, storage);
  const largeText = useLargeText();
  const chosen = timerSettings.find((setting) => setting === stored);
  return chosen ?? (largeText ? 'untimed' : 'standard');
}
