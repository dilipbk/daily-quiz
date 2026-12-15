// Rebuilds project/canvas.json: the canvas's own index (as last read) plus the DS-07 page and its boards. Touches only ds07- keys.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'out');
const base = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const metas = fs.readdirSync(ROOT).filter((f) => f.startsWith('ds07-') && f.endsWith('.dc.html.json')).map((f) => JSON.parse(fs.readFileSync(`${ROOT}/${f}`, 'utf8'))).sort((a, b) => a.file.localeCompare(b.file));
const PAGE = 'compete';
if (!base.pages.some((p) => p.id === PAGE)) base.pages.push({ id: PAGE, name: 'Compete, profile and settings (DS-07)' });
for (const k of Object.keys(base.boards)) if (k.startsWith('ds07-')) delete base.boards[k];
base.order = base.order.filter((k) => !k.startsWith('ds07-'));
for (const k of Object.keys(base.notes)) if (k.startsWith('ds07row')) delete base.notes[k];
const groups = [['Compete (DS-07): Inbox and History, every ChallengeCard state', (n) => n <= 2], ['Enter a code and send a challenge (DS-07): CHL-01, CHL-05', (n) => n === 3 || n === 4],
  ['Challenge landing, result and comparison (DS-07): every landing outcome, won, lost and draw', (n) => n === 5 || n === 6], ['Block and report (DS-07): SOC-03, SAFE-01, SAFE-05', (n) => n === 7 || n === 8],
  ['Profile, badges, Settings and forced update (DS-07)', (n) => n >= 9]];
let y = 0;
groups.forEach(([text, pick], gi) => { const row = metas.filter((m) => pick(m.n)); if (!row.length) return;
  let x = 0, maxH = 0; for (const m of row) { base.boards[m.file] = { x, y, w: m.w, h: m.h, title: m.title, page: PAGE }; base.order.push(m.file); x += m.w + 80; maxH = Math.max(maxH, m.h); }
  base.notes[`ds07row${gi}`] = { x: 0, y: y - 240, text, kind: 'title1', maxW: x - 80, page: PAGE }; y += maxH + 360; });
fs.writeFileSync(`${ROOT}/canvas.json`, JSON.stringify(base));
console.log('boards on page:', metas.length, 'frames:', metas.reduce((a, m) => a + m.frames, 0));
