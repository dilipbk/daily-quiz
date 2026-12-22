import { describe, expect, it, jest } from '@jest/globals';
import { toPlayChallengePageFixture } from '@repo/contracts/fixtures';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Before the router's testing library, which replaces jest-setup's Reanimated with an empty object.
import TabsLayout from '../../app/(tabs)/_layout';
import { Slot } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';

import { storage } from '../../lib/storage';
import { competeBadgeQuery } from './compete-badge';

jest.mock('expo-network', () => ({
  addNetworkStateListener: () => ({ remove: () => undefined }),
  getNetworkStateAsync: () => new Promise(() => undefined),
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

interface Node {
  props: { title?: string; screenKey?: string; hidden?: boolean; badgeValue?: string };
  children: (Node | string)[] | null;
}

// The native tab bar draws the labels, so the tree holds them as props of each tab's screen.
const tabs = (node: Node | string): Node[] =>
  typeof node === 'string'
    ? []
    : [
        ...(node.props.screenKey && !node.props.hidden ? [node] : []),
        ...(node.children ?? []).flatMap(tabs),
      ];

async function launch(flags: string) {
  storage.set('flags', flags);
  client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  client.setQueryData(competeBadgeQuery.queryKey, toPlayChallengePageFixture);
  await renderRouter(routes, { initialUrl: '/' });
  return tabs(screen.toJSON() as Node).map(({ props }) => props);
}

describe("iPhone's tab bar (§18.6, ADR 0133)", () => {
  it('has no Explore tab while the flag is off', async () => {
    const shown = await launch('{"explore":false}');
    expect(shown.map(({ title }) => title)).toEqual(['Today', 'Compete', 'Profile']);
  });

  it('has the Explore tab, second, while the flag is on', async () => {
    const shown = await launch('{"explore":true}');
    expect(shown.map(({ title }) => title)).toEqual(['Today', 'Explore', 'Compete', 'Profile']);
  });

  it('CHL-03: Compete carries the system badge with the count of your turn', async () => {
    const shown = await launch('{"explore":false}');
    expect(shown.map(({ badgeValue }) => badgeValue)).toEqual([undefined, '2', undefined]);
  });
});
