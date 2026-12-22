import { Redirect } from 'expo-router';
import { Stack } from 'expo-router/stack';
import { useTranslation } from 'react-i18next';

import { stackScreenOptions } from '../../../features/shell';
import { useFlag } from '../../../lib/flags/flags';

export { ErrorBoundary } from '../../../lib/errors/error-boundary';

export default function ExploreLayout() {
  const { t } = useTranslation();
  // A kill switch that arrives mid-session, or a deep link, lands on Today (§18.6).
  const shown = useFlag('explore');
  if (!shown) return <Redirect href="/" />;
  return (
    <Stack screenOptions={stackScreenOptions}>
      <Stack.Screen
        name="explore"
        options={{
          title: t('tabs.explore'),
          // EXP-01: iPhone's native header search bar; Android's header draws its own field.
          headerSearchBarOptions: {
            placeholder: t('explore.searchPlaceholder'),
            // DS-03 16.7: the field shows under the title at rest.
            hideWhenScrolling: false,
            placement: 'stacked',
          },
        }}
      />
    </Stack>
  );
}
