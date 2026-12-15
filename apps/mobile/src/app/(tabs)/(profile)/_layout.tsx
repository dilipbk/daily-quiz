import { Stack } from 'expo-router/stack';
import { useTranslation } from 'react-i18next';

export { ErrorBoundary } from '../../../lib/errors/error-boundary';

export default function ProfileLayout() {
  const { t } = useTranslation();
  return (
    <Stack>
      <Stack.Screen name="profile" options={{ title: t('tabs.profile') }} />
    </Stack>
  );
}
