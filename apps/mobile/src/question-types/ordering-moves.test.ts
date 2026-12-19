import { describe, expect, it } from '@jest/globals';

import { moved, placesOf } from './ordering-moves';

const order = ['rio', 'paris', 'london', 'tokyo'];

describe('ordering moves (A11Y-09)', () => {
  it('moves a row to a place, and the rows between shift by one', () => {
    expect(moved(order, 'tokyo', 2)).toEqual(['rio', 'paris', 'tokyo', 'london']);
    expect(moved(order, 'rio', 3)).toEqual(['paris', 'london', 'tokyo', 'rio']);
    expect(moved(order, 'london', 0)).toEqual(['london', 'rio', 'paris', 'tokyo']);
  });

  it('leaves the order as it is for a place off the list or a row it does not hold', () => {
    expect(moved(order, 'rio', -1)).toBe(order);
    expect(moved(order, 'tokyo', 4)).toBe(order);
    expect(moved(order, 'sydney', 1)).toBe(order);
  });
});

describe('ordering reveal (DS-04 decision 39)', () => {
  it('marks each row in the right place, or the place it belongs at', () => {
    expect(
      placesOf(['london', 'tokyo', 'rio', 'paris'], ['london', 'rio', 'tokyo', 'paris']),
    ).toEqual([
      { id: 'london', right: true, belongs: 1 },
      { id: 'tokyo', right: false, belongs: 3 },
      { id: 'rio', right: false, belongs: 2 },
      { id: 'paris', right: true, belongs: 4 },
    ]);
  });
});
