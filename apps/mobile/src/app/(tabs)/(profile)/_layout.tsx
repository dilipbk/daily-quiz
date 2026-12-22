import { Stack } from 'expo-router/stack';
import { useTranslation } from 'react-i18next';

import { stackScreenOptions } from '../../../features/shell';

export { ErrorBoundary } from '../../../lib/errors/error-boundary';

export default function ProfileLayout() {
  const { t } = useTranslation();
  return (
    <Stack screenOptions={stackScreenOptions}>
      <Stack.Screen name="profile" options={{ title: t('tabs.profile') }} />
    </Stack>
  );
}
