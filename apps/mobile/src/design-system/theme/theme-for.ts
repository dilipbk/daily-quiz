import { themeNames, type ThemeName } from '@repo/design-tokens';

/** An explicit preference wins; otherwise the theme follows the system's scheme and contrast. */
export function themeFor(
  preference: string | undefined,
  colorScheme: string | null | undefined,
  highContrast: boolean,
): ThemeName {
  const explicit = themeNames.find((name) => name === preference);
  if (explicit) return explicit;
  const dark = colorScheme === 'dark';
  if (highContrast) return dark ? 'hcDark' : 'hcLight';
  return dark ? 'dark' : 'light';
}
