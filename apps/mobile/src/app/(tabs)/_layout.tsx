import { NativeTabs } from 'expo-router/native-tabs';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';

import { getFlag } from '../../lib/flags/flags';

export { ErrorBoundary } from '../../lib/errors/error-boundary';

export default function TabsLayout() {
  const { t } = useTranslation();
  const { colors } = useUnistyles().theme;
  // Hiding a native tab while the app runs remounts the navigator and resets its state
  // (expo-router `NativeTabs.Trigger` `hidden`), so the flag is read once. The Explore layout's
  // redirect covers a change mid-session.
  const [exploreShown] = useState(() => getFlag('explore'));

  return (
    <NativeTabs
      tintColor={colors.brand}
      backgroundColor={Platform.OS === 'android' ? colors.surface : undefined}
      indicatorColor={colors.brand}
      // Material hides unselected labels at four tabs; DS-03 16.1 always shows them.
      labelVisibilityMode="labeled"
      iconColor={{
        default: colors.textSecondary,
        selected: Platform.OS === 'android' ? colors.brandContrast : colors.brand,
      }}
      labelStyle={{ default: { color: colors.textSecondary }, selected: { color: colors.brand } }}
    >
      <NativeTabs.Trigger name="(today)">
        <NativeTabs.Trigger.Label>{t('tabs.today')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="sun.max" md="today" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(explore)" hidden={!exploreShown}>
        <NativeTabs.Trigger.Label>{t('tabs.explore')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="safari" md="explore" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(compete)">
        <NativeTabs.Trigger.Label>{t('tabs.compete')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="trophy" md="trophy" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(profile)">
        <NativeTabs.Trigger.Label>{t('tabs.profile')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="person" md="person" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
