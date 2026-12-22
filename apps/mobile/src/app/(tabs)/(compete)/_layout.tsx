import { Stack } from 'expo-router/stack';
import { useTranslation } from 'react-i18next';

import { stackScreenOptions } from '../../../features/shell';

export { ErrorBoundary } from '../../../lib/errors/error-boundary';

export default function CompeteLayout() {
  const { t } = useTranslation();
  return (
    <Stack screenOptions={stackScreenOptions}>
      <Stack.Screen name="compete" options={{ title: t('tabs.compete') }} />
    </Stack>
  );
}
