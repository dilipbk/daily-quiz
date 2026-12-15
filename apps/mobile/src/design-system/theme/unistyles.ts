import { themes } from '@repo/design-tokens';
import { Appearance } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { storage } from '../../lib/storage';
import { themeFor } from './theme-for';

type AppThemes = typeof themes;

declare module 'react-native-unistyles' {
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type -- Unistyles reads its theme types from this merged interface
  export interface UnistylesThemes extends AppThemes {}
}

// Adaptive themes are off: Unistyles knows light and dark only, and the app has four (ADR 0033).
// `useThemeSync` keeps the theme current after launch.
StyleSheet.configure({
  themes,
  settings: {
    initialTheme: () => themeFor(storage.getString('theme'), Appearance.getColorScheme(), false),
  },
});
