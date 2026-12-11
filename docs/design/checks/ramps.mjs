// How the primitive ramps in tokens.json were derived. `node ramps.mjs` prints them;
// build-tokens.mjs writes them into tokens.json. tokens.json is the record: run this
// again only to re-tune a hue, then re-run every check.
//
// Every ramp shares one lightness schedule (CIE L*), so a step number means the same
// lightness in every hue. The schedule is what keeps the category papers out of the
// band that Correct and Wrong own (see ds-03-design-system.md, "The lightness tiers").
import { oklchToLinear, inGamut, linearToHex, linearToLab, lightness } from './colour.mjs';

export const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
export const LSTAR = {
  50: 97,
  100: 94,
  200: 89.5,
  300: 84,
  400: 73,
  500: 65,
  600: 47,
  700: 37,
  800: 28,
  900: 19,
  950: 11,
};
// Share of the hue's peak chroma asked for at each step; the sRGB gamut caps it further.
const SHAPE = {
  50: 0.14,
  100: 0.26,
  200: 0.48,
  300: 0.8,
  400: 1,
  500: 1,
  600: 1,
  700: 1,
  800: 1,
  900: 0.85,
  950: 0.6,
};

// h: OKLCH hue. c: peak chroma. toLight / toDark: hue drift, in degrees, at the two ends.
export const HUES = {
  cobalt: { h: 259, c: 0.24, toLight: -6, toDark: 2 },
  indigo: { h: 297, c: 0.24, toLight: -4, toDark: 0 },
  cyan: { h: 218, c: 0.15, toLight: -6, toDark: 8 },
  tangerine: { h: 54, c: 0.2, toLight: 12, toDark: -8 },
  terracotta: { h: 38, c: 0.07, toLight: 6, toDark: 0 },
  teal: { h: 186, c: 0.13, toLight: -4, toDark: 4 },
  magenta: { h: 344, c: 0.24, toLight: -4, toDark: 0 },
  violet: { h: 306, c: 0.21, toLight: -6, toDark: 0 },
  moss: { h: 116, c: 0.13, toLight: -4, toDark: 4 },
  sunflower: { h: 88, c: 0.2, toLight: 6, toDark: -14 },
  rose: { h: 2, c: 0.2, toLight: -4, toDark: 4 },
  green: { h: 148, c: 0.2, toLight: 4, toDark: 2 },
  red: { h: 27, c: 0.24, toLight: -8, toDark: 0 },
  amber: { h: 74, c: 0.18, toLight: 14, toDark: -16 },
  blue: { h: 246, c: 0.17, toLight: -8, toDark: 6 },
  gold: { h: 80, c: 0.19, toLight: 8, toDark: -16 },
  flame: { h: 43, c: 0.21, toLight: 14, toDark: -6 },
  brass: { h: 86, c: 0.075, toLight: 4, toDark: -10 },
};

// Paper is warm, ink is cool: the neutrals are placed by hand and run past 950 because
// the dark theme needs three near-black layers.
export const NEUTRAL = {
  0: '#FFFFFF',
  50: '#FAF9F6',
  100: '#F3F1EC',
  200: '#E9E6DF',
  300: '#D9D6CF',
  400: '#A9A6B5',
  500: '#7C7B88',
  600: '#6A6976',
  700: '#5A5866',
  800: '#3A3944',
  850: '#2A2933',
  900: '#1F1E26',
  950: '#17161C',
  1000: '#121116',
  1050: '#0B0A0E',
  1100: '#000000',
};

const fit = (L, C, h) => {
  // Largest chroma at or under C that sRGB can show at this lightness and hue.
  if (inGamut(oklchToLinear(L, C, h))) return oklchToLinear(L, C, h);
  let lo = 0;
  let hi = C;
  for (let i = 0; i < 30; i += 1) {
    const mid = (lo + hi) / 2;
    if (inGamut(oklchToLinear(L, mid, h))) lo = mid;
    else hi = mid;
  }
  return oklchToLinear(L, lo, h);
};

export const ramp = ({ h, c, toLight = 0, toDark = 0 }) => {
  const out = {};
  for (const step of STEPS) {
    const target = LSTAR[step];
    const t = (target - 55) / 42; // +1 at the light end, -1 at the dark end
    const hue = h + (t > 0 ? toLight * t : toDark * -t);
    let lo = 0;
    let hi = 1;
    let lin = [0, 0, 0];
    for (let i = 0; i < 40; i += 1) {
      const mid = (lo + hi) / 2;
      lin = fit(mid, c * SHAPE[step], hue).map((v) => Math.min(1, Math.max(0, v)));
      if (linearToLab(lin)[0] < target) lo = mid;
      else hi = mid;
    }
    out[step] = linearToHex(lin);
  }
  return out;
};

export const buildPrimitives = () => {
  const primitive = { neutral: NEUTRAL };
  for (const [name, spec] of Object.entries(HUES)) primitive[name] = ramp(spec);
  return primitive;
};

if (import.meta.url === `file://${process.argv[1]}`) {
  for (const [name, steps] of Object.entries(buildPrimitives())) {
    console.log(
      name.padEnd(11),
      Object.entries(steps)
        .map(([s, hex]) => `${s}:${hex}(${lightness(hex).toFixed(0)})`)
        .join(' '),
    );
  }
}
