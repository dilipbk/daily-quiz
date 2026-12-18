import { Stack } from 'expo-router/stack';
import { useTranslation } from 'react-i18next';

import { StreakHeader } from '../../../features/daily';
import { useFlag } from '../../../lib/flags/flags';

export { ErrorBoundary } from '../../../lib/errors/error-boundary';

export default function TodayLayout() {
  const { t } = useTranslation();
  const globalDaily = useFlag('globalDaily');
  return (
    <Stack>
      <Stack.Screen
        name="index"
        options={{
          title: t('tabs.today'),
          headerLargeTitleEnabled: true,
          headerRight: globalDaily ? () => <StreakHeader /> : undefined,
        }}
      />
    </Stack>
  );
}
