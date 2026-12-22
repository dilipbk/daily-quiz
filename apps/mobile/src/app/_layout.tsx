import * as Sentry from '@sentry/react-native';
import { focusManager, QueryClientProvider } from '@tanstack/react-query';
import { DefaultTheme, ThemeProvider } from 'expo-router/react-navigation';
import { Stack } from 'expo-router/stack';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { useAppFonts } from '../design-system/theme/fonts';
import { useThemeSync } from '../design-system/theme/use-theme-sync';
import { stackScreenOptions, useGuest, useOfflineAnnouncement } from '../features/shell';
import { useOutboxSync, usePrefetch } from '../features/sync';
import { queryClient } from '../lib/api/query-client';
import { env } from '../lib/env';
import { refreshFlags } from '../lib/flags/flags';
import { syncLanguage } from '../lib/i18n';
import { initReporter } from '../lib/reporter';

export { ErrorBoundary } from '../lib/errors/error-boundary';

// A quiz opened by a link has Today behind it.
export const unstable_settings = { anchor: '(tabs)' };

initReporter(env.sentryDsn, env.appEnv);

function RootLayout() {
  const { t } = useTranslation();
  const { theme, rt } = useUnistyles();
  const fontsLoaded = useAppFonts();
  useThemeSync();
  useOfflineAnnouncement();
  useGuest();
  useOutboxSync();
  usePrefetch();

  // After the first frame and on each return to the app: never ahead of rendering (roadmap §7).
  useEffect(() => {
    const refresh = () => {
      void refreshFlags();
      syncLanguage();
    };
    refresh();
    const subscription = AppState.addEventListener('change', (state) => {
      focusManager.setFocused(state === 'active');
      if (state !== 'active') return;
      refresh();
    });
    return () => {
      subscription.remove();
    };
  }, []);

  if (!fontsLoaded) return null;

  const { colors } = theme;
  const dark = rt.themeName === 'dark' || rt.themeName === 'hcDark';
  return (
    <GestureHandlerRootView style={styles.root}>
      <KeyboardProvider>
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
              fonts: DefaultTheme.fonts,
            }}
          >
            <Stack screenOptions={stackScreenOptions}>
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen
                name="play/[sessionId]"
                options={{
                  presentation: 'fullScreenModal',
                  headerShown: false,
                  gestureEnabled: false,
                }}
              />
              <Stack.Screen
                name="username"
                options={{
                  title: t('username.title'),
                  headerBackTitle: t('tabs.today'),
                  headerBackButtonDisplayMode: 'minimal',
                }}
              />
              <Stack.Screen name="dev" options={{ title: t('dev.title') }} />
            </Stack>
            <StatusBar style={dark ? 'light' : 'dark'} />
          </ThemeProvider>
        </QueryClientProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });

// Without a DSN Sentry never started, so there is nothing to wrap.
export default env.sentryDsn ? Sentry.wrap(RootLayout) : RootLayout;
