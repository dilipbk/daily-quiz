// Proves DS-06's done-when from the built boards: loading, empty, no-results and offline each have frames on every screen
// where they can occur, every state has a light and a dark frame, and no board has a layout issue.
// Reads only the committed `out/*.dc.html.json`. `--check <record.md>` also fails when the record's table differs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'out');
const SCREENS = ['Explore home', 'Domain', 'Topic', 'Collection', 'Search', 'Filter sheet', 'Quiz detail'];
const STATES = ['loading', 'empty', 'no-results', 'offline'];
const NA = { // the reason each cell cannot occur (boards' headers say the same)
  'Explore home/empty': 'n/a: every domain has topics (ADR 0114 d11)', 'Explore home/no-results': 'n/a: a chip that empties every shelf leaves the grid (board 1)',
  'Domain/empty': 'n/a: every domain has topics (ADR 0114 d11)', 'Domain/no-results': 'n/a: no search or filter of its own',
  'Collection/no-results': 'n/a: no search or filter of its own', 'Filter sheet/empty': 'n/a: the groups are fixed',
  'Quiz detail/no-results': 'n/a: no search or filter',
};
const metas = fs.readdirSync(OUT).filter((f) => f.endsWith('.dc.html.json')).sort().map((f) => JSON.parse(fs.readFileSync(`${OUT}/${f}`, 'utf8')));
const cell = {}, fails = [];
for (const m of metas) {
  if (m.issues.length) fails.push(`${m.file}: ${m.issues.length} layout issues`);
  for (const r of m.rows) {
    if (!r.vs.every((v) => v === 'AX') && !(r.vs.includes('L') && r.vs.includes('D'))) fails.push(`${r.id}: needs a light and a dark frame`);
    if (r.machine) (cell[`${r.machine.screen}/${r.machine.state}`] ??= []).push(`${r.ids[0]}–${r.ids.at(-1).slice(r.id.length)}`);
  }
}
const get = (s, t) => { const v = cell[`${s}/${t}`]; if (v) return v.join(', '); if (NA[`${s}/${t}`]) return NA[`${s}/${t}`]; fails.push(`no frame for ${s} × ${t}`); return 'EMPTY'; };
const table = ['| Screen | ' + STATES.map((t) => `\`${t}\``).join(' | ') + ' |', '|---|' + STATES.map(() => '---').join('|') + '|', ...SCREENS.map((s) => `| ${s} | ${STATES.map((t) => get(s, t)).join(' | ')} |`)].join('\n');
console.log(table);
console.log(`\n${metas.length} files, ${metas.reduce((a, m) => a + m.frames, 0)} frames`);
const rec = process.argv[2] === '--check' && fs.readFileSync(process.argv[3], 'utf8');
if (rec && rec.split('<!-- states:start -->\n')[1]?.split('\n<!-- states:end -->')[0] !== table) fails.push('the record’s state table differs from the boards');
for (const f of fails) console.error('FAIL ' + f);
process.exit(fails.length ? 1 : 0);
