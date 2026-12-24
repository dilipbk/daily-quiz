// A11Y-06: every text and interface pair in tokens.json, in every theme.
// Pass lines: text 4.5:1 and interface marks 3:1 in light and dark; 7:1 and 4.5:1 in high contrast.
// Run: node contrast.mjs   (exit code 1 on any failure; output saved as contrast.txt)
/* global process */
import fs from 'node:fs';
import { contrast, over, resolve } from './colour.mjs';

const tokens = JSON.parse(fs.readFileSync(new URL('../tokens.json', import.meta.url), 'utf8'));
const LINES = {
  light: { text: 4.5, ui: 3 },
  dark: { text: 4.5, ui: 3 },
  hcLight: { text: 7, ui: 4.5 },
  hcDark: { text: 7, ui: 4.5 },
};

const lookup = (theme, name) => {
  let v = tokens.component[name] ?? name;
  if (typeof v === 'object') v = v[theme];
  if (v === 'none') return null;
  const sem = tokens.semantic[theme][v];
  if (sem === undefined) throw new Error(`Unknown token ${name} (${v}) in ${theme}`);
  return resolve(tokens, sem);
};

// Android's tab bar over Today: white laid over the seabed, and the selected tab's over the bar's.
const throughGlass = (ground, ink, part) => {
  const { bar, selected } = tokens.glass[ink === '#FFFFFF' ? 'darkSea' : 'brightSea'];
  const onBar = over('#FFFFFF', bar, ground);
  return part === 'bar' ? onBar : over('#FFFFFF', selected, onBar);
};

const lines = [];
let failures = 0;
let count = 0;
for (const theme of tokens.$meta.themes) {
  lines.push(`== ${theme}: text ${LINES[theme].text}:1, interface ${LINES[theme].ui}:1`);
  let worst = { ratio: 99 };
  for (const { fg, bg, kind, glass } of tokens.pairs) {
    // High contrast has no glass: its labels stand on the seabed, a pair of its own.
    if (glass && theme.startsWith('hc')) continue;
    const a = lookup(theme, fg);
    const ground = lookup(theme, bg);
    if (!a || !ground) continue;
    const b = glass ? throughGlass(ground, a, glass) : ground;
    const ratio = contrast(a, b);
    const ok = ratio >= LINES[theme][kind];
    count += 1;
    if (!ok) failures += 1;
    if (ratio / LINES[theme][kind] < worst.ratio) worst = { ratio: ratio / LINES[theme][kind], fg, bg: glass ? `${bg} (${glass})` : bg, value: ratio };
    lines.push(`${ok ? 'ok  ' : 'FAIL'} ${ratio.toFixed(2).padStart(5)}  ${kind.padEnd(4)}  ${fg} ${a} on ${bg}${glass ? ` (${glass})` : ''} ${b}`);
  }
  lines.push(`   tightest in ${theme}: ${worst.fg} on ${worst.bg} at ${worst.value.toFixed(2)}:1`);
}

// Reported, not asserted: a category fill against the ground it sits on. Below 3:1 the fill
// must carry ink text or an ink edge and is never a thin line, a small dot or text
// (ds-03-design-system.md, "Bright papers on a pale ground"). In high contrast every
// field has a border, so the edge carries it.
lines.push('== category fills against the ground (reported; see the bright-paper rule)');
for (const theme of ['light', 'dark']) {
  for (const id of Object.keys(tokens.category)) {
    const fill = lookup(theme, `category.${id}.fill`);
    const row = ['bg', 'surface', `category.${id}.tint`].map((g) => `${g} ${contrast(fill, lookup(theme, g)).toFixed(2)}`);
    const low = contrast(fill, lookup(theme, 'bg')) < 3;
    lines.push(`${low ? 'rule' : 'ok  '}  ${theme.padEnd(5)} ${id.padEnd(13)} ${fill}  ${row.join('  ')}`);
  }
}
lines.push(`${count} pairs checked, ${failures} failure(s)`);
process.stdout.write(`${lines.join('\n')}\n`);
process.exit(failures ? 1 : 0);
