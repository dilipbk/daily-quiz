import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render as renderNative, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { themes } from '@repo/design-tokens';

import '../../lib/i18n';
import { setFontScale } from '../../set-font-scale';
import { AppHeader } from './app-header';
import { TabBar, type TabItem } from './tab-bar';

const insets = { top: 24, bottom: 24, left: 0, right: 0 };
const metrics = { insets, frame: { x: 0, y: 0, width: 412, height: 915 } };
const render = (ui: React.ReactElement) =>
  renderNative(<SafeAreaProvider initialMetrics={metrics}>{ui}</SafeAreaProvider>);

const tabs: TabItem[] = [
  { key: 'today', label: 'Today', icon: 'sun' },
  {
    key: 'compete',
    label: 'Compete',
    icon: 'trophy',
    badge: '9+',
    badgeLabel: '12 challenges for you to play',
  },
  { key: 'profile', label: 'Profile', icon: 'user' },
];

describe('the tab bar (DS-13 §4)', () => {
  it('A11Y-01: is a tab list of tabs, the selected one marked', async () => {
    await render(<TabBar tabs={tabs} selected={0} onSelect={() => undefined} />);
    // Not a focusable element, so no role query finds it; TalkBack reads it from the view.
    expect(JSON.stringify(screen.toJSON())).toContain('"accessibilityRole":"tablist"');
    expect(screen.getAllByRole('tab')).toHaveLength(3);
    expect(screen.getByRole('tab', { name: 'Today', selected: true })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Compete', selected: false })).toBeTruthy();
  });

  it('CHL-03: shows "9+" and reads the count after the label', async () => {
    await render(<TabBar tabs={tabs} selected={0} onSelect={() => undefined} />);
    expect(screen.getByText('9+')).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Compete' })).toHaveAccessibilityValue({
      text: '12 challenges for you to play',
    });
  });

  it('has no badge where there is no count', async () => {
    await render(
      <TabBar
        tabs={tabs.map((tab) => ({ ...tab, badge: undefined }))}
        selected={0}
        onSelect={() => undefined}
      />,
    );
    expect(screen.queryByText('9+')).toBeNull();
  });

  it("ADR 0137: takes Today's colours over its seabed", async () => {
    const { onSea, tabBar, tabBarSelected } = themes.light.today.science;
    await render(
      <TabBar
        tabs={tabs}
        selected={0}
        onSelect={() => undefined}
        over={themes.light.today.science}
      />,
    );
    expect(JSON.stringify(screen.toJSON())).toContain(`"backgroundColor":"${tabBar}"`);
    expect(screen.getByRole('tab', { name: 'Today' })).toHaveStyle({
      backgroundColor: tabBarSelected,
    });
    for (const label of ['Today', 'Profile'])
      expect(screen.getByText(label)).toHaveStyle({ color: onSea });
  });

  it('tells which tab was pressed', async () => {
    const onSelect = jest.fn();
    await render(<TabBar tabs={tabs} selected={0} onSelect={onSelect} />);
    await fireEvent.press(screen.getByRole('tab', { name: 'Profile' }));
    expect(onSelect).toHaveBeenCalledWith(2);
  });
});

describe('the header (DS-13 §3)', () => {
  beforeEach(() => {
    setFontScale(1);
  });

  it('A11Y-01: the title is a heading and Back is called Back', async () => {
    const onBack = jest.fn();
    await render(<AppHeader title="Settings" onBack={onBack} />);
    expect(screen.getByRole('header', { name: 'Settings' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(onBack).toHaveBeenCalled();
  });

  it('shows its buttons and the date under the title', async () => {
    await render(
      <AppHeader title="Today" subtitle="Sunday, December 20" actions={<Text>Streak</Text>} />,
    );
    expect(screen.getByText('Sunday, December 20')).toBeTruthy();
    expect(screen.getByText('Streak')).toBeTruthy();
  });

  // Jest runs no layout, so this pins the flex the device needs: a 0 basis lost the title at 200%
  // (the row went 0 high once the bar wrapped), and no shrink pushed the buttons off at 100%.
  it.each([1, 2])(
    'A11Y-03: at %ix text the title row keeps its height and leaves the buttons room',
    async (scale) => {
      setFontScale(scale);
      await render(
        <AppHeader title="Today" subtitle="Sunday, December 20" actions={<Text>Streak</Text>} />,
      );
      const row = screen.getByRole('header', { name: 'Today' }).parent?.parent;
      expect(row).toHaveStyle({ flexGrow: 1, flexShrink: 1 });
      expect(row).not.toHaveStyle({ flex: 1 });
      expect(screen.getByText('Sunday, December 20')).toBeTruthy();
      expect(screen.getByText('Streak')).toBeTruthy();
    },
  );

  // The header's last view: its foot is the divider.
  const divider = (title: string) =>
    screen.getByRole('header', { name: title }).parent?.parent?.parent?.parent?.children.at(-1);

  it.each([
    ['off at rest', 'light', false, 0],
    ['on once scrolled', 'light', true, 1],
    ['always on in high contrast', 'hcLight', false, 1],
  ] as const)('the divider is %s', async (_, theme, scrolled, opacity) => {
    // Unistyles' Jest mock has one theme and ignores setTheme.
    const unistyles =
      jest.requireMock<typeof import('react-native-unistyles')>('react-native-unistyles');
    const real = unistyles.useUnistyles();
    jest.spyOn(unistyles, 'useUnistyles').mockReturnValue({ ...real, theme: themes[theme] });
    await render(<AppHeader title="Today" scrolled={scrolled} />);
    expect(divider('Today')).toHaveStyle({ opacity });
  });

  it('EXP-01: the search button opens a field; Back closes it', async () => {
    const onOpen = jest.fn();
    const onClose = jest.fn();
    const onChangeText = jest.fn();
    const search = { placeholder: 'Search quizzes and topics', onOpen, onClose, onChangeText };
    await render(<AppHeader title="Explore" search={{ ...search, active: false }} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Search quizzes and topics' }));
    expect(onOpen).toHaveBeenCalled();

    await render(<AppHeader title="Explore" search={{ ...search, active: true }} />);
    await fireEvent.changeText(screen.getByLabelText('Search quizzes and topics'), 'volca');
    expect(onChangeText).toHaveBeenCalledWith('volca');
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(onClose).toHaveBeenCalled();
  });
});
