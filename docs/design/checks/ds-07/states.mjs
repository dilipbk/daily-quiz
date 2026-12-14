// Proves DS-07's two done-when lines from the built boards. First, every challenge state has a frame on a card, the landing or the
// result, every row has a light and a dark frame, and no board has a layout issue. Reads only the committed `out/*.dc.html.json`.
// Second, every MVP §7.11 group and row has a frame (rows carry `machine.set`). `--check <record.md>` also fails when either
// table in the record (between the states and the settings markers) differs from the boards.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'out');
// [state, label, where it must be drawn]
const STATES = [['turn', 'Your turn', ['card', 'landing']], ['progress', 'In progress', ['card']], ['waiting', 'Waiting for someone to accept (ADR 0117)', ['card', 'landing', 'result']],
  ['waitingNamed', 'Waiting for a named player', ['card']], ['won', 'Won', ['card', 'result']], ['lost', 'Lost', ['card', 'result']], ['draw', 'Draw (ADR 0117)', ['card', 'result']],
  ['expired', 'Expired, received and not played', ['card', 'landing']], ['expiredNone', 'Expired, no one accepted', ['card', 'result']],
  ['taken', 'Taken by someone else (ADR 0117)', ['landing']], ['notAvailable', 'Not available by link: no such code, or blocked (by code: 3.3)', ['landing']], ['own', 'Your own challenge', ['landing']]];
const PLACES = ['card', 'landing', 'result'];
const metas = fs.readdirSync(OUT).filter((f) => f.startsWith('ds07-') && f.endsWith('.dc.html.json')).sort().map((f) => JSON.parse(fs.readFileSync(`${OUT}/${f}`, 'utf8')));
const cell = {}, themes = {}, fails = [];
for (const m of metas) {
  if (m.issues.length) fails.push(`${m.file}: ${m.issues.length} layout issues`);
  for (const r of m.rows) {
    if (!r.vs.every((v) => v === 'AX')) (themes[r.id] ??= []).push(...r.vs);
    for (const [place, list] of Object.entries(r.machine ?? {})) for (const s of list) (cell[`${s}/${place}`] ??= []).push(`${r.ids[0]}–${r.ids.at(-1).replace(r.id, '')}`);
  }
}
for (const [id, vs] of Object.entries(themes)) if (!vs.includes('L') || !vs.includes('D')) fails.push(`${id}: needs a light and a dark frame`);
const get = (s, place, need) => { const v = cell[`${s}/${place}`]; if (!v && need) fails.push(`no frame for ${s} on the ${place}`); return v ? v.join(', ') : need ? 'EMPTY' : 'n/a'; };
const table = ['| Challenge state | ChallengeCard (10.6) | Landing (board 5) | Result (board 6) |', '|---|---|---|---|',
  ...STATES.map(([s, label, need]) => `| ${label} | ${PLACES.map((p) => get(s, p, need.includes(p))).join(' | ')} |`)].join('\n');
console.log(table);
console.log(`\n${metas.length} files, ${metas.reduce((a, m) => a + m.frames, 0)} frames`);
const rec = process.argv[2] === '--check' && fs.readFileSync(process.argv[3], 'utf8');
if (rec && rec.split('<!-- states:start -->\n')[1]?.split('\n<!-- states:end -->')[0] !== table) fails.push('the record’s state table differs from the boards');
// The second table: every §7.11 group and its rows (spec 1.7), each by the frames that draw it. V1 rows are listed, not drawn (q5, q7).
const SET = [['Account', ['Username', 'Avatar', 'Email', 'Linked sign-in providers', 'Sign out']], ['Play', ['Default mode', 'Timer', 'Auto-advance']],
  ['Notifications', ['Per-channel switches', 'Quiet hours', 'Reminder time']], ['Accessibility', ['Dyslexia-friendly font', 'High contrast', 'Reduce Motion override', 'Larger answer buttons']],
  ['Sound and haptics', ['Sound effects', 'Music', 'Volume', 'Haptics']], ['Language', ['App language', 'Content languages']],
  ['Privacy', ['Profile visibility (V1)', 'Analytics consent', 'Data export (V1)', 'Delete account']], ['Blocked users', ['List', 'Unblock']],
  ['Subscription (V1)', []], ['Help', ['FAQ', 'Contact support', 'Community guidelines', 'Report a problem']], ['About', ['Version', 'Build', 'OTA update ID', 'Licences', 'Terms', 'Privacy policy']]];
const setCell = (k) => { if (k.includes('(V1)')) return 'V1, not drawn'; const v = cell[`${k}/set`]; if (!v) fails.push(`no frame for the §7.11 row ${k}`); return v ? v.join(', ') : 'EMPTY'; };
const table2 = ['| §7.11 group | Row | Frames |', '|---|---|---|', ...SET.flatMap(([g, rows]) => [`| ${g} | (the group) | ${setCell(g)} |`, ...rows.map((r) => `| ${g} | ${r} | ${setCell(r.includes('(V1)') ? r : `${g}: ${r}`)} |`)])].join('\n');
console.log('\n' + table2);
if (rec && rec.split('<!-- settings:start -->\n')[1]?.split('\n<!-- settings:end -->')[0] !== table2) fails.push('the record’s settings table differs from the boards');
for (const f of fails) console.error('FAIL ' + f);
process.exit(fails.length ? 1 : 0);
