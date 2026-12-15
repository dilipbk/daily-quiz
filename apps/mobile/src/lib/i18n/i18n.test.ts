import { afterEach, describe, expect, it, jest } from '@jest/globals';

import { i18n } from './index';

afterEach(() => i18n.changeLanguage('en'));

describe('i18n (L10N-01, L10N-09)', () => {
  const values = { passed: 1234, total: 2000 };

  it('formats plurals and numbers through Intl', () => {
    expect(i18n.t('dev.checksSummary', values)).toBe('1,234 of 2,000 checks passed');
    expect(i18n.t('dev.checksSummary', { passed: 1, total: 1 })).toBe('1 of 1 check passed');
  });

  it('formats dates through Intl', () => {
    expect(i18n.t('dev.today', { now: new Date(2026, 11, 15) })).toBe('Today is December 15, 2026');
  });

  it('pseudo-localizes the formatted message in en-XA (L10N-02)', async () => {
    await i18n.changeLanguage('en-XA');
    expect(i18n.t('dev.checksSummary', values)).toMatch(/^⟦1,234 öƒ 2,000 çĥéçķš þáššéð·+⟧$/);
  });

  it('reports a missing key in development', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    i18n.t('no.such.key');
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('no.such.key'));
    warn.mockRestore();
  });
});
