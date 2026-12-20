import { Stack } from 'expo-router/stack';
import { useTranslation } from 'react-i18next';
import { Platform } from 'react-native';

import { TodayHeader, TodayHeaderRight } from '../../../features/daily';
import { stackScreenOptions } from '../../../features/shell';
import { useFlag } from '../../../lib/flags/flags';

export { ErrorBoundary } from '../../../lib/errors/error-boundary';

export default function TodayLayout() {
  const { t } = useTranslation();
  const globalDaily = useFlag('globalDaily');
  return (
    <Stack screenOptions={stackScreenOptions}>
      <Stack.Screen
        name="index"
        options={{
          title: t('tabs.today'),
          headerRight: globalDaily ? () => <TodayHeaderRight /> : undefined,
          ...(Platform.OS === 'android' && { header: (props) => <TodayHeader {...props} /> }),
        }}
      />
    </Stack>
  );
}
