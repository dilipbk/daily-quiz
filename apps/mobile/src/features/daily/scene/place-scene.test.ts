import { describe, expect, it } from '@jest/globals';

import { placeScene } from './place-scene';

// The boards' own numbers. The words begin 56 under the top inset: a headline line is 40 (48 at
// least), the line under it 21. The seabed objects begin 280 above the frame's end, plus 3 on iPhone.
describe('where the picture goes (ADR 0137, the Rules board)', () => {
  it.each([
    ['neither text wraps', 137, 0.6, 17],
    ['the line wraps', 158, 0.525, 59],
    ['the headline wraps', 169, 0.485, 81],
    ['both wrap', 190, 0.405, 125],
  ])('at 360 by 640, %s', (_, wordsBottom, scale, top) => {
    const place = placeScene({ width: 360, height: 640, wordsBottom, seatsTop: 360 });
    expect(Math.abs(place.scale - scale)).toBeLessThan(0.007);
    expect(Math.abs(place.top - top)).toBeLessThan(3);
    expect(place.left).toBeCloseTo((360 - 390 * place.scale) / 2);
    expect(place.lowRise).toBe(true);
  });

  it.each([
    ['390 by 844', 390, 844, 173, 564, 0, 0],
    ['390 by 844, the line wraps', 390, 844, 194, 564, 0, 0],
    ['iPhone, 402 by 874', 402, 874, 187, 591, 6, 16],
  ])(
    'at %s the picture keeps its size, within 1%%',
    (_, width, height, wordsBottom, seatsTop, left, top) => {
      const place = placeScene({ width, height, wordsBottom, seatsTop });
      expect(place.scale).toBeGreaterThan(0.99);
      expect(place.scale).toBeLessThanOrEqual(1);
      expect(Math.abs(place.left - left)).toBeLessThan(2);
      expect(place.lowRise).toBe(false);
      expect(Math.abs(place.top - top)).toBeLessThan(3);
    },
  );

  it('shrinks the picture for German words of two lines each at 390 by 844', () => {
    const place = placeScene({ width: 390, height: 844, wordsBottom: 226, seatsTop: 564 });
    expect(Math.abs(place.scale - 0.88)).toBeLessThan(0.02);
    expect(place.lowRise).toBe(false);
  });
});
