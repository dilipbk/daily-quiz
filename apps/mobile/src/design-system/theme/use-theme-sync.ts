import { useEffect, useState } from 'react';
import { AccessibilityInfo, Platform, useColorScheme } from 'react-native';
import { useMMKVString } from 'react-native-mmkv';
import { UnistylesRuntime } from 'react-native-unistyles';

import { storage } from '../../lib/storage';
import { themeFor } from './theme-for';

const readHighContrast = (): Promise<boolean> =>
  Platform.select({
    ios: () => AccessibilityInfo.isDarkerSystemColorsEnabled(),
    android: () => AccessibilityInfo.isHighTextContrastEnabled(),
    default: () => Promise.resolve(false),
  })();

const contrastChanged = Platform.select({
  ios: 'darkerSystemColorsChanged',
  android: 'highTextContrastChanged',
  default: undefined,
} as const);

/** Applies the theme for the stored preference, the system scheme and the system contrast. */
export function useThemeSync() {
  const [preference] = useMMKVString('theme', storage);
  const colorScheme = useColorScheme();
  const [highContrast, setHighContrast] = useState(false);

  // Read once, then follow the platform's change event; web has neither.
  useEffect(() => {
    void readHighContrast().then(setHighContrast);
    if (!contrastChanged) return;
    const subscription = AccessibilityInfo.addEventListener(contrastChanged, setHighContrast);
    return () => {
      subscription.remove();
    };
  }, []);

  const name = themeFor(preference, colorScheme, highContrast);
  useEffect(() => {
    UnistylesRuntime.setTheme(name);
  }, [name]);
}
