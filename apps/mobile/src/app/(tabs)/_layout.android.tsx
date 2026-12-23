import { Tabs } from 'expo-router/js-tabs';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useTodayBar } from '../../features/daily';
import { AndroidTabBar, type TabMarks, useCompeteBadge } from '../../features/shell';
import { getFlag } from '../../lib/flags/flags';

export { ErrorBoundary } from '../../lib/errors/error-boundary';

/** Android's tabs: Expo Router's JavaScript tabs with the app's own bar (DS-13, ADR 0134). */
export default function TabsLayout() {
  const { t } = useTranslation();
  const badge = useCompeteBadge();
  const over = useTodayBar();
  // As on iPhone, the flag is read once at launch; the Explore layout's redirect covers a change.
  const [exploreShown] = useState(() => getFlag('explore'));
  const marks: TabMarks = {
    '(today)': { icon: 'sun' },
    '(explore)': { icon: 'compass' },
    '(compete)': {
      icon: 'trophy',
      badge: badge.text,
      badgeLabel: badge.text && t('tabs.competeBadge', { count: badge.count }),
    },
    '(profile)': { icon: 'user' },
  };

  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(props) => <AndroidTabBar {...props} marks={marks} over={over} />}
    >
      <Tabs.Screen name="(today)" options={{ title: t('tabs.today') }} />
      <Tabs.Screen
        name="(explore)"
        options={{ title: t('tabs.explore'), href: exploreShown ? undefined : null }}
      />
      <Tabs.Screen name="(compete)" options={{ title: t('tabs.compete') }} />
      <Tabs.Screen name="(profile)" options={{ title: t('tabs.profile') }} />
    </Tabs>
  );
}
