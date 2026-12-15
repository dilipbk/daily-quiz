import { Stack } from 'expo-router/stack';
import { useTranslation } from 'react-i18next';

import { headerFonts } from '../../../design-system/theme/header-fonts';

export { ErrorBoundary } from '../../../lib/errors/error-boundary';

export default function ProfileLayout() {
  const { t } = useTranslation();
  return (
    <Stack screenOptions={headerFonts}>
      <Stack.Screen name="profile" options={{ title: t('tabs.profile') }} />
    </Stack>
  );
}
