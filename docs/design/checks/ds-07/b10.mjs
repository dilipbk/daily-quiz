import { bd, parts, appBar, badgeGrid, badgeArt, progressBar, earnedOn, BADGES, button, ann, offlineBanner, ty, esc, tag, p } from './g-settings.mjs';
import { sheet } from '../ds-04/lib.mjs';

const N = {
  'Role, label, state': 'Header title is a heading; “7 of 15 earned” is the first text under it. Each section title is a heading. Each BadgeTile is one button: name, state, count and how to earn it in one label (12.5). The sheet is a dialog labelled with the badge’s name; its art is hidden.',
  'Focus and announcements': 'Focus starts on the header title. The sheet takes focus on its heading and returns it to the tile when it closes. Opening a New badge clears “New” (12.5); nothing is announced.',
  'Haptics and sound': 'selection on a tile (12.5) and on Close (DS-03 decision 15). The handle, a swipe down and Back: the platform’s own. No sound: earning plays in CelebrationLayer, never here.',
  'Motion': 'The sheet rises (platform). Tiles hold still: a badge is earned at results (14.4), not here.',
  'Reduce Motion': 'The platform’s own: the sheet fades in.',
  'Reach and targets': 'Tiles 104 × at least 128 dp, 12 apart, three to a row; one column at the largest text. Back 48 dp. iPhone 390 × 844: the grid fills the whole screen; the sheet’s Close sits at its foot, inside the thumb zone.',
  'Longer strings': 'Checked at 40% longer: tile names wrap inside the 104 dp tile by width, as each language breaks them (no forced break), and the tiles in a row share the tallest tile’s height; the count and the goal wrap under the name.',
  'Tokens and components': 'Native header 16.2 with Back; BadgeTile 12.5 (card.bg, badge.locked.bg, badge.locked.mark, category fills, streak.tint, xp.fill, brand); StatusTag strong 10.7; bottom sheet 16.3; Button secondary 13.1.',
};
// A new player's nearest goal in each track carries its count (10.5); every topic is its own track.
const NEXT = { '3-day streak': 3, 'Five wins': 5 };
const SECTIONS = [['Streaks', BADGES.slice(0, 7)], ['Perfect scores', BADGES.slice(7, 9)], ['Topics', BADGES.slice(9, 13)], ['Challenges', BADGES.slice(13)]];
const top = (ctx, an) => appBar(ctx, 'Badges', { back: true, an });
const sec = (ctx, t, an) => ann(ctx, an, `<h2 style="margin: 8px 0 0; ${ty(ctx, 'headline', { w: 700 })} color: ${ctx.c('text.primary')}">${esc(t)}</h2>`);
const count = (ctx, n = 7, an) => p(ctx, `${n} of 15 earned`, { tok: 'callout', w: 600, an });
const grid = (ctx, o = {}) => SECTIONS.flatMap(([t, list], i) => [sec(ctx, t, o.an && i === 0 ? 3 : 0), badgeGrid(ctx, o.map ? list.map(o.map) : list, { an: o.an && i === 0 ? [4] : [] })]);
const scr = (ctx, body, o = {}) => ({ top: top(ctx, o.an ?? 1) + (o.banner ?? ''), body: count(ctx, o.n, o.an === 0 ? 0 : o.countAn) + body.join(''), barBg: ctx.c('bg'), bodyStyle: 'overflow: hidden" data-scrolls="1', layer: o.layer, oneScreen: o.oneScreen });
// The badge sheet: the art large, the name, the state in words, how it is earned, then Close.
function badgeSheet(ctx, b) {
  const [name, , , st, goal, cnt] = b;
  const state = st === 'on' || st === 'new' ? `Earned on ${earnedOn(name)}` : cnt ? `${cnt[0]} of ${cnt[1]}` : 'Not earned yet';
  return sheet(ctx, name, `<div style="display: flex; flex-direction: column; align-items: center; gap: 12px; text-align: center">${badgeArt(ctx, b, ctx.ax ? 96 : 120)}<h2 style="margin: 0; ${ty(ctx, 'title2')} overflow-wrap: anywhere">${esc(name)}</h2>${st === 'on' || st === 'new' ? tag(ctx, state, 'positive').replace('align-self: flex-start', 'align-self: center') : `<p style="margin: 0; ${ty(ctx, 'callout', { w: 700, tnum: true })}">${esc(state)}</p>`}${cnt ? `<div style="align-self: stretch">${progressBar(ctx, cnt)}</div>` : ''}<p style="margin: 0; ${ty(ctx, 'body')} color: ${ctx.c('text.secondary')}; overflow-wrap: anywhere">${esc(st === 'on' || st === 'new' ? `You earned it: ${goal.charAt(0).toLowerCase()}${goal.slice(1)}` : goal)}</p></div>${button(ctx, 'Close', { variant: 'secondary' })}`);
}
const sheetRow = (id, title, b, variants, desc, read) => ({ id, title, variants, screen: (ctx) => scr(ctx, grid(ctx), { an: 0, layer: badgeSheet(ctx, b), oneScreen: ctx.ax }), desc,
  notes: { 'Reading order': read, ...N, 'Taps': '1 to close (Close, the handle, a swipe down or Back).', 'Copy forms': '“Earned on {date}”: Intl date, no year in the current year. “{n} of {goal}”: Intl number.' } });

const B = { n: 10, file: 'ds07-10-badges.dc.html', title: 'Badges', short: 'Badges', reqs: 'BDG-01, STK-06, ADR 0117 (q2: a draw is not a win), §8.3 (profile)/badges, OFF-03, A11Y-01, A11Y-03, A11Y-05, A11Y-07',
  intro: 'All 15 badges of the MVP’s core set (BDG-01), in four sections: streak milestones (STK-06), perfect scores, topic mastery, challenges won. Every badge is drawn, earned or not, so the grid doubles as the list of goals. Four tile states (12.5): unlocked, New, locked, and locked with progress in words beside a thin bar. A tile opens its sheet. The names and goals are sample content: the catalogue is BE’s.',
  notDrawn: 'Earning a badge: the results’ CelebrationLayer (DS-04 board 17, DS-03 14.4). Loading and couldn’t load: the badge list and its progress are on the phone with the profile (board 9’s loading covers a first visit). Premium and event badges: V1.',
};
const R = [
  { id: '10.1', title: 'The grid: unlocked, New, locked and in progress', variants: 'L D HC AX', screen: (ctx) => scr(ctx, grid(ctx, { an: true }), { countAn: 2 }),
    desc: 'Earned badges lead each section in the order earned; then the ones in progress; then the locked. Globetrotter is New until its sheet is opened. At the largest text the grid is one column and every tile shows how to earn it in words (12.5).',
    notes: { 'Reading order': ['“Badges”, heading', '“7 of 15 earned”', '“Streaks”, heading', '“3-day streak. Unlocked.”, button; then row by row, leading to trailing: “30-day streak. Locked, 12 of 30. Play 30 days in a row.”', 'Perfect scores, Topics (“Globetrotter. New.”), Challenges (“Five wins. Locked, 2 of 5. Win 5 challenges. A draw doesn’t count.”)'], ...N,
      'Taps': '1 to a badge’s sheet.', 'Copy forms': '“{n} of 15 earned”; “{n} of {goal}”: Intl plural and number (L10N-09).' } },
  sheetRow('10.2', 'The sheet: unlocked, with its date', BADGES[10], 'L D HC', 'Globetrotter, opened from its New tile. The positive tag carries the date with a tick, so earned is not told by colour alone (A11Y-05).',
    ['“Globetrotter”, dialog, heading', '“Earned on December 13”', '“You earned it: answer 50 Geography questions right.”', '“Close”, button']),
  sheetRow('10.3', 'The sheet: in progress', BADGES[11], 'L D AX', 'Time traveller, 31 of 50. The count leads in words; the bar repeats it. At the largest text the art shrinks to 96 so the count, the goal and Close fit one screen; the frame is cut at one screen (10.3d).',
    ['“Time traveller”, dialog, heading', '“31 of 50”', '“Answer 50 History questions right.”', '“Close”, button']),
  sheetRow('10.4', 'The sheet: locked', BADGES[8], 'L D', 'Perfect day: not started. The sheet says how to earn it and nothing else: no nagging, no deadline.',
    ['“Perfect day”, dialog, heading', '“Not earned yet”', '“Get every answer right in the Global Daily.”', '“Close”, button']),
  { id: '10.5', title: 'No badges yet', variants: 'L D', screen: (ctx) => scr(ctx, grid(ctx, { map: (b) => { const goal = NEXT[b[0]] ?? (b[1] === 'topic' && 50); return [b[0], b[1], b[2], goal ? 'progress' : 'locked', b[4], goal && [0, goal]]; } }), { n: 0 }),
    desc: 'A new player sees the whole set locked, each with its goal. The nearest goal of each track shows its count from 0: the 3-day streak, each topic, and Five wins (First win and the perfect scores are single events, so they have no count). No empty-state art: the goals are the content.',
    notes: { 'Reading order': ['“Badges”, heading', '“0 of 15 earned”', 'As 10.1, every tile “Locked”; “3-day streak. Locked, 0 of 3. Play 3 days in a row.”'], ...N, 'Taps': 'As 10.1.', 'Copy forms': 'As 10.1.' } },
  { id: '10.6', title: 'Offline', variants: 'L D', screen: (ctx) => scr(ctx, grid(ctx), { banner: offlineBanner(ctx, 'You’re offline. Showing badges from your last visit.') }),
    desc: 'OfflineBanner 13.5 over the grid from the last visit (OFF-03). Every sheet still opens. A badge earned in a quiz played offline shows at its results and here once the result syncs.',
    notes: { 'Reading order': ['“Badges”, heading', '“You’re offline. Showing badges from your last visit.” (status)', '“7 of 15 earned”; then as 10.1'], ...N, 'Taps': 'As 10.1.', 'Copy forms': 'As 10.1.' } },
];
parts(B, [R.slice(0, 2), R.slice(2, 4), R.slice(4)]);
