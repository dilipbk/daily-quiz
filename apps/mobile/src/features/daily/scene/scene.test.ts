import { createHash } from 'node:crypto';

import { expect, it } from '@jest/globals';
import { themes } from '@repo/design-tokens';

import { armGeo, gripOf, heldSize, raisedHands } from './arm-geo';
import { artColor } from './art-color';
import { todayArt } from './today-art';

// The canvas's own outlines on the boards Regular (holding eight) and Returning (holding one), as
// hashes: 90 KB of numbers. docs/design/checks/today/check-canvas.mjs shows which outline differs.
const canvas = {
  holding: [
    '9eb8795c3c85',
    '41966cd73346',
    'aec55e6e7ff5',
    'eb3ce2388ae1',
    'be467826e7e9',
    '98a5bbc56c5a',
    'e6b37d30e7de',
    '7dbe4003ac60',
  ],
  empty: [
    '9eb8795c3c85',
    'd6d634abf1ab',
    '12461c3d20a4',
    'b2d864ccd97b',
    '3d6408086778',
    '7fd736c54751',
    '5a71f8298153',
    '88c6e3e9aafd',
  ],
};

it.each([
  ['holding', heldSize.other],
  ['empty', undefined],
] as const)('draws the eight arms as the canvas does, %s', (state, size) => {
  const drawn = raisedHands.map((hand, arm) => {
    const outlines = armGeo(arm, hand, gripOf(arm === 0 ? heldSize.next : size));
    return createHash('sha256').update(Object.values(outlines).join()).digest('hex').slice(0, 12);
  });
  expect(drawn).toEqual(canvas[state]);
});

it('has a colour for every colour name in the drawings, in each theme and subject', () => {
  const names = new Set(
    Object.values(todayArt).flatMap(({ paths }) =>
      paths.flatMap((path) => [path.fill, 'stroke' in path ? path.stroke : 'none']),
    ),
  );
  for (const { today } of Object.values(themes)) {
    for (const colors of Object.values(today)) {
      for (const name of names) {
        expect(artColor(name, colors)).toMatch(/^(#[0-9A-F]{6}|none|currentColor)$/);
      }
    }
  }
  expect(() => artColor('today.moon', themes.light.today.science)).toThrow('today.moon');
});
