import { describe, expect, it, jest } from '@jest/globals';
import { toPlayChallengePageFixture } from '@repo/contracts/fixtures';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
// Before the router's testing library, which replaces jest-setup's Reanimated with an empty object.
import TabsLayout from '../../app/(tabs)/_layout.android';
import { Slot } from 'expo-router';
import { act, renderRouter, screen } from 'expo-router/testing-library';
import { Platform } from 'react-native';
import { KeyboardEvents } from 'react-native-keyboard-controller';

import { storage } from '../../lib/storage';
import { competeBadgeQuery } from './compete-badge';

jest.mock('expo-network', () => ({
  addNetworkStateListener: () => ({ remove: () => undefined }),
  getNetworkStateAsync: () => new Promise(() => undefined),
}));
jest.mock('expo-secure-store', () => ({
  getItemAsync: () => Promise.resolve(null),
  setItemAsync: () => Promise.resolve(),
  deleteItemAsync: () => Promise.resolve(),
}));

let client: QueryClient;
const Root = () => (
  <QueryClientProvider client={client}>
    <Slot />
  </QueryClientProvider>
);

const routes = {
  _layout: Root,
  '(tabs)/_layout': TabsLayout,
  '(tabs)/(today)/_layout': Slot,
  '(tabs)/(today)/index': () => null,
  '(tabs)/(explore)/_layout': Slot,
  '(tabs)/(explore)/explore': () => null,
  '(tabs)/(compete)/_layout': Slot,
  '(tabs)/(compete)/compete': () => null,
  '(tabs)/(profile)/_layout': Slot,
  '(tabs)/(profile)/profile': () => null,
};

async function launch(flags = '{"explore":false}') {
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
