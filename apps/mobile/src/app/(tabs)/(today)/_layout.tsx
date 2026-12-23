import { Stack } from 'expo-router/stack';
import { useTranslation } from 'react-i18next';

import { stackScreenOptions } from '../../../features/shell';
import { useFlag } from '../../../lib/flags/flags';

export { ErrorBoundary } from '../../../lib/errors/error-boundary';

export default function TodayLayout() {
  const { t } = useTranslation();
  // The new Today has no header on either platform (ADR 0137 decision 6).
  const headerShown = !useFlag('globalDaily');
  return (
    <Stack screenOptions={stackScreenOptions}>
      <Stack.Screen name="index" options={{ title: t('tabs.today'), headerShown }} />
    </Stack>
  );
}
