import { i18n } from './index';

/**
 * A duration in whole units, its largest unit left out at zero: "7 hr, 42 min", "58 sec", or
 * spoken, "7 hours, 42 minutes". Messages, not `Intl.NumberFormat` units, which Hermes on iOS
 * writes wrongly; `Intl` still writes the numbers and picks the plurals (L10N-09, ADR 0126).
 */
export function formatDuration(
  ms: number,
  largest: 'hours' | 'minutes',
  form: 'shown' | 'spoken' = 'shown',
): string {
  const step = largest === 'hours' ? 60_000 : 1000;
  const small = Math.floor(ms / step);
  return i18n.t(`duration.${form}.${largest}`, {
    large: Math.floor(small / 60),
    small: small % 60,
  });
}
