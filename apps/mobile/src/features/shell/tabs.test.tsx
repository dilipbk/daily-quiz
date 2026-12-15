import { describe, expect, it } from '@jest/globals';
import { Slot } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';

import TabsLayout from '../../app/(tabs)/_layout';
import { storage } from '../../lib/storage';

const routes = {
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
  props: { title?: string; screenKey?: string; hidden?: boolean };
  children: (Node | string)[] | null;
}

// The native tab bar draws the labels, so the tree holds them as props of each tab's screen.
const tabTitles = (node: Node | string): string[] =>
  typeof node === 'string'
    ? []
    : [
        ...(node.props.screenKey && !node.props.hidden ? [node.props.title ?? ''] : []),
        ...(node.children ?? []).flatMap(tabTitles),
      ];

async function tabsWithFlags(flags: string) {
  storage.set('flags', flags);
  await renderRouter(routes, { initialUrl: '/' });
  return tabTitles(screen.toJSON() as Node);
}

describe('the tab bar (§18.6)', () => {
  it('has no Explore tab while the flag is off', async () => {
    expect(await tabsWithFlags('{"explore":false}')).toEqual(['Today', 'Compete', 'Profile']);
  });

  it('has the Explore tab, second, while the flag is on', async () => {
    expect(await tabsWithFlags('{"explore":true}')).toEqual([
      'Today',
      'Explore',
      'Compete',
      'Profile',
    ]);
  });
});
