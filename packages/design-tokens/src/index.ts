// Tokens as data: the four Unistyles themes, built from DS-03's tokens.json where it lives, so
// there is one source and no copy to drift (ADR 0118).
import tokens from '../../../docs/design/tokens.json';

export const themeNames = ['light', 'dark', 'hcLight', 'hcDark'] as const;
export type ThemeName = (typeof themeNames)[number];

type Camel<S extends string> = S extends `${infer Head}.${infer Tail}`
  ? `${Head}${Capitalize<Camel<Tail>>}`
  : S;
type SemanticKey = keyof typeof tokens.semantic.light;
type ColorKey = Camel<Exclude<SemanticKey, `category.${string}` | `today.${string}`>>;
type CategoryName = keyof typeof tokens.category;
type CategoryPart = 'fill' | 'onFill' | 'ink' | 'tint';
type TodayPart = SemanticKey extends infer Key
  ? Key extends `today.science.${infer Part}`
    ? Part
    : never
  : never;
type OctoShade = `octo${Capitalize<keyof (typeof tokens.octo)['rose.500']>}`;
type TypeName = keyof typeof tokens.type.scale;

/** Today's colours for one subject: the ten `today` tokens, and Octo's shading (ADR 0137). */
export type TodayColors = Record<TodayPart | OctoShade, string>;

/** `text.primary` is `theme.colors.textPrimary`. */
export const colorKey = (token: string) =>
  token.replace(/\.(\w)/g, (_, letter: string) => letter.toUpperCase());

const primitives: Record<string, Record<string, string>> = tokens.primitive;

function hex(reference: string): string {
  const [, hue, step] = /^\{(\w+)\.(\w+)\}$/.exec(reference) ?? [];
  const value = hue && step ? primitives[hue]?.[step] : undefined;
  if (!value) throw new Error(`tokens.json: ${reference} names no primitive`);
  return value;
}

/** `cobalt.600`, as the drawings of Today name it. */
export const primitiveColor = (name: string) => hex(`{${name}}`);

/** Octo's shading for its colour, a reference such as `{rose.500}`; six of the shades are mixes. */
function octoShades(reference: string) {
  const shades = Object.entries(tokens.octo[reference.slice(1, -1) as keyof typeof tokens.octo]);
  return Object.fromEntries(
    shades.map(([shade, value]) => [
      colorKey(`octo.${shade}`),
      value.startsWith('#') ? value : hex(value),
    ]),
  );
}

// One embedded font file per weight, named the same on every platform, so no style sets fontWeight.
export const weightNames: Record<number, string> = {
  400: 'Regular',
  500: 'Medium',
  600: 'SemiBold',
  700: 'Bold',
  800: 'ExtraBold',
};

function fontFamily(family: string, weight: number): string {
  // Android's name for the platform monospace. The app sets the iPhone's.
  if (family === 'mono') return 'monospace';
  const name = tokens.type.family[family as 'display' | 'text'].name;
  return `${name}-${weightNames[weight] ?? 'Regular'}`;
}

const type = Object.fromEntries(
  Object.entries(tokens.type.scale).map(([name, t]) => [
    name,
    { fontFamily: fontFamily(t.family, t.weight), fontSize: t.size, lineHeight: t.line },
  ]),
) as Record<TypeName, { fontFamily: string; fontSize: number; lineHeight: number }>;

/** The Dynamic Type text style each token scales by on iOS; `countdown` has none and stays fixed. */
export const iosRamp = Object.fromEntries(
  Object.entries(tokens.type.scale).map(([name, t]) => [
    name,
    'iosRamp' in t ? t.iosRamp : undefined,
  ]),
) as Record<TypeName, string | undefined>;

/** "28 22 30 20" is four corner radii, clockwise from the top left. */
function corners(radii: string) {
  const [topLeft = 0, topRight = 0, bottomRight = 0, bottomLeft = 0] = radii.split(' ').map(Number);
  return {
    borderTopLeftRadius: topLeft,
    borderTopRightRadius: topRight,
    borderBottomRightRadius: bottomRight,
    borderBottomLeftRadius: bottomLeft,
  };
}

const { cutPaper, cutPaperM, cutPaperS, sm, md, lg, xl, pill } = tokens.radius;

function buildTheme(name: ThemeName) {
  const colors: Record<string, string> = {};
  const category: Record<string, Record<string, string>> = {};
  const today: Record<string, Record<string, string>> = {};
  for (const [token, reference] of Object.entries(tokens.semantic[name])) {
    const [, group, domain, part] = /^(category|today)\.(\w+)\.(\w+)$/.exec(token) ?? [];
    if (domain && part)
      ((group === 'today' ? today : category)[domain] ??= {})[part] = hex(reference);
    else colors[colorKey(token)] = hex(reference);
    if (domain && part === 'octo') Object.assign(today[domain] ?? {}, octoShades(reference));
  }
  return {
    colors: colors as Record<ColorKey, string>,
    category: category as Record<CategoryName, Record<CategoryPart, string>>,
    today: today as Record<CategoryName, TodayColors>,
    type,
    space: tokens.space,
    radius: { sm, md, lg, xl, pill },
    cutPaper: { hero: corners(cutPaper), card: corners(cutPaperM), band: corners(cutPaperS) },
    // Only light lifts with a shadow: dark lifts with the raised surface, high contrast with a border.
    shadow: { float: name === 'light' ? tokens.elevation.float.light : undefined },
    highContrast: name === 'hcLight' || name === 'hcDark',
    size: tokens.size,
    motion: tokens.motion,
  };
}

export type Theme = ReturnType<typeof buildTheme>;

export const themes = Object.fromEntries(
  themeNames.map((name) => [name, buildTheme(name)]),
) as Record<ThemeName, Theme>;
