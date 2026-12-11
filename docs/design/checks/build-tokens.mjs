// Writes ../tokens.json: the primitive ramps (ramps.mjs), the semantic tokens of spec
// §12.2 for each theme, the component tokens, and the non-colour tokens of §12.3 to §12.7.
// tokens.json is the record the checks and the artboards read. DS-11 exports it to
// packages/design-tokens after G1. Run: node build-tokens.mjs
/* global process */
import fs from 'node:fs';
import { buildPrimitives, LSTAR } from './ramps.mjs';

const THEMES = ['light', 'dark', 'hcLight', 'hcDark'];
const ref = (ramp, step) => `{${ramp}.${step}}`;
const n = (step) => ref('neutral', step);

// The 11 domains of spec §12.2. `tier` is the paper's lightness tier in every theme:
// a deep paper takes white ink, a bright paper takes black ink, and neither ever flips.
const CATEGORY = {
  science: { label: 'Science', hue: 'cobalt', tier: 'deep', icon: 'flask' },
  math: { label: 'Math & Logic', hue: 'indigo', tier: 'deep', icon: 'shapes' },
  technology: { label: 'Technology', hue: 'cyan', tier: 'bright', icon: 'chip' },
  food: { label: 'Food & Cooking', hue: 'tangerine', tier: 'bright', icon: 'pot' },
  history: { label: 'History', hue: 'terracotta', tier: 'deep', icon: 'column' },
  geography: { label: 'Geography', hue: 'teal', tier: 'deep', icon: 'globe' },
  arts: { label: 'Arts & Literature', hue: 'magenta', tier: 'deep', icon: 'palette' },
  words: { label: 'Words & Language', hue: 'violet', tier: 'bright', icon: 'letters' },
  nature: { label: 'Nature & Animals', hue: 'moss', tier: 'bright', icon: 'leaf' },
  sports: { label: 'Sports', hue: 'sunflower', tier: 'bright', icon: 'ball' },
  entertainment: { label: 'Entertainment', hue: 'rose', tier: 'bright', icon: 'clapper' },
};

// Which ramp step does which job in each theme. `state` is the fill of Correct and Wrong.
const STEP = {
  light: {
    deep: 800,
    bright: { cyan: 400, tangerine: 400, sunflower: 300, rose: 500, violet: 500, moss: 400 },
    state: 600,
    ink: 700,
    statusInk: 700,
    tint: 100,
    onDark: n(0),
    onLight: n(950),
    brightAccent: 300,
  },
  dark: {
    deep: 600,
    bright: { cyan: 300, tangerine: 300, sunflower: 300, rose: 300, violet: 300, moss: 300 },
    state: 500,
    ink: 300,
    statusInk: 400,
    tint: 950,
    onDark: n(0),
    onLight: n(950),
    brightAccent: 300,
  },
  hcLight: {
    deep: 900,
    bright: { cyan: 400, tangerine: 400, sunflower: 300, rose: 500, violet: 500, moss: 400 },
    state: 700,
    ink: 800,
    statusInk: 800,
    tint: 50,
    onDark: n(0),
    onLight: n(1100),
    brightAccent: 300,
  },
  hcDark: {
    deep: 700,
    bright: { cyan: 300, tangerine: 300, sunflower: 300, rose: 300, violet: 300, moss: 300 },
    state: 500,
    ink: 200,
    statusInk: 300,
    tint: 950,
    onDark: n(0),
    onLight: n(1100),
    brightAccent: 300,
  },
};

const NEUTRALS = {
  light: {
    bg: n(0),
    surface: n(100),
    'surface.raised': n(0),
    'surface.sunken': n(200),
    'text.primary': n(950),
    'text.secondary': n(700),
    'text.inverse': n(0),
    border: n(300),
    'border.strong': n(500),
    track: n(300),
    brand: n(950),
    'brand.contrast': n(0),
  },
  dark: {
    bg: n(1000),
    surface: n(900),
    'surface.raised': n(850),
    'surface.sunken': n(1050),
    'text.primary': n(100),
    'text.secondary': n(400),
    'text.inverse': n(950),
    border: n(800),
    'border.strong': n(500),
    track: n(800),
    brand: n(100),
    'brand.contrast': n(950),
  },
  hcLight: {
    bg: n(0),
    surface: n(0),
    'surface.raised': n(0),
    'surface.sunken': n(100),
    'text.primary': n(1100),
    'text.secondary': n(800),
    'text.inverse': n(0),
    border: n(1100),
    'border.strong': n(1100),
    track: n(200),
    brand: n(1100),
    'brand.contrast': n(0),
  },
  hcDark: {
    bg: n(1100),
    surface: n(1100),
    'surface.raised': n(1100),
    'surface.sunken': n(1000),
    'text.primary': n(0),
    'text.secondary': n(200),
    'text.inverse': n(1100),
    border: n(0),
    'border.strong': n(0),
    track: n(900),
    brand: n(0),
    'brand.contrast': n(1100),
  },
};

// A fill in the state band (step 500 or below L* 50) takes the ink that reads on it.
const onFill = (theme, step) => (LSTAR[step] >= 60 ? STEP[theme].onLight : STEP[theme].onDark);

const semantic = {};
for (const theme of THEMES) {
  const s = STEP[theme];
  const t = { ...NEUTRALS[theme] };
  // Status colours. The bare name is the ink step: safe for text, icons and thin marks on
  // every ground. `.fill` is the field, `.onFill` the ink on it, `.tint` the pale field.
  for (const [name, ramp] of [
    ['success', 'green'],
    ['error', 'red'],
    ['info', 'blue'],
  ]) {
    t[name] = ref(ramp, s.statusInk);
    t[`${name}.fill`] = ref(ramp, s.state);
    t[`${name}.onFill`] = onFill(theme, s.state);
    t[`${name}.tint`] = ref(ramp, s.tint);
  }
  // Warning, XP and premium are bright papers: their fill sits with the bright tier.
  for (const [name, ramp, fillStep] of [
    ['warning', 'amber', theme === 'light' || theme === 'hcLight' ? 400 : 300],
    ['xp', 'gold', 300],
    ['premium', 'brass', 300],
  ]) {
    t[name] = ref(ramp, s.statusInk);
    t[`${name}.fill`] = ref(ramp, fillStep);
    t[`${name}.onFill`] = s.onLight;
    t[`${name}.tint`] = ref(ramp, s.tint);
  }
  // The flame is an icon colour only: streak numbers are set in text.primary.
  t.streak = ref('flame', { light: 600, dark: 400, hcLight: 700, hcDark: 300 }[theme]);
  t['streak.tint'] = ref('flame', s.tint);
  for (const [id, c] of Object.entries(CATEGORY)) {
    const fillStep = c.tier === 'deep' ? s.deep : s.bright[c.hue];
    t[`category.${id}.fill`] = ref(c.hue, fillStep);
    t[`category.${id}.onFill`] = c.tier === 'deep' ? s.onDark : s.onLight;
    t[`category.${id}.ink`] = ref(c.hue, s.ink);
    // Code syntax (spec §11.3, ADR 0063): four roles on the ink step of four ramps. Weight and
    // slant carry the role too, so colour is never the only signal.
    const CODE = { cobalt: 'code.keyword', teal: 'code.string', terracotta: 'code.number' };
    if (CODE[c.hue]) t[CODE[c.hue]] = ref(c.hue, s.ink);
    t[`category.${id}.tint`] = ref(c.hue, s.tint);
  }
  semantic[theme] = t;
}

// Component tokens point at semantic tokens. A value may differ per theme
// ({ light, dark, hcLight, hcDark }); "none" means the part is not drawn.
const hcOnly = (token) => ({ light: 'none', dark: 'none', hcLight: token, hcDark: token });
const component = {
  'answer.idle.bg': 'surface.raised',
  'answer.idle.text': 'text.primary',
  'answer.idle.mark': 'border.strong',
  'answer.idle.border': hcOnly('border'),
  'answer.selected.bg': 'surface.raised',
  'answer.selected.border': 'brand',
  'answer.selected.mark': 'brand',
  'answer.locked.bg': 'brand',
  'answer.locked.text': 'brand.contrast',
  'answer.correct.bg': 'success.fill',
  'answer.correct.text': 'success.onFill',
  'answer.incorrect.bg': 'error.fill',
  'answer.incorrect.text': 'error.onFill',
  'answer.revealed.bg': 'success.tint',
  'answer.revealed.border': 'success',
  'answer.revealed.mark': 'success',
  'answer.revealed.text': 'text.primary',
  'answer.disabled.bg': 'surface.sunken',
  'answer.disabled.text': 'text.secondary',
  'answer.keyhint.border': 'border.strong',
  'question.card.bg': 'category.<domain>.fill',
  'question.card.text': 'category.<domain>.onFill',
  'question.ground': 'category.<domain>.tint',
  'timer.track': 'track',
  'timer.running': 'brand',
  'timer.warning': 'warning',
  'timer.paused': 'text.secondary',
  'progress.upcoming.border': 'border.strong',
  'progress.current.bg': 'category.<domain>.fill',
  'progress.current.border': 'text.primary',
  'progress.correct.bg': 'brand',
  'progress.correct.mark': 'brand.contrast',
  'progress.incorrect.border': 'brand',
  'progress.incorrect.mark': 'brand',
  'card.bg': 'surface',
  'card.border': hcOnly('border'),
  'card.title': 'text.primary',
  'card.meta': 'text.secondary',
  'chip.default.bg': 'category.<domain>.tint',
  'chip.default.icon': 'category.<domain>.ink',
  'chip.default.text': 'text.primary',
  'chip.selected.bg': 'category.<domain>.fill',
  'chip.selected.text': 'category.<domain>.onFill',
  'button.primary.bg': 'brand',
  'button.primary.text': 'brand.contrast',
  'button.secondary.bg': 'surface.sunken',
  'button.secondary.text': 'text.primary',
  'button.secondary.border': 'border.strong',
  'button.tertiary.text': 'text.primary',
  'button.destructive.bg': 'error.fill',
  'button.destructive.text': 'error.onFill',
  'button.disabled.bg': 'surface.sunken',
  'button.disabled.text': 'text.secondary',
  'streak.lit': 'streak',
  'streak.inactive': 'text.secondary',
  'streak.frozen': 'info',
  'xpbar.track': 'track',
  'xpbar.fill': 'xp.fill',
  'xpbar.edge': 'text.primary',
  'goalring.track': 'track',
  'goalring.progress': 'brand',
  'progress.track': 'track',
  'progress.fill': 'brand',
  'code.bg': 'surface.sunken',
  'code.text': 'text.primary',
  'code.comment': 'text.secondary',
  'level.bg': 'brand',
  'level.text': 'brand.contrast',
  'badge.locked.bg': 'surface.sunken',
  'badge.locked.mark': 'text.secondary',
  'toast.bg': 'brand',
  'toast.text': 'brand.contrast',
  'banner.offline.bg': 'surface.sunken',
  'banner.offline.text': 'text.primary',
  'skeleton.bg': 'surface.sunken',
  'focus.ring': 'brand',
};

// Every foreground and ground the components put together. contrast.mjs asserts each one in
// every theme. kind: "text" (4.5:1, 7:1 in high contrast) or "ui" (3:1, 4.5:1 in high contrast).
const grounds = ['bg', 'surface', 'surface.raised', 'surface.sunken'];
const pairs = [];
const pair = (fg, bg, kind = 'text') => pairs.push({ fg, bg, kind });
for (const g of grounds) {
  pair('text.primary', g);
  pair('text.secondary', g);
  pair('border.strong', g, 'ui');
  pair('brand', g, 'ui');
  pair('streak', g, 'ui');
  for (const s of ['success', 'error', 'warning', 'info', 'xp', 'premium']) pair(s, g);
}
pair('brand.contrast', 'brand');
pair('text.inverse', 'text.primary');
for (const s of ['success', 'error', 'warning', 'info', 'xp', 'premium']) {
  pair(`${s}.onFill`, `${s}.fill`);
  pair('text.primary', `${s}.tint`);
  pair(s, `${s}.tint`);
}
pair('text.primary', 'streak.tint');
pair('streak', 'streak.tint', 'ui');
for (const id of Object.keys(CATEGORY)) {
  pair(`category.${id}.onFill`, `category.${id}.fill`);
  pair('text.primary', `category.${id}.tint`);
  pair('text.secondary', `category.${id}.tint`);
  pair(`category.${id}.ink`, `category.${id}.tint`);
  for (const g of ['bg', 'surface', 'surface.raised']) pair(`category.${id}.ink`, g);
  pair('border.strong', `category.${id}.tint`, 'ui');
}
// Every fill a track can hold, against the track. The XP fill is a bright paper, so its ink edge
// is the mark that is held to the line.
for (const f of ['timer.running', 'timer.warning', 'timer.paused', 'goalring.progress', 'progress.fill', 'xpbar.edge']) pair(f, 'track', 'ui');
for (const r of ['code.text', 'code.comment', 'code.keyword', 'code.string', 'code.number']) pair(r, 'code.bg');
for (const g of ['bg', 'surface', 'surface.raised']) pair('button.secondary.border', g, 'ui');
pair('answer.disabled.text', 'answer.disabled.bg');
pair('answer.locked.text', 'answer.locked.bg');
pair('button.disabled.text', 'button.disabled.bg');

const tokens = {
  $meta: {
    ticket: 'DS-03',
    direction: 'A, Cut paper (Octoday)',
    note: 'Written by docs/design/checks/build-tokens.mjs. The checks in docs/design/checks read this file. DS-11 exports it to packages/design-tokens after G1.',
    themes: THEMES,
    lightnessSchedule: LSTAR,
  },
  primitive: buildPrimitives(),
  semantic,
  component,
  category: CATEGORY,
  pairs,
  type: {
    family: {
      display: {
        name: 'Figtree',
        use: 'Titles, questions, answers, numbers',
        licence: 'SIL OFL 1.1',
      },
      text: { name: 'Inter', use: 'Explanations, body, small text, the countdown', licence: 'SIL OFL 1.1' },
      mono: { name: 'The platform monospace: Menlo on iPhone, the system monospace on Android', use: 'Code blocks and inline code; no third bundled family', licence: 'system' },
      fallback: ['Inter', 'Noto Sans', 'Noto Sans Devanagari', 'Noto Sans Arabic', 'the platform CJK face'],
      dyslexia: {
        name: 'Lexend',
        use: 'Replaces both families when the setting is on (A11Y-12); the timer, scores and the countdown keep their tabular figures in Inter',
        licence: 'SIL OFL 1.1 (read from the publisher\'s page; checked against the font file when it is added, DS-12)',
      },
    },
    // size / line at the default text setting. `ax5` is the size at iOS accessibility size 5
    // (the platform ramp named in `iosRamp`); Android's largest setting doubles `size`.
    scale: {
      display: { family: 'display', weight: 800, size: 34, line: 40, iosRamp: 'largeTitle', ax5: 60, use: 'Results score, milestones' },
      title1: { family: 'display', weight: 800, size: 28, line: 34, iosRamp: 'title1', ax5: 58, use: 'Screen titles' },
      title2: { family: 'display', weight: 700, size: 22, line: 28, iosRamp: 'title2', ax5: 56, use: 'Question text (short)' },
      title3: { family: 'display', weight: 700, size: 20, line: 25, iosRamp: 'title3', ax5: 55, use: 'Question text (long)' },
      headline: { family: 'display', weight: 600, size: 17, line: 22, iosRamp: 'headline', ax5: 53, use: 'Answer text, card titles' },
      body: { family: 'text', weight: 400, size: 17, line: 22, iosRamp: 'body', ax5: 53, use: 'Explanations, body copy' },
      callout: { family: 'text', weight: 400, size: 16, line: 21, iosRamp: 'callout', ax5: 51, use: 'Secondary content' },
      footnote: { family: 'text', weight: 400, size: 13, line: 18, iosRamp: 'footnote', ax5: 44, use: 'Metadata' },
      caption: { family: 'text', weight: 500, size: 12, line: 16, iosRamp: 'caption1', ax5: 43, use: 'Labels' },
      code: { family: 'mono', weight: 400, size: 15, line: 22, iosRamp: 'subheadline', ax5: 49, use: 'Code blocks and inline code (spec §11.3)' },
      countdown: { family: 'text', weight: 700, size: 88, line: 96, iosRamp: 'none', ax5: 88, use: 'The 3-2-1 before a timed session; fixed size, tabular figures' },
    },
    lineHeightRatio: 'line / size, kept at every text size',
    numerals: 'tabular figures (tnum) for the timer, scores, XP and countdowns',
    chromeCap: 1.6,
    weights: 'Each token names its own weight. A label or a number may be set heavier, on the steps 500, 600, 700 and 800; nothing is set lighter than its token.',
  },
  space: { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, '2xl': 32, '3xl': 48, gutterPhone: 16, gutterTablet: 24, contentMax: 640 },
  radius: { sm: 8, md: 12, lg: 16, xl: 24, pill: 999, cutPaper: '28 22 30 20', cutPaperM: '21 17 23 15', cutPaperS: '17 13 18 12', cutPaperUse: 'cutPaper on the hero card; cutPaperM (x0.75) on cards and tiles; cutPaperS (x0.6) on bands and swatches' },
  elevation: {
    float: {
      light: '0 1px 2px rgba(23,22,28,0.08), 0 6px 16px rgba(23,22,28,0.06)',
      dark: 'none; surface.raised is the lift',
      hcLight: 'none; the border is the lift',
      hcDark: 'none; the border is the lift',
    },
  },
  size: {
    targetIos: 44,
    targetAndroid: 48,
    answerMinHeight: 64,
    answerSessionIphone: 80,
    answerSessionAndroid: 88,
    answerLarger: 96,
    buttonS: 36,
    buttonM: 48,
    buttonL: 56,
    targetGap: 8,
    targetBranded: 48,
    avatarSm: 32,
    avatarMd: 40,
    avatarLg: 64,
    avatarXl: 96,
    progressBar: 4,
    xpBar: 12,
  },
  motion: {
    instant: { ms: 100, or: 'snappy', use: 'Press feedback' },
    fast: { ms: 150, use: 'Chips, toggles, small state changes' },
    base: { ms: 250, use: 'Elements entering or leaving, content changes' },
    slow: { ms: 400, use: 'XP bar fill, progress' },
    celebrate: { ms: 1000, range: '800 to 1200', use: 'Confetti, level up, milestones' },
    spin: { ms: 1000, easing: 'linear', use: 'One turn of a loading spinner, repeated while loading. Reduce Motion: no turn; the mark stands still and its opacity goes from 1 to 0.6 and back once per 1000 ms' },
    snappy: { damping: 20, stiffness: 300, use: 'Buttons, selection' },
    gentle: { damping: 18, stiffness: 150, use: 'Cards, sheets content' },
    bouncy: { damping: 10, stiffness: 180, use: 'Rewards, badges' },
    reduceMotion: 'Movement becomes a fade of at most 150 ms; no parallax, no particles',
  },
  haptic: {
    selection: { trigger: 'Option tap, chip toggle', proposed: 'Also every other tappable that is not the primary button, so that rule 1.8 holds (open point for the PM)', call: 'selectionAsync()' },
    tap: { trigger: 'Primary button', call: 'impactAsync(Light)' },
    correct: { trigger: 'Correct answer', call: 'notificationAsync(Success)' },
    wrong: { trigger: 'Incorrect answer', call: 'notificationAsync(Error)' },
    tick: { trigger: "Each of the timer's last 3 s", call: 'impactAsync(Light)' },
    milestone: { trigger: 'Level up, streak milestone, badge', call: 'notificationAsync(Success) then impactAsync(Heavy)' },
    rule: 'At most one haptic per 100 ms; the user toggle and the system setting are respected',
  },
  sound: {
    tokens: ['tap', 'correct', 'wrong', 'tick', 'countdown', 'streak', 'levelUp', 'celebrate'],
    rule: 'At most 400 ms except celebrate; loudness-normalized; mixes with other audio; every sound is paired with a visible change (A11Y-13)',
  },
};

const out = new URL('../tokens.json', import.meta.url);
fs.writeFileSync(out, `${JSON.stringify(tokens, null, 2)}\n`);
process.stdout.write(`tokens.json written: ${Object.keys(tokens.primitive).length} ramps, ${Object.keys(semantic.light).length} semantic tokens per theme, ${Object.keys(component).length} component tokens, ${pairs.length} pairs\n`);
