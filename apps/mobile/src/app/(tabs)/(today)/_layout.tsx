import { Stack } from 'expo-router/stack';
import { useTranslation } from 'react-i18next';

export { ErrorBoundary } from '../../../lib/errors/error-boundary';

export default function TodayLayout() {
  const { t } = useTranslation();
  return (
    <Stack>
      <Stack.Screen
        name="index"
        options={{ title: t('tabs.today'), headerLargeTitleEnabled: true }}
      />
    </Stack>
  );
}
