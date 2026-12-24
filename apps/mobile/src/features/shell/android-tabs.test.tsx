import { describe, expect, it, jest } from '@jest/globals';
import { toPlayChallengePageFixture } from '@repo/contracts/fixtures';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
// Before the router's testing library, which replaces jest-setup's Reanimated with an empty object.
import TabsLayout from '../../app/(tabs)/_layout.android';
import * as Haptics from 'expo-haptics';
import { router, Slot, useNavigation } from 'expo-router';
import type { BottomTabNavigationProp } from 'expo-router/js-tabs';
import { Stack } from 'expo-router/stack';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { useEffect } from 'react';
import {
  BackHandler,
  Platform,
  type StyleProp,
  StyleSheet,
  Text,
  type ViewStyle,
} from 'react-native';
import { KeyboardEvents } from 'react-native-keyboard-controller';

import { storage } from '../../lib/storage';
import { competeBadgeQuery } from './compete-badge';
import { StackHeader } from './navigation';
import { PlaceholderScreen } from './placeholder-screen';

jest.mock('expo-network', () => ({
  addNetworkStateListener: () => ({ remove: () => undefined }),
  getNetworkStateAsync: () => new Promise(() => undefined),
}));
jest.mock('expo-haptics', () => ({ selectionAsync: jest.fn(() => Promise.resolve()) }));
jest.mock('expo-secure-store', () => ({
  getItemAsync: () => Promise.resolve(null),
  setItemAsync: () => Promise.resolve(),
  deleteItemAsync: () => Promise.resolve(),
}));

const onCancelButtonPress = jest.fn();
// Explore's stack as its layout builds it, without the module's iPhone-or-Android choice at import.
const ExploreStack = () => (
  <Stack screenOptions={{ header: (props) => <StackHeader {...props} /> }}>
    <Stack.Screen
      name="explore"
      options={{
        title: 'Explore',
        headerSearchBarOptions: { placeholder: 'Search quizzes and topics', onCancelButtonPress },
      }}
    />
  </Stack>
);

// A screen may hold its tab: Compete, when a test sets this.
let competeHolds = false;
function CompeteLayout() {
  const navigation = useNavigation<BottomTabNavigationProp<Record<string, undefined>>>();
  useEffect(
    () =>
      navigation.addListener('tabPress', (event) => {
        if (competeHolds) event.preventDefault();
      }),
    [navigation],
  );
  return <Slot />;
}

let client: QueryClient;
const Root = () => (
  <QueryClientProvider client={client}>
    <Slot />
  </QueryClientProvider>
);

const routes = {
  _layout: Root,
  '(tabs)/_layout': TabsLayout,
  '(tabs)/(today)/_layout': () => <Stack screenOptions={{ headerShown: false }} />,
  '(tabs)/(today)/index': () => null,
  '(tabs)/(today)/detail': () => <Text>Detail</Text>,
  '(tabs)/(explore)/_layout': ExploreStack,
  '(tabs)/(explore)/explore': () => null,
  '(tabs)/(compete)/_layout': CompeteLayout,
  '(tabs)/(compete)/compete': () => null,
  '(tabs)/(profile)/_layout': Slot,
  '(tabs)/(profile)/profile': () => <PlaceholderScreen />,
};

async function launch(flags = '{"explore":false}') {
  competeHolds = false;
  jest.mocked(Haptics.selectionAsync).mockClear();
  jest.replaceProperty(Platform, 'OS', 'android');
  storage.set('flags', flags);
  client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  // The fake server's "Your turn": two challenges.
  client.setQueryData(competeBadgeQuery.queryKey, toPlayChallengePageFixture);
  await renderRouter(routes, { initialUrl: '/' });
}

const tabNames = () =>
  screen.getAllByRole('tab').map((tab) => tab.props.accessibilityLabel as string);

describe("Android's tab bar (DS-13 §4, ADR 0134)", () => {
  it('§18.6: has no Explore tab while the flag is off', async () => {
    await launch();
    expect(tabNames()).toEqual(['Today, 1 of 3', 'Compete, 2 of 3', 'Profile, 3 of 3']);
    expect(screen.getByRole('tab', { name: 'Today, 1 of 3', selected: true })).toBeTruthy();
  });

  it('§18.6: has the Explore tab, second, while the flag is on', async () => {
    await launch('{"explore":true}');
    expect(tabNames()).toEqual([
      'Today, 1 of 4',
      'Explore, 2 of 4',
      'Compete, 3 of 4',
      'Profile, 4 of 4',
    ]);
  });

  it('CHL-03: counts the challenges on your turn on Compete', async () => {
    await launch();
    expect(await screen.findByText('2')).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Compete, 2 of 3' })).toHaveAccessibilityValue({
      text: '2 challenges for you to play',
    });
  });

  it('DS-13 decision 7: hides while the keyboard is up', async () => {
    await launch();
    const listeners = jest.mocked(KeyboardEvents.addListener).mock.calls;
    const on = (name: string) => () => {
      for (const [event, listener] of listeners) if (event === name) listener({} as never);
    };
    await act(on('keyboardWillShow'));
    expect(screen.queryAllByRole('tab')).toHaveLength(0);
    await act(on('keyboardDidHide'));
    expect(screen.getAllByRole('tab')).toHaveLength(3);
  });
});

describe("Android's floating bar (ADR 0137 decision 7)", () => {
  /** Lays the bar out at a height, as the device does. */
  const layOut = (height: number) =>
    fireEvent(screen.getByTestId('tab-bar'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 412, height } },
    });
  const endOfContent = () => {
    const { contentContainerStyle } = screen.getByTestId('placeholder').props as {
      contentContainerStyle: StyleProp<ViewStyle>;
    };
    return StyleSheet.flatten(contentContainerStyle)?.paddingBottom;
  };

  it('lies over the screens, and only the bar itself takes touches', async () => {
    await launch();
    const place = screen.getByTestId('tab-bar');
    expect(place).toHaveStyle({ position: 'absolute', bottom: 0 });
    expect(place.props.pointerEvents).toBe('box-none');
  });

  it('a screen’s content ends above it, however tall the text makes it', async () => {
    await launch();
    await fireEvent.press(screen.getByRole('tab', { name: 'Profile, 3 of 3' }));
    await layOut(104);
    expect(endOfContent()).toBe(16 + 104);
    await layOut(160);
    expect(endOfContent()).toBe(16 + 160);
  });
});

describe("Android's tab presses (DS-13 §4)", () => {
  const press = (name: string) => fireEvent.press(screen.getByRole('tab', { name }));
  const selected = () =>
    screen.getByRole('tab', { selected: true }).props.accessibilityLabel as string;

  it('moves to the pressed tab, with the selection haptic', async () => {
    await launch();
    await press('Compete, 2 of 3');
    expect(selected()).toBe('Compete, 2 of 3');
    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);
  });

  it('a press on the selected tab takes its stack to the root, with no haptic', async () => {
    await launch();
    await act(() => {
      router.push('./detail');
    });
    expect(screen.getByText('Detail')).toBeTruthy();
    await press('Today, 1 of 3');
    await waitFor(() => {
      expect(screen.queryByText('Detail')).toBeNull();
    });
    expect(selected()).toBe('Today, 1 of 3');
    expect(Haptics.selectionAsync).not.toHaveBeenCalled();
  });

  it('stays put when the pressed tab prevents the press', async () => {
    await launch();
    // Tabs mount on their first visit, and only then can Compete listen.
    await press('Compete, 2 of 3');
    await press('Today, 1 of 3');
    jest.mocked(Haptics.selectionAsync).mockClear();
    competeHolds = true;
    await press('Compete, 2 of 3');
    expect(selected()).toBe('Today, 1 of 3');
    expect(Haptics.selectionAsync).not.toHaveBeenCalled();
  });
});

describe("Android's Back with Explore's search open (DS-13 §3)", () => {
  // What Android does with Back: the newest handler first, until one handles it.
  function hardwareBack() {
    const handlers: Parameters<typeof BackHandler.addEventListener>[1][] = [];
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_, handler) => {
      handlers.push(handler);
      return {
        remove: () => {
          handlers.splice(handlers.indexOf(handler), 1);
        },
      };
    });
    return () =>
      handlers
        .toReversed()
        .some((handler) => handler({ type: 'hardwareBackPress', timeStamp: 0 }) === true);
  }

  it('EXP-01: Back closes the search on Explore and is not taken by it on another tab', async () => {
    const back = hardwareBack();
    await launch('{"explore":true}');
    await fireEvent.press(screen.getByRole('tab', { name: 'Explore, 2 of 4' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Search quizzes and topics' }));
    expect(screen.getByLabelText('Search quizzes and topics')).toBeTruthy();

    await fireEvent.press(screen.getByRole('tab', { name: 'Today, 1 of 4' }));
    // Back is the navigator's here, as if Explore had no search open.
    await act(back);
    expect(onCancelButtonPress).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('tab', { name: 'Explore, 2 of 4' }));
    expect(screen.getByLabelText('Search quizzes and topics')).toBeTruthy();
    await act(back);
    expect(onCancelButtonPress).toHaveBeenCalledTimes(1);
  });
});
