// Contrast of every colour pair the header and tab bar use, in the four themes (A11Y-06). Exits non-zero on a failure.
import { ctxOf } from './g-chrome.mjs';
const PAIRS = [ // [foreground, background, minimum, what]
  ['text.primary', 'bg', 4.5, 'header title'], ['text.secondary', 'bg', 4.5, 'header date'], ['text.primary', 'surface.sunken', 4.5, 'pressed header icon'],
  ['border.strong', 'bg', 3, 'labelled header button outline'], ['focus.ring', 'bg', 3, 'focus ring on the header'], ['focus.ring', 'surface', 3, 'focus ring on the tab bar'],
  ['brand', 'surface', 3, 'selected tab shape'], ['brand.contrast', 'brand', 4.5, 'selected tab icon, badge figures'], ['text.primary', 'surface', 4.5, 'selected tab label'],
  ['text.secondary', 'surface', 4.5, 'unselected tab label and icon'], ['text.primary', 'surface.sunken', 4.5, 'pressed tab icon'], ['brand', 'surface', 3, 'badge on the bar'],
  ['streak.lit', 'bg', 3, 'played flame'], ['streak.inactive', 'bg', 3, 'unplayed flame outline'], ['border.strong', 'surface.sunken', 3, 'search field outline on its fill'],
];
const lum = (hex) => { const c = hex.replace('#', '').match(/../g).map((x) => parseInt(x, 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
let fail = 0;
for (const [v, name] of [['L', 'light'], ['D', 'dark'], ['HC', 'high contrast light'], ['HCD', 'high contrast dark']]) {
  const ctx = ctxOf(v);
  console.log(`== ${name}`);
  for (const [f, b, min, what] of PAIRS) { const r = ratio(ctx.c(f), ctx.c(b)); if (r < min) fail++; console.log(`${r < min ? 'FAIL' : 'ok  '} ${r.toFixed(2).padStart(6)} ≥ ${min}  ${f} ${ctx.c(f)} on ${b} ${ctx.c(b)}  (${what})`); }
}
console.log(fail ? `${fail} failures` : 'all pairs pass');
process.exit(fail ? 1 : 0);
