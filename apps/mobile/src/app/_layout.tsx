import * as Sentry from '@sentry/react-native';
import { focusManager, QueryClientProvider } from '@tanstack/react-query';
import { addNetworkStateListener } from 'expo-network';
import { DefaultTheme, ThemeProvider } from 'expo-router/react-navigation';
import { Stack } from 'expo-router/stack';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { useAppFonts } from '../design-system/theme/fonts';
import { useThemeSync } from '../design-system/theme/use-theme-sync';
import { useOfflineAnnouncement } from '../features/shell';
import { api } from '../lib/api';
import { queryClient } from '../lib/api/query-client';
import { env } from '../lib/env';
import { refreshFlags } from '../lib/flags/flags';
import { syncLanguage } from '../lib/i18n';
import { initReporter } from '../lib/reporter';

export { ErrorBoundary } from '../lib/errors/error-boundary';

initReporter(env.sentryDsn, env.appEnv);

// A failure waits for the next trigger: a change of connection, a return to the app, or a player's query.
const ensureGuest = () => void api.ensureGuest().catch(() => undefined);

function RootLayout() {
  const { t } = useTranslation();
  const { theme, rt } = useUnistyles();
  const fontsLoaded = useAppFonts();
  useThemeSync();
  useOfflineAnnouncement();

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
      ensureGuest();
    });
    return () => {
      subscription.remove();
    };
  }, []);

  // Offline too: the first launch makes its device credential, and a connection its guest (ONB-02).
  // Every change of connection counts: out of airplane mode, Android connects before it has a route.
  useEffect(() => {
    ensureGuest();
    const subscription = addNetworkStateListener(({ isConnected }) => {
      if (isConnected !== false) ensureGuest();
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
          <Stack>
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
