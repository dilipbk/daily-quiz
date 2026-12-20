import { bd, row, top, header, todayHead, tabBar, iconBtn, labelBtn, streakLabel } from './g-chrome.mjs';
import { today, compete, competePin, profile } from './content.mjs';

import { HEAD, TABN } from './notes.mjs';
import { PLAT, ctxOf, frame } from './g-chrome.mjs';
const n = (o) => ({ ...HEAD, ...TABN, ...o });

const B = { n: 1, file: 'ds13-01-header-tab-roots.dc.html', title: 'Header: the tab roots', short: 'Header', reqs: '§8.1, §9.1, §9.5, §9.6, §12.1 (amended by ADR 0133), A11Y-01, A11Y-03, A11Y-05, A11Y-07',
  intro: 'Frames: iPhone 402 × 874 pt (iPhone 17, status bar 62, home indicator 34) and Android 412 × 915 dp (status bar 24, gesture handle 24; the three-button bar is on board 4). The legend below speaks of Android only because it is shared with DS-04. The app’s own header, the same on iPhone and Android. It is part of the page, not a bar laid over it: the page’s `bg`, no shadow, no tint. The title is set in Figtree, the brand’s display face, left aligned, with up to two buttons at the end. There is no large title: every tab root starts with this one 56 bar, so the first card sits about 40 pt higher than under iOS’s large title. At the largest text on iPhone (874 pt, status bar 62) the status bar, header, tab bar and home indicator take 252 pt and Today’s card still runs under the tab bar (1.1e): its fit is DS-04’s layout, drawn for Android, where it fits (1.1j). Once the content scrolls under it, a hairline divider fades in; nothing else changes.',
  notDrawn: 'Loading, empty, error, offline and slow belong to each screen’s own board (DS-04, DS-06, DS-07); the header does not change in them, except that an offline banner sits under it (DS-03 13.5). Explore is on board 3 (behind its flag). Landscape and tablets: the same bar, content width capped at 640 (§12.4); drawn by the tablet ticket.',
};
const R = [
  row('1.1', 'Today at rest', 'Title, the date under it, the streak and the avatar as its two buttons (§9.1). Reading order: title, date, streak, avatar, the modules, then the tab bar.',
    n({ 'Reading order': ['Today, heading', 'Sunday, December 20', 'Streak: 12 days. Not played yet today. (opens the streak, STK-01)', 'Profile (selects the Profile tab)', 'Today’s modules (DS-04 board 1)', 'Today, Compete, Profile tabs'], 'Focus': 'On opening the app, or on selecting the tab, focus goes to the title.' }),
    (ctx, p) => ({ top: top(ctx, p, todayHead(ctx, { an: true })), body: today(ctx, 5), tabs: tabBar(ctx, { an: 6 }) })),
  row('1.2', 'Today scrolled', 'The modules have scrolled under the header: the divider shows. The header keeps its height; the title does not move or shrink.',
    n({ 'Divider': 'Shown while the scroll offset is above 0. High contrast shows it at rest too, so the header’s edge never depends on motion.' }),
    (ctx, p) => ({ top: top(ctx, p, todayHead(ctx), { scrolled: true }), body: today(ctx), shift: 132, tabs: tabBar(ctx) }), 'L D HC'),
  row('1.3', 'Compete: a labelled action', 'Enter a code is a labelled icon button (DS-07 decision 34): an outline capsule so it reads as a button without a fill that would compete with the pinned primary. At the largest text it moves under the title (1.3d, 1.3h).',
    n({ 'Reading order': ['Compete, heading', 'Enter a code', 'Inbox and History (segmented control)', 'The list, with Open challenge read after its card', 'The tabs'] }),
    (ctx, p) => ({ top: top(ctx, p, header(ctx, { title: 'Compete', an: 1, actions: [labelBtn(ctx, 'keyboard', 'Enter a code', { an: 2 })] })), body: compete(ctx, 3), pinned: competePin(ctx, 4), tabs: tabBar(ctx, { active: 'Compete', an: 5 }) }), 'L D HC AX'),
  row('1.4', 'Profile scrolled: an icon action', 'Settings is the gear, an icon button with its label for the screen reader. The content has scrolled: the divider shows.',
    n({ 'Reading order': ['Profile, heading', 'Settings', 'Quinn, level 6, the XP bar and the stats (DS-07 board 9)', 'The tabs'] }),
    (ctx, p) => ({ top: top(ctx, p, header(ctx, { title: 'Profile', an: 1, actions: [iconBtn(ctx, 'gear', 'Settings', { an: 2 })] }), { scrolled: true }), body: profile(ctx, 3), shift: 40, tabs: tabBar(ctx, { active: 'Profile', an: 4 }) }), 'L D HC AX'),
  { id: '1.5', title: 'Today: the streak button’s states', desc: 'The streak button is the one header button that carries data (DS-04, DS-03 12.1). Outline flame until today’s session counts, then the solid flame; the count in Inter tabular figures. A first day shows 0, never blank. Offline it shows the last count known on the phone (DS-04 board 5); before any count is known (the first launch) it shows 0. It opens the streak detail (DS-04 board 3; not yet drawn, proposed as a ticket).',
    notes: { ...HEAD, 'Labels': [streakLabel(12, false), streakLabel(13, true), streakLabel(1, true), streakLabel(0, false)], 'Copy forms': '“1 day” / “12 days” (and 0 days); figures as `Intl.NumberFormat`.' },
    frames: [['a', 'ios', 'L', 12, false], ['b', 'ios', 'D', 13, true], ['c', 'ios', 'HC', 1, true], ['d', 'android', 'L', 0, false], ['e', 'android', 'D', 1, true], ['f', 'android', 'AX', 13, true]].map(([k, p, v, n, lit]) => ({ id: `1.5${k}`, name: PLAT[p].name, label: { L: 'Light', D: 'Dark', HC: 'High contrast light', AX: 'Largest text' }[v] + ` · ${n} ${n === 1 ? 'day' : 'days'}${lit ? ', played' : ''}`, v, w: PLAT[p].w,
      screen: () => { const ctx = ctxOf(v); return frame(ctx, p, { top: top(ctx, p, todayHead(ctx, { streak: n, lit })), body: today(ctx), tabs: tabBar(ctx) }); } })) },
];
bd({ ...B, rows: R });
