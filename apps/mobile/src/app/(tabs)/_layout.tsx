import { NativeTabs } from 'expo-router/native-tabs';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, useWindowDimensions } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';

// Android tab icons are pictures, because high-contrast text outlines the glyphs `md` draws.
import exploreIcon from '../../../assets/tab-icons/explore.png';
import personIcon from '../../../assets/tab-icons/person.png';
import todayIcon from '../../../assets/tab-icons/today.png';
import trophyIcon from '../../../assets/tab-icons/trophy.png';
import { getFlag } from '../../lib/flags/flags';

export { ErrorBoundary } from '../../lib/errors/error-boundary';

export default function TabsLayout() {
  const { t } = useTranslation();
  const { colors } = useUnistyles().theme;
  const { fontScale } = useWindowDimensions();
  // Material's 12 sp, growing to 1.6 times at most (DS-03 16.1); Android multiplies it by the text size.
  const fontSize = Platform.OS === 'android' ? 12 * Math.min(1, 1.6 / fontScale) : undefined;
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
      labelStyle={{
        default: { fontSize, color: colors.textSecondary },
        selected: { fontSize, color: colors.brand },
      }}
    >
      <NativeTabs.Trigger name="(today)">
        <NativeTabs.Trigger.Label>{t('tabs.today')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="sun.max" src={todayIcon} />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(explore)" hidden={!exploreShown}>
        <NativeTabs.Trigger.Label>{t('tabs.explore')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="safari" src={exploreIcon} />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(compete)">
        <NativeTabs.Trigger.Label>{t('tabs.compete')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="trophy" src={trophyIcon} />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(profile)">
        <NativeTabs.Trigger.Label>{t('tabs.profile')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="person" src={personIcon} />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
