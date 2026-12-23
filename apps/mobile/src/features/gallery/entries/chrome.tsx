import type { PropsWithChildren } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useUnistyles } from 'react-native-unistyles';

import {
  AppHeader,
  type AppHeaderProps,
  HeaderButton,
  type HeaderButtonProps,
  TabBar,
  type TabBarProps,
  type TabItem,
} from '../../../design-system/components';
import { StreakChip, TodayHeaderButtons } from '../../daily';
import { noop, type GalleryEntry } from '../entry';

// DS-13's Android rows (ADR 0133). The gallery is no screen's edge, so the insets are 0.
const metrics = {
  insets: { top: 0, bottom: 0, left: 0, right: 0 },
  frame: { x: 0, y: 0, width: 412, height: 915 },
};
const Edge = ({ children }: PropsWithChildren) => (
  <SafeAreaProvider initialMetrics={metrics}>{children}</SafeAreaProvider>
);

const button = (props: Omit<HeaderButtonProps, 'onPress'>) => (
  <HeaderButton onPress={noop} {...props} />
);
const header = (props: AppHeaderProps) => (
  <Edge>
    <AppHeader {...props} />
  </Edge>
);
const enterCode = (preview?: HeaderButtonProps['preview']) =>
  button({ icon: 'keyboard', label: 'Enter a code', labelled: true, preview });
const settings = (preview?: HeaderButtonProps['preview']) =>
  button({ icon: 'gear', label: 'Settings', preview });
const today = (avatarPreview?: HeaderButtonProps['preview']) => (
  <TodayHeaderButtons
    streak={<StreakChip count={12} state="inactive" />}
    username="QuietFalcon42"
    onAvatar={noop}
    avatarPreview={avatarPreview}
  />
);
const search = {
  placeholder: 'Search quizzes and topics',
  onOpen: noop,
  onClose: noop,
  onChangeText: noop,
};

export const appHeaderEntry: GalleryEntry = {
  'Today at rest (1.1)': () =>
    header({ title: 'Today', subtitle: 'Sunday, December 20', actions: today() }),
  'Today scrolled (1.2)': () =>
    header({ title: 'Today', subtitle: 'Sunday, December 20', scrolled: true }),
  'Compete, a labelled action (1.3)': () => header({ title: 'Compete', actions: enterCode() }),
  'Profile scrolled, an icon action (1.4)': () =>
    header({ title: 'Profile', actions: settings(), scrolled: true }),
  'Settings, pushed (2.1)': () => header({ title: 'Settings', onBack: noop }),
  'Badges, pushed and scrolled (2.2)': () =>
    header({ title: 'Badges', onBack: noop, scrolled: true }),
  'a long title (2.3)': () =>
    header({ title: 'Benachrichtigungen und Erinnerungen', onBack: noop, actions: settings() }),
  'pressed: Back (2.4)': () =>
    header({ title: 'Settings', onBack: noop, preview: { target: 'back', state: 'pressed' } }),
  'keyboard focus (2.5)': () => header({ title: 'Profile', actions: settings('focused') }),
  'pressed: Enter a code (2.7)': () => header({ title: 'Compete', actions: enterCode('pressed') }),
  "pressed: Explore's search button (2.8)": () =>
    header({
      title: 'Explore',
      search: { ...search, active: false },
      preview: { target: 'search', state: 'pressed' },
    }),
  'pressed: the avatar (2.9)': () =>
    header({ title: 'Today', subtitle: 'Sunday, December 20', actions: today('pressed') }),
  'Explore, the search button (3.5)': () =>
    header({ title: 'Explore', search: { ...search, active: false } }),
};

const three: TabItem[] = [
  { key: 'today', label: 'Today', icon: 'sun' },
  {
    key: 'compete',
    label: 'Compete',
    icon: 'trophy',
    badge: '2',
    badgeLabel: '2 challenges for you to play',
  },
  { key: 'profile', label: 'Profile', icon: 'user' },
];
const four: TabItem[] = three.toSpliced(1, 0, {
  key: 'explore',
  label: 'Explore',
  icon: 'compass',
});
const german: TabItem[] = [
  { key: 'today', label: 'Heute', icon: 'sun' },
  // Soft hyphens mark where a long word may break (DS-13 §4, Largest text).
  { key: 'explore', label: 'Entde\u00ADcken', icon: 'compass' },
  {
    key: 'compete',
    label: 'Wettbe\u00ADwerb',
    icon: 'trophy',
    badge: '9+',
    badgeLabel: '12 Herausforderungen',
  },
  { key: 'profile', label: 'Profil', icon: 'user' },
];
const bar = (props: Partial<TabBarProps>) => (
  <Edge>
    <TabBar tabs={three} selected={0} onSelect={noop} {...props} />
  </Edge>
);

function OverToday({ domain }: { domain: 'science' | 'sports' }) {
  const colors = useUnistyles().theme.today[domain];
  return (
    <View style={{ backgroundColor: colors.seabed }}>
      {bar({ over: colors, preview: { index: 2, state: 'pressed' } })}
    </View>
  );
}

export const tabBarEntry: GalleryEntry = {
  'Today selected, a badge on Compete (3.1)': () => bar({}),
  "over Today's seabed (ADR 0137)": () => <OverToday domain="science" />,
  'over a bright seabed': () => <OverToday domain="sports" />,
  'pressed (3.2)': () => bar({ preview: { index: 2, state: 'pressed' } }),
  'keyboard focus (3.3)': () => bar({ preview: { index: 1, state: 'focused' } }),
  'Compete selected, 9+ (3.4)': () =>
    bar({ selected: 1, tabs: three.map((tab) => (tab.badge ? { ...tab, badge: '9+' } : tab)) }),
  'four tabs, Explore on (3.5)': () => bar({ tabs: four }),
  'the densest bar: German, four tabs, 9+ (3.6)': () => bar({ tabs: german, selected: 2 }),
};
