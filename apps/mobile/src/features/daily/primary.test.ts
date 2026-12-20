import { describe, expect, it } from '@jest/globals';

import { primaryOf } from './primary';

describe('Today’s one primary (DS-04 decision 4, ADR 0132)', () => {
  it('stays on the daily card while the daily is still to play, whatever waits', () => {
    expect(primaryOf({ daily: true, turn: 2, continuing: 1 })).toBe('daily');
  });

  it('goes to "Your turn" once the daily is done (4.1)', () => {
    expect(primaryOf({ daily: false, turn: 1, continuing: 1 })).toBe('turn');
  });

  it('goes to a session to continue when no challenge waits', () => {
    expect(primaryOf({ daily: false, turn: 0, continuing: 1 })).toBe('continue');
  });

  it('is nowhere when nothing is left to play (4.2)', () => {
    expect(primaryOf({ daily: false, turn: 0, continuing: 0 })).toBeNull();
  });
});
