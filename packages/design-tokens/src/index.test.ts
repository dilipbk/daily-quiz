import { describe, expect, it } from 'vitest';
import tokens from '../../../docs/design/tokens.json';
import { colorKey, primitiveColor, themeNames, themes } from './index.ts';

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
      ...Object.values(theme.today).flatMap((c) =>
        Object.entries(c)
          .filter(([part]) => !['playShine', 'tabBar', 'tabBarSelected'].includes(part))
          .map(([, value]) => value),
      ),
    ];
    const octoShades = domains.length * Object.keys(tokens.octo['rose.500']).length;
    expect(all).toHaveLength(Object.keys(tokens.semantic[name]).length + octoShades);
    for (const value of all) expect(value).toMatch(hex);
  });

  // A component token or a contrast pair names a semantic token; `<domain>` stands for each category.
  const lookup = (theme: (typeof themes)['light'], ref: string): string | undefined => {
    const [, group, domain, part] = /^(category|today)\.(\w+)\.(\w+)$/.exec(ref) ?? [];
    if (domain && part) {
      const groups: Record<string, Record<string, string>> = theme[group as 'category' | 'today'];
      return groups[domain]?.[part];
    }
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

  it("gives Today the first subject's colours and Octo's shading (ADR 0137)", () => {
    expect(themes.light.today.science).toMatchObject({
      sky: '#F7CE3B',
      sea: '#003B99',
      octo: '#FF6A9E',
      octoShade: '#CE2D6C',
      octoBackUnder: '#EA729E',
    });
    expect(themes.dark.today.words.octo).toBe('#CAA1FF');
    expect(primitiveColor('cobalt.600')).toBe('#0068EF');
    expect(() => primitiveColor('cobalt.650')).toThrow('names no primitive');
  });

  it("lights Play's top edge two steps up its own hue", () => {
    expect(themes.light.today.science.playShine).toBe('#F9EEC7');
    expect(themes.dark.today.science.playShine).toBe('#F9EEC7');
    expect(themes.light.today.words.playShine).toBe('#0068EF');
    expect(themes.hcLight.today.sports.playShine).toBe('#3A3944');
  });

  it("lays white over the seabed for Android's tab bar, and none in high contrast", () => {
    expect(themes.dark.today.science).toMatchObject({
      tabBar: 'rgba(255, 255, 255, 0.16)',
      tabBarSelected: 'rgba(255, 255, 255, 0.2)',
    });
    expect(themes.light.today.food).toMatchObject({
      tabBar: 'rgba(255, 255, 255, 0.45)',
      tabBarSelected: 'rgba(255, 255, 255, 0.55)',
    });
    for (const name of ['hcLight', 'hcDark'] as const)
      for (const { tabBar, tabBarSelected } of Object.values(themes[name].today))
        expect([tabBar, tabBarSelected]).toEqual(['transparent', 'transparent']);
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
    expect(themes.dark.motion.idle.ms).toBe(4000);
    expect(themes.dark.motion.stagger.ms).toBe(60);
  });
});
