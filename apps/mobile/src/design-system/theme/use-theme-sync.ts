import { useEffect, useState } from 'react';
import { AccessibilityInfo, AppState, Platform, useColorScheme } from 'react-native';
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

/** Applies the theme for the stored preference, the system scheme and the system contrast. */
export function useThemeSync() {
  const [preference] = useMMKVString('theme', storage);
  const colorScheme = useColorScheme();
  const [highContrast, setHighContrast] = useState(false);

  // The contrast settings send no change event, so they are read again on each return to the app.
  useEffect(() => {
    const read = () => void readHighContrast().then(setHighContrast);
    read();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') read();
    });
    return () => {
      subscription.remove();
    };
  }, []);

  const name = themeFor(preference, colorScheme, highContrast);
  useEffect(() => {
    UnistylesRuntime.setTheme(name);
  }, [name]);
}
