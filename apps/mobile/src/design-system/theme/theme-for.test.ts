import { describe, expect, it } from '@jest/globals';

import { themeFor } from './theme-for';

describe('themeFor', () => {
  it('follows the colour scheme on system', () => {
    expect(themeFor(undefined, 'light', false)).toBe('light');
    expect(themeFor('system', 'dark', false)).toBe('dark');
    expect(themeFor(undefined, null, false)).toBe('light');
  });

  it('picks a high-contrast theme when the system asks for contrast', () => {
    expect(themeFor('system', 'light', true)).toBe('hcLight');
    expect(themeFor('system', 'dark', true)).toBe('hcDark');
  });

  it('lets an explicit preference beat both', () => {
    expect(themeFor('light', 'dark', true)).toBe('light');
    expect(themeFor('hcDark', 'light', false)).toBe('hcDark');
  });
});
