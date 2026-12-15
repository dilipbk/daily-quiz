import { Redirect } from 'expo-router';
import { Stack } from 'expo-router/stack';
import { useTranslation } from 'react-i18next';

import { headerFonts } from '../../../design-system/theme/header-fonts';
import { useFlag } from '../../../lib/flags/flags';

export { ErrorBoundary } from '../../../lib/errors/error-boundary';

export default function ExploreLayout() {
  const { t } = useTranslation();
  // A kill switch that arrives mid-session, or a deep link, lands on Today (§18.6).
  const shown = useFlag('explore');
  if (!shown) return <Redirect href="/" />;
  return (
    <Stack screenOptions={headerFonts}>
      <Stack.Screen name="explore" options={{ title: t('tabs.explore') }} />
    </Stack>
  );
}
