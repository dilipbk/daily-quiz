import { describe, expect, it } from '@jest/globals';

import { pseudoLocalize } from './pseudo';

describe('pseudoLocalize (L10N-02)', () => {
  it('accents letters, brackets the string and keeps digits and whitespace', () => {
    expect(pseudoLocalize('Day 12 of 30')).toBe('⟦Ðáý 12 öƒ 30·····⟧');
  });

  it('makes the string at least 40% longer', () => {
    for (const text of ['a', 'Today', 'Something went wrong. Try again.']) {
      expect(pseudoLocalize(text).length).toBeGreaterThanOrEqual(text.length * 1.4);
    }
  });

  it('leaves an empty string empty', () => {
    expect(pseudoLocalize('')).toBe('');
  });
});
