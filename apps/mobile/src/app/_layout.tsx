import * as Sentry from '@sentry/react-native';
import { QueryClientProvider } from '@tanstack/react-query';
import { DefaultTheme, ThemeProvider } from 'expo-router/react-navigation';
import { Stack } from 'expo-router/stack';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { useAppFonts } from '../design-system/theme/fonts';
import { headerFonts } from '../design-system/theme/header-fonts';
import { useThemeSync } from '../design-system/theme/use-theme-sync';
import { queryClient } from '../lib/api/query-client';
import { env } from '../lib/env';
import { refreshFlags } from '../lib/flags/flags';
import { syncLanguage } from '../lib/i18n';
import { initReporter } from '../lib/reporter';

export { ErrorBoundary } from '../lib/errors/error-boundary';

initReporter(env.sentryDsn, env.appEnv);

// Each family is one weight's file, so the weight stays the default one.
const font = (fontFamily: string) => ({ ...DefaultTheme.fonts.regular, fontFamily });

function RootLayout() {
  const { t } = useTranslation();
  const { theme, rt } = useUnistyles();
  const fontsLoaded = useAppFonts();
  useThemeSync();

  // After the first frame and on each return to the app: never ahead of rendering (roadmap §7).
  useEffect(() => {
    const refresh = () => {
      void refreshFlags(env.apiUrl);
      syncLanguage();
    };
    refresh();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => {
      subscription.remove();
    };
  }, []);

  if (!fontsLoaded) return null;

  const { colors, type } = theme;
  const dark = rt.themeName === 'dark' || rt.themeName === 'hcDark';
  return (
    <GestureHandlerRootView style={styles.root}>
      <QueryClientProvider client={queryClient}>
        {/* Native headers and tab bars take their colours and fonts from here. */}
        <ThemeProvider
          value={{
            dark,
            colors: {
              primary: colors.brand,
              background: colors.bg,
              card: colors.bg,
              text: colors.textPrimary,
              border: colors.border,
              notification: colors.errorFill,
            },
            fonts: {
              ...DefaultTheme.fonts,
              regular: font(type.body.fontFamily),
              medium: font(type.caption.fontFamily),
              bold: font(type.headline.fontFamily),
              heavy: font(type.title1.fontFamily),
            },
          }}
        >
          <Stack screenOptions={headerFonts}>
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="dev" options={{ title: t('dev.title') }} />
          </Stack>
          <StatusBar style={dark ? 'light' : 'dark'} />
        </ThemeProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });

// Without a DSN Sentry never started, so there is nothing to wrap.
export default env.sentryDsn ? Sentry.wrap(RootLayout) : RootLayout;
