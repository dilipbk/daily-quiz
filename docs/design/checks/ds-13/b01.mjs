import { bd, row, top, header, todayHead, tabBar, iconBtn, labelBtn } from './g-chrome.mjs';
import { today, compete, competePin, profile } from './content.mjs';

import { HEAD, TABN } from './notes.mjs';
const n = (o) => ({ ...HEAD, ...TABN, ...o });

const B = { n: 1, file: 'ds13-01-header-tab-roots.dc.html', title: 'Header: the tab roots', short: 'Header', reqs: '§8.1, §9.1, §9.5, §9.6, §12.1 (amended by ADR 0133), A11Y-01, A11Y-03, A11Y-05, A11Y-07',
  intro: 'Frames: iPhone 402 × 874 pt (iPhone 17, status bar 62, home indicator 34) and Android 412 × 915 dp (status bar 24, gesture handle 24; the three-button bar is on board 4). The legend below speaks of Android only because it is shared with DS-04. The app’s own header, the same on iPhone and Android. It is part of the page, not a bar laid over it: the page’s `bg`, no shadow, no tint. The title is set in Figtree, the brand’s display face, left aligned, with up to two buttons at the end. There is no large title: every tab root starts with this one 56 bar, so the first card sits 40 pt higher than under iOS’s large title and Today’s primary keeps its place on the first screen at the largest text (ADR 0115). Once the content scrolls under it, a hairline divider fades in; nothing else changes.',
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
];
bd({ ...B, rows: R });
