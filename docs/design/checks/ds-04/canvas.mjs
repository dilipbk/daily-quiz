// Rebuilds project/canvas.json: the canvas's own index (as last read) plus the DS-04 page and its boards.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'out');
const base = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const metas = fs.readdirSync(ROOT).filter((f) => f.endsWith('.dc.html.json')).map((f) => JSON.parse(fs.readFileSync(`${ROOT}/${f}`, 'utf8'))).sort((a, b) => a.file.localeCompare(b.file));
const PAGE = 'coreloop';
if (!base.pages.some((p) => p.id === PAGE)) base.pages.push({ id: PAGE, name: 'Core loop (DS-04)' });
for (const k of Object.keys(base.boards)) if (k.startsWith('ds04-')) delete base.boards[k];
base.order = base.order.filter((k) => !k.startsWith('ds04-'));
for (const k of Object.keys(base.notes)) if (k.startsWith('ds04row')) delete base.notes[k];
const groups = [['Today (DS-04): the four daily-card states of DLY-04', (n) => n <= 6], ['Session (DS-04): every state of spec §10.2, for each of the five question types', (n) => n >= 7 && n <= 16], ['Results, review and share (DS-04): RES-01, RES-03, DLY-05', (n) => n >= 17]];
let y = 0;
groups.forEach(([text, pick], gi) => { const row = metas.filter((m) => pick(parseInt(m.file.slice(5, 7), 10))); if (!row.length) return;
  let x = 0, maxH = 0; for (const m of row) { base.boards[m.file] = { x, y, w: m.w, h: m.h, title: m.title, page: PAGE }; base.order.push(m.file); x += m.w + 80; maxH = Math.max(maxH, m.h); }
  base.notes[`ds04row${gi}`] = { x: 0, y: y - 240, text, kind: 'title1', maxW: x - 80, page: PAGE }; y += maxH + 360; });
fs.writeFileSync(`${ROOT}/canvas.json`, JSON.stringify(base));
console.log('boards on page:', metas.length, 'frames:', metas.reduce((a, m) => a + m.frames, 0));
