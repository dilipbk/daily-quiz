import { describe, expect, it } from '@jest/globals';

import { resolveLanguage } from './resolve-language';

describe('resolveLanguage (L10N-03)', () => {
  it("takes the device's first supported language", () => {
    expect(resolveLanguage(['ne-NP', 'en-GB'])).toBe('en');
  });

  it('gives the pseudo-locale to a device set to en-XA', () => {
    expect(resolveLanguage(['en-XA', 'en-US'])).toBe('en-XA');
  });

  it('lets an override win, unless it is unsupported', () => {
    expect(resolveLanguage(['en-US'], 'en-XA')).toBe('en-XA');
    expect(resolveLanguage(['en-XA'], 'en')).toBe('en');
    expect(resolveLanguage(['en-XA'], 'fr')).toBe('en-XA');
  });

  it('falls back to English', () => {
    expect(resolveLanguage(['ne-NP'])).toBe('en');
    expect(resolveLanguage([])).toBe('en');
  });
});
