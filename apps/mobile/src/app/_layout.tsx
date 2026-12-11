import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { NativeTabs } from 'expo-router/native-tabs';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

const queryClient = new QueryClient();

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <QueryClientProvider client={queryClient}>
        <NativeTabs>
          <NativeTabs.Trigger name="index">
            {/* eslint-disable-next-line repo/i18n-only-text -- FND-05 smoke shell's tab; FE-01 replaces this layout and its i18n names the tab */}
            <NativeTabs.Trigger.Label>Shell</NativeTabs.Trigger.Label>
            <NativeTabs.Trigger.Icon sf="checklist" md="checklist" />
          </NativeTabs.Trigger>
        </NativeTabs>
        <StatusBar style="auto" />
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}
