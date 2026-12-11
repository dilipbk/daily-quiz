// A11Y-05 and spec §12.2: the 11 category fills against Correct and Wrong, in every theme,
// in normal vision and under simulated protanopia, deuteranopia and tritanopia
// (Machado, Oliveira and Fernandes 2009, severity 1.0; distances are CIEDE2000).
// Pass lines, for every category fill against each state fill:
//   20 or more in normal vision, 10 or more in each simulation, a lightness gap (L*) of 15 or more.
// Hue against hue is held to 10 or more in normal vision and reported under each simulation.
// Run: node colour-vision.mjs   (exit code 1 on any failure; output saved as colour-vision.txt)
/* global process */
import fs from 'node:fs';
import { distance, lightness, resolve, VIEWS } from './colour.mjs';

const tokens = JSON.parse(fs.readFileSync(new URL('../tokens.json', import.meta.url), 'utf8'));
const hex = (theme, name) => resolve(tokens, tokens.semantic[theme][name]);
const fmt = (v) => v.toFixed(1).padStart(5);

const lines = [];
let failures = 0;
for (const theme of tokens.$meta.themes) {
  const fills = Object.fromEntries(Object.keys(tokens.category).map((id) => [id, hex(theme, `category.${id}.fill`)]));
  const states = { Correct: hex(theme, 'success.fill'), Wrong: hex(theme, 'error.fill') };
  lines.push(`== ${theme}: category fill against Correct ${states.Correct} and Wrong ${states.Wrong}`);
  lines.push('     pair                      normal  prot  deut  trit   gap');
  let tight = { m: 99 };
  for (const [id, fill] of Object.entries(fills)) {
    for (const [state, sHex] of Object.entries(states)) {
      const d = VIEWS.map((v) => distance(fill, sHex, v));
      const gap = Math.abs(lightness(fill) - lightness(sHex));
      const ok = d[0] >= 20 && Math.min(...d.slice(1)) >= 10 && gap >= 15;
      const m = Math.min(d[0] / 20, Math.min(...d.slice(1)) / 10, gap / 15);
      if (m < tight.m) tight = { m, id, state };
      if (!ok) failures += 1;
      lines.push(`${ok ? 'ok  ' : 'FAIL'} ${`${tokens.category[id].hue} ${fill} / ${state}`.padEnd(27)} ${d.map(fmt).join(' ')} ${fmt(gap)}`);
    }
  }
  lines.push(`   tightest in ${theme}: ${tokens.category[tight.id].hue} against ${tight.state}, ${((tight.m - 1) * 100).toFixed(0)}% above the line`);

  lines.push(`-- ${theme}: hue against hue (line: 10 in normal vision; simulations reported)`);
  const ids = Object.keys(fills);
  const rows = [];
  for (let i = 0; i < ids.length; i += 1) {
    for (let j = i + 1; j < ids.length; j += 1) {
      const d = VIEWS.map((v) => distance(fills[ids[i]], fills[ids[j]], v));
      rows.push({ name: `${tokens.category[ids[i]].hue} / ${tokens.category[ids[j]].hue}`, d });
    }
  }
  for (const r of rows.filter((x) => x.d[0] < 10)) {
    failures += 1;
    lines.push(`FAIL ${r.name.padEnd(27)} ${r.d.map(fmt).join(' ')}`);
  }
  const close = rows.filter((r) => Math.min(...r.d.slice(1)) < 10).sort((a, b) => Math.min(...a.d) - Math.min(...b.d));
  lines.push(`   ${rows.length} pairs, lowest in normal vision ${Math.min(...rows.map((r) => r.d[0])).toFixed(1)}`);
  lines.push(`   pairs under 10 in a simulation (they rely on the icon and the label, §12.2): ${close.length}`);
  for (const r of close) lines.push(`   near ${r.name.padEnd(27)} ${r.d.map(fmt).join(' ')}`);

  // Reported, not asserted: the category inks (text and line icons on a tint or a ground) against the
  // Correct and Wrong text colours. Inks are the dark or light end of each ramp, where hues converge,
  // so they never carry a category alone: the icon and the label do (§12.2, A11Y-05).
  lines.push(`-- ${theme}: category ink against the Correct and Wrong text colours (reported)`);
  const texts = { Correct: hex(theme, 'success'), Wrong: hex(theme, 'error') };
  for (const id of Object.keys(fills)) {
    const ink = hex(theme, `category.${id}.ink`);
    const cells = Object.entries(texts).map(([state, sHex]) => `${state} ${VIEWS.map((v) => distance(ink, sHex, v)).map(fmt).join(' ')}`);
    lines.push(`   ${`${tokens.category[id].hue} ${ink}`.padEnd(20)} ${cells.join('   ')}`);
  }

  // Reported: the other accents against the states and the hues they sit near.
  lines.push(`-- ${theme}: other accents (reported)`);
  const others = { Warning: hex(theme, 'warning.fill'), XP: hex(theme, 'xp.fill'), Streak: hex(theme, 'streak'), Info: hex(theme, 'info.fill') };
  for (const [name, oHex] of Object.entries(others)) {
    const near = [...Object.entries(states), ...Object.entries(fills).map(([id, f]) => [tokens.category[id].hue, f])]
      .map(([label, f]) => ({ label, d: VIEWS.map((v) => distance(oHex, f, v)) }))
      .sort((a, b) => a.d[0] - b.d[0])[0];
    lines.push(`   ${name.padEnd(8)} ${oHex} nearest ${near.label.padEnd(11)} ${near.d.map(fmt).join(' ')}`);
  }
}
lines.push(`${failures} failure(s)`);
process.stdout.write(`${lines.join('\n')}\n`);
process.exit(failures ? 1 : 0);
