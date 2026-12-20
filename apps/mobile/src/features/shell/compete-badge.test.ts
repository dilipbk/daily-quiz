import { expect, it } from '@jest/globals';

import { badgeText } from './compete-badge';

// DS-13 decision 6 and §4: the count, then "9+" above 9; nothing at 0.
it.each([
  [0, undefined],
  [1, '1'],
  [9, '9'],
  [10, '9+'],
  [25, '9+'],
])('CHL-03: %i challenges on your turn show %p on Compete', (count, shown) => {
  expect(badgeText(count)).toBe(shown);
});
