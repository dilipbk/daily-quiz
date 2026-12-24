import { primitiveColor } from '@repo/design-tokens';
import { NativeTabs } from 'expo-router/native-tabs';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { useTodayBar } from '../../features/daily';
import { useCompeteBadge } from '../../features/shell';
import { getFlag } from '../../lib/flags/flags';

export { ErrorBoundary } from '../../lib/errors/error-boundary';

/** iPhone's tabs: the system tab bar (ADR 0031, 0133). Android has its own file (ADR 0134). */
export default function TabsLayout() {
  const { t } = useTranslation();
  const { colors } = useUnistyles().theme;
  const badge = useCompeteBadge();
  // Hiding a native tab while the app runs remounts the navigator and resets its state
  // (expo-router `NativeTabs.Trigger` `hidden`), so the flag is read once. The Explore layout's
  // redirect covers a change mid-session.
  const [exploreShown] = useState(() => getFlag('explore'));

  // The bar floats over Today's seabed, where the brand's ink would vanish (ADR 0137). The system
  // adapts its glass to what is behind it only now and then, so Today names the shade.
  const today = useTodayBar();
  const selected = today?.onSea ?? colors.brand;
  const glass = !today ? 'inherit' : today.onSea === primitiveColor('neutral.0') ? 'dark' : 'light';

  return (
    <NativeTabs
      unstable_nativeProps={{ colorScheme: glass }}
      tintColor={selected}
      iconColor={{ default: colors.textSecondary, selected }}
      labelStyle={{ default: { color: colors.textSecondary }, selected: { color: selected } }}
    >
      {/* Today fills the page and keeps its own distances. */}
      <NativeTabs.Trigger name="(today)" disableAutomaticContentInsets>
        <NativeTabs.Trigger.Label>{t('tabs.today')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="sun.max" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(explore)" hidden={!exploreShown}>
        <NativeTabs.Trigger.Label>{t('tabs.explore')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="safari" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(compete)">
        <NativeTabs.Trigger.Label>{t('tabs.compete')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="trophy" />
        <NativeTabs.Trigger.Badge hidden={!badge.text}>{badge.text ?? ''}</NativeTabs.Trigger.Badge>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(profile)">
        <NativeTabs.Trigger.Label>{t('tabs.profile')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="person" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
