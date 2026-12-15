import { describe, expect, it } from 'vitest';
import tokens from '../../../docs/design/tokens.json';
import { colorKey, themeNames, themes } from './index.ts';

const hex = /^#[0-9A-F]{6}$/;
const domains = Object.keys(tokens.category);

describe('themes built from DS-03 tokens (ADR 0118)', () => {
  it('has the four themes', () => {
    expect(themeNames).toEqual(['light', 'dark', 'hcLight', 'hcDark']);
  });

  it('resolves known tokens to the hex DS-03 gives them', () => {
    expect(themes.light.colors.textPrimary).toBe('#17161C');
    expect(themes.dark.colors.bg).toBe('#121116');
    expect(themes.hcLight.colors.border).toBe('#000000');
    expect(themes.hcDark.category.science.ink).toBe('#CDE3FF');
  });

  it.each(themeNames)('resolves every semantic and category token in %s', (name) => {
    const theme = themes[name];
    const all = [
      ...Object.values(theme.colors),
      ...Object.values(theme.category).flatMap((c) => Object.values(c)),
    ];
    expect(all).toHaveLength(Object.keys(tokens.semantic[name]).length);
    for (const value of all) expect(value).toMatch(hex);
  });

  // A component token or a contrast pair names a semantic token; `<domain>` stands for each category.
  const lookup = (theme: (typeof themes)['light'], ref: string): string | undefined => {
    const [, domain, part] = /^category\.(\w+)\.(\w+)$/.exec(ref) ?? [];
    if (domain && part)
      return (theme.category as Record<string, Record<string, string>>)[domain]?.[part];
    return (theme.colors as Record<string, string>)[colorKey(ref)];
  };
  const refs = [
    ...Object.values(tokens.component).flatMap((v) =>
      typeof v === 'string' ? [v] : Object.values(v),
    ),
    // A pair may name a component token, which names the semantic one.
    ...tokens.pairs
      .flatMap((pair) => [pair.fg, pair.bg])
      .map((ref) => (tokens.component as Record<string, unknown>)[ref] ?? ref)
      .filter((ref) => typeof ref === 'string'),
  ]
    .filter((ref) => ref !== 'none')
    .flatMap((ref) =>
      ref.includes('<domain>') ? domains.map((d) => ref.replace('<domain>', d)) : [ref],
    );

  it.each(themeNames)('has every token a component or a contrast pair names in %s', (name) => {
    for (const ref of refs) expect(lookup(themes[name], ref), ref).toMatch(hex);
  });

  it('maps each type token to the embedded family of its weight', () => {
    expect(themes.light.type.title1).toEqual({
      fontFamily: 'Figtree-ExtraBold',
      fontSize: 28,
      lineHeight: 34,
    });
    expect(themes.light.type.headline.fontFamily).toBe('Figtree-SemiBold');
    expect(themes.light.type.body.fontFamily).toBe('Inter-Regular');
    expect(themes.light.type.caption.fontFamily).toBe('Inter-Medium');
    expect(themes.light.type.countdown.fontFamily).toBe('Inter-Bold');
  });

  it('carries the scales as given', () => {
    expect(themes.dark.space.lg).toBe(16);
    expect(themes.dark.radius.md).toBe(12);
    expect(themes.dark.size.targetAndroid).toBe(48);
    expect(themes.dark.motion.base.ms).toBe(250);
  });
});
