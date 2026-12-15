import { bd, set, group, SN, avatar, button, ann, empty, offlineBanner, toastTop, ty, esc, nat } from './g-settings.mjs';

const PEOPLE = [['Amira K.', 'AK', 'Blocked on December 14'], ['Rafa M.', 'RM', 'Blocked on November 30']];
const N = { ...SN, 'Role, label, state': 'Header title is a heading. Each player is one list item: name and date as text (the avatar is hidden), then “Unblock Amira K.”, button. The footer follows the list.',
  'Focus and announcements': 'After Unblock, focus moves to the next row (or the header when the list empties) and the toast is announced: “Amira K. unblocked. Undo, button.”', 'Haptics and sound': 'selection on Unblock and on the toast’s Undo (DS-03 decision 15: neither is a screen’s primary). No sound.',
  'Motion': 'An unblocked row fades out (opacity, fast); then the rows below it move up into its place with a transform (base, gentle), and when they arrive the layout drops the row in one frame, unseen, since the rows already sit where it puts them. Undo reverses both. Transform and opacity only (3.2).', 'Reduce Motion': 'The row disappears and the rows below take its place at once; Undo puts it back the same way.',
  'Longer strings': 'Checked at 40% longer: names and dates wrap; at the largest text Unblock has its own line (18.1d), so it never squeezes the date; the toast’s text wraps beside Undo.',
  'Reach and targets': 'Unblock 48 dp tall, at the row’s trailing edge, under the thumb on the right hand; at the largest text on its own line under the date, still trailing; rows 72 dp. The toast’s Undo 48 dp.', 'Tokens and components': 'Native header 16.2 with Back; Material list items; Avatar Md 13.3; Button tertiary 13.1; Toast 13.4; EmptyState 13.8; OfflineBanner 13.5.' };
const FOOT = 'Blocked players can’t challenge you, and you won’t see each other’s challenges. They aren’t told when you block or unblock them.';
const person = (ctx, [name, ini, sub], an) => `<div role="listitem" style="display: flex; align-items: center; gap: ${ctx.ax ? '0 16px' : '16px'}; min-height: 72px; ${ctx.ax ? 'flex-wrap: wrap; padding: 8px 0;' : ''}">${ctx.ax ? '' : avatar(ctx, ini, 40)}${ann(ctx, an?.[0], `<div style="display: flex; flex-direction: column; min-width: 0"><span style="${nat(ctx, 16, 24)} color: ${ctx.c('text.primary')}; overflow-wrap: anywhere">${esc(name)}</span><span style="${nat(ctx, 14, 20)} color: ${ctx.c('text.secondary')}">${esc(sub)}</span></div>`, ctx.ax ? 'flex: 1 0 100%; min-width: 0' : 'flex: 1; min-width: 0')}${ann(ctx, an?.[1], button(ctx, 'Unblock', { variant: 'tertiary', attrs: ` aria-label="Unblock ${esc(name)}"` }), ctx.ax ? 'flex: none; margin-left: auto' : 'flex: none')}</div>`;
const list = (ctx, people, an) => group(ctx, '', [`<div role="list" style="display: flex; flex-direction: column">${people.map((x, i) => person(ctx, x, an && i === 0 ? [2, 3] : [])).join('')}</div>`], FOOT, { anFoot: an ? 4 : 0 });
const scr = (ctx, body, o = {}) => set(ctx, 'Blocked players', body, { an: o.an ?? 1, banner: o.banner, layer: o.layer });

const B = { n: 18, file: 'ds07-18-blocked-users.dc.html', title: 'Settings: Blocked players', short: 'Blocked players', reqs: '§7.11 Blocked users, SOC-03, SAFE-02, ADR 0117 (q4), q13, OFF-03, A11Y-01, A11Y-07',
  intro: 'The screen is titled “Blocked players”, the glossary’s word, as its rows, footer and empty state are; §7.11’s group name “Blocked users” stays in the docs. Every player the player has blocked (SOC-03), newest first, each with Unblock. Blocking happens on the challenge landing and comparison (board 7, ADR 0117 q4); this is where it is undone. Unblocking takes one tap and has Undo, since it is easy to reverse; it does not bring back challenges that ended when the block began (q13).',
  notDrawn: 'Loading and couldn’t load: the list is kept on the phone with the blocks themselves (they apply offline, part A decision 9), so it always opens.',
};
const R = [
  { id: '18.1', machine: { set: ['Blocked users', 'Blocked users: List', 'Blocked users: Unblock'] }, title: 'The list', variants: 'L D HC AX', screen: (ctx) => scr(ctx, [list(ctx, PEOPLE, true)]),
    desc: 'Two blocked players. The date helps a player remember why. At the largest text the avatars drop and Unblock takes its own line under the date, at the trailing edge, so a longer “Unblock” never squeezes the date.',
    notes: { 'Reading order': ['“Blocked players”, heading', '“Amira K., Blocked on December 14”', '“Unblock Amira K.”, button', 'Rafa M. and its button; then the footer'], ...N, 'Taps': '1 to unblock.', 'Copy forms': '“Blocked on {date}”: Intl date, no year in the current year.' } },
  { id: '18.2', title: 'Empty', variants: 'L D', screen: (ctx) => scr(ctx, [empty(ctx, { title: 'No blocked players', body: 'If you block someone from a challenge, they’ll be listed here, and you can unblock them any time.', an: [2, 3] })]),
    desc: 'EmptyState 13.8, the mascot idle: nothing is wrong. The line says where blocking happens.',
    notes: { 'Reading order': ['“Blocked players”, heading', '“No blocked players”, heading', 'The line'], ...N, 'Taps': '0.', 'Copy forms': 'No variable.' } },
  { id: '18.3', machine: { set: ['Blocked users: Unblock'] }, title: 'Unblocked, with Undo', variants: 'L D', screen: (ctx) => scr(ctx, [list(ctx, PEOPLE.slice(1), true)], { layer: toastTop(ctx, 'Amira K. unblocked', { action: 'Undo' }).replace('top: 96px', 'top: auto; bottom: 48px') }),
    desc: 'Amira’s row has closed up and the toast offers Undo for 6 seconds (13.6; its lasting place is board 7, where she can be blocked again). Amira can challenge again from now; she is not told.',
    notes: { 'Reading order': ['“Amira K. unblocked. Undo, button.” (announced)', 'Rafa M.’s row; focus is here'], ...N, 'Taps': '1 to undo.', 'Copy forms': '“{name} unblocked”.' } },
  { id: '18.4', title: 'Offline', variants: 'L D', screen: (ctx) => scr(ctx, [list(ctx, PEOPLE, true)], { banner: offlineBanner(ctx, 'You’re offline. Changes here are sent when you’re back.') }),
    desc: 'OfflineBanner 13.5. Unblock still works: it applies on this phone at once and goes out with the outbox, as blocking does (7.4).',
    notes: { 'Reading order': ['“Blocked players”', '“You’re offline. Changes here are sent when you’re back.” (status)', 'As 18.1'], ...N, 'Taps': 'As 18.1.', 'Copy forms': 'As 18.1.' } },
];
bd({ ...B, rows: R });
