// Rebuilds project/canvas.json: the canvas's own index (as last read) plus the DS-06 page and its boards.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'out');
const base = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const metas = fs.readdirSync(ROOT).filter((f) => f.endsWith('.dc.html.json')).map((f) => JSON.parse(fs.readFileSync(`${ROOT}/${f}`, 'utf8'))).sort((a, b) => a.file.localeCompare(b.file));
const PAGE = 'explore';
if (!base.pages.some((p) => p.id === PAGE)) base.pages.push({ id: PAGE, name: 'Explore (DS-06)' });
for (const k of Object.keys(base.boards)) if (k.startsWith('ds06-')) delete base.boards[k];
base.order = base.order.filter((k) => !k.startsWith('ds06-'));
for (const k of Object.keys(base.notes)) if (k.startsWith('ds06row')) delete base.notes[k];
const groups = [['Explore and browse (DS-06): EXP-01, EXP-02, EXP-05', (n) => n <= 6], ['Search and filters (DS-06): EXP-03, EXP-04', (n) => n >= 7 && n <= 10], ['Quiz detail (DS-06): PLAY-01, PLAY-02', (n) => n >= 11]];
let y = 0;
groups.forEach(([text, pick], gi) => { const row = metas.filter((m) => pick(parseInt(m.file.slice(5, 7), 10))); if (!row.length) return;
  let x = 0, maxH = 0; for (const m of row) { base.boards[m.file] = { x, y, w: m.w, h: m.h, title: m.title, page: PAGE }; base.order.push(m.file); x += m.w + 80; maxH = Math.max(maxH, m.h); }
  base.notes[`ds06row${gi}`] = { x: 0, y: y - 240, text, kind: 'title1', maxW: x - 80, page: PAGE }; y += maxH + 360; });
fs.writeFileSync(`${ROOT}/canvas.json`, JSON.stringify(base));
console.log('boards on page:', metas.length, 'frames:', metas.reduce((a, m) => a + m.frames, 0));
