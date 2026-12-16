import { describe, expect, it, jest } from '@jest/globals';
import { Slot } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';
import { Dimensions, Platform } from 'react-native';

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
  props: {
    title?: string;
    screenKey?: string;
    hidden?: boolean;
    labelStyle?: { fontSize?: number };
    selectedLabelStyle?: { fontSize?: number };
  };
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

async function tabsWithFlags(flags: string) {
  storage.set('flags', flags);
  await renderRouter(routes, { initialUrl: '/' });
  return tabs(screen.toJSON() as Node).map(({ props }) => props.title ?? '');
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

describe('the Android tab labels (A11Y-03)', () => {
  // DS-03 16.1: 12 sp, growing with the text to 1.6 times. Android multiplies the size it is given.
  it.each([
    { fontScale: 1, drawn: 12 },
    { fontScale: 1.3, drawn: 15.6 },
    { fontScale: 2, drawn: 19.2 },
  ])('are drawn at $drawn dp at text size $fontScale', async ({ fontScale, drawn }) => {
    jest.replaceProperty(Platform, 'OS', 'android');
    Dimensions.set({ window: { width: 412, height: 915, scale: 2.625, fontScale } });
    await renderRouter(routes, { initialUrl: '/' });

    const sizes = tabs(screen.toJSON() as Node).flatMap(({ props }) => [
      props.labelStyle?.fontSize,
      props.selectedLabelStyle?.fontSize,
    ]);
    expect(sizes).not.toHaveLength(0);
    for (const size of sizes) expect(Number(size) * fontScale).toBeCloseTo(drawn);
  });
});
