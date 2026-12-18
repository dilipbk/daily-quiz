import { afterEach, describe, expect, it } from '@jest/globals';

import { formatDuration } from './duration';
import { i18n } from './index';

const minutes = (n: number) => n * 60_000;
const seconds = (n: number) => n * 1000;

afterEach(() => i18n.changeLanguage('en'));

// Hermes on iOS writes `Intl.NumberFormat` units wrongly, so durations are messages (ADR 0126).
describe('formatDuration (L10N-09)', () => {
  it.each([
    [minutes(7 * 60 + 42), '7 hr, 42 min', '7 hours, 42 minutes'],
    [minutes(61), '1 hr, 1 min', '1 hour, 1 minute'],
    [minutes(42), '42 min', '42 minutes'],
    [minutes(1), '1 min', '1 minute'],
    [minutes(25 * 60), '25 hr, 0 min', '25 hours, 0 minutes'],
  ])('a countdown of %s ms is "%s", spoken "%s"', (ms, shown, spoken) => {
    expect(formatDuration(ms, 'hours')).toBe(shown);
    expect(formatDuration(ms, 'hours', 'spoken')).toBe(spoken);
  });

  it.each([
    [minutes(1) + seconds(40), '1 min, 40 sec', '1 minute, 40 seconds'],
    [minutes(1) + seconds(1), '1 min, 1 sec', '1 minute, 1 second'],
    [seconds(58), '58 sec', '58 seconds'],
    [seconds(1), '1 sec', '1 second'],
    [999, '0 sec', '0 seconds'],
    [minutes(75), '75 min, 0 sec', '75 minutes, 0 seconds'],
  ])('a quiz time of %s ms is "%s", spoken "%s"', (ms, shown, spoken) => {
    expect(formatDuration(ms, 'minutes')).toBe(shown);
    expect(formatDuration(ms, 'minutes', 'spoken')).toBe(spoken);
  });

  it('writes large numbers through Intl', () => {
    expect(formatDuration(minutes(1234 * 60), 'hours')).toBe('1,234 hr, 0 min');
  });

  it('is pseudo-localized once, as one message (L10N-02)', async () => {
    await i18n.changeLanguage('en-XA');
    expect(formatDuration(minutes(61), 'hours')).toMatch(/^⟦1 ĥŕ, 1 ɱîñ·+⟧$/);
  });
});
