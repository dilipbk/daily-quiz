// Proves DS-04's done-when from the built boards: every §10.2 state has a frame, per question type where the state depends on it,
// every row has a light and a dark frame, and no board has a layout issue. Prints the table the record carries.
// `--check <record.md>` also fails when the record's table (between the states markers) differs from the boards.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'out');
const TYPES = ['single_choice', 'true_false', 'image_choice', 'type_answer', 'ordering'];
const PER_TYPE = ['presenting', 'locked', 'revealing', 'explaining'];
const SHARED = ['loading', 'error', 'intro', 'paused', 'finishing', 'abandoned', 'reconnecting'];
const metas = fs.readdirSync(OUT).filter((f) => f.endsWith('.dc.html.json')).sort().map((f) => JSON.parse(fs.readFileSync(`${OUT}/${f}`, 'utf8')));
const cell = {}, themes = {}, fails = [];
for (const m of metas) {
  if (m.issues.length) fails.push(`${m.file}: ${m.issues.length} layout issues`);
  const html = fs.readFileSync(`${OUT}/${m.file}`, 'utf8');
  for (const r of m.rows) {
    const vs = r.ids.map((id) => html.match(new RegExp(`data-frame="${id.replace('.', '\\.')}" data-v="(\\w+)"`))?.[1]);
    // A state may spread its themes over rows: a largest-text row, or a pair of rows titled "…: light" and "…: dark".
    const key = `${m.n} ${r.title.replace(/: (light|dark)$/, '')}`;
    if (!vs.every((v) => v === 'AX')) (themes[key] ??= { id: r.id, vs: [] }).vs.push(...vs);
    if (r.machine) (cell[`${r.machine.state}/${r.machine.type}`] ??= []).push(`${r.ids[0]}–${r.ids.at(-1).slice(-1)}`);
  }
}
for (const t of Object.values(themes)) if (!t.vs.includes('L') || !t.vs.includes('D')) fails.push(`${t.id}: needs a light and a dark frame`);
const get = (s, t) => { const v = cell[`${s}/${t}`]; if (!v) fails.push(`no frame for ${s} × ${t}`); return v ? v.join(', ') : 'EMPTY'; };
const table = ['| §10.2 state | ' + TYPES.map((t) => `\`${t}\``).join(' | ') + ' |', '|---|' + TYPES.map(() => '---').join('|') + '|',
  ...PER_TYPE.map((s) => `| \`${s}\` | ${TYPES.map((t) => get(s, t)).join(' | ')} |`),
  ...SHARED.map((s) => `| \`${s}\` | ${get(s, 'all')} (every type) ||||| `.trimEnd())].join('\n');
console.log(table);
console.log(`\n${metas.length} files, ${metas.reduce((a, m) => a + m.frames, 0)} frames`);
const rec = process.argv[2] === '--check' && fs.readFileSync(process.argv[3], 'utf8');
if (rec && rec.split('<!-- states:start -->\n')[1]?.split('\n<!-- states:end -->')[0] !== table) fails.push('the record’s state table differs from the boards');
for (const f of fails) console.error('FAIL ' + f);
process.exit(fails.length ? 1 : 0);
