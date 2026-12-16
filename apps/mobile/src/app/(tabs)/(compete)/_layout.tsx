import { Stack } from 'expo-router/stack';
import { useTranslation } from 'react-i18next';

export { ErrorBoundary } from '../../../lib/errors/error-boundary';

export default function CompeteLayout() {
  const { t } = useTranslation();
  return (
    <Stack>
      <Stack.Screen name="compete" options={{ title: t('tabs.compete') }} />
    </Stack>
  );
}
