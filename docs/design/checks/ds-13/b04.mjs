import { bd, row, top, todayHead, tabBar, iconBtn } from './g-chrome.mjs';
import { today, recent, kb, searchField, play } from './content.mjs';

const B = { n: 4, file: 'ds13-04-tab-bar-hidden.dc.html', title: 'Tab bar: hidden, kept and the system bars', short: 'Tab bar', reqs: '§8.2, §9.2, §12.1 (amended by ADR 0133), EXP-02, A11Y-01, A11Y-07',
  intro: 'Where the tab bar is not shown, and how the app’s colours meet the system’s bars. The rule: the tab bar shows on every tab root and on every screen pushed inside a tab’s stack; it hides while the keyboard is up, and it is absent from everything presented over the tabs: the session (a full-screen modal, §8.2), Settings, and every sheet, menu and alert.',
  notDrawn: 'Sheets, menus and alerts over a tab: presented over the whole tab layout, so they cover the bar (DS-03 16.3, 16.4, 16.8; DS-07’s Enter a code sheet). The results and review screens: pushed over the tabs from the session, no tab bar (DS-04 boards 11 to 13). Landscape: the same bar; the home indicator moves to the bottom edge with it.',
};
const KB = {
  'Rule': 'The tab bar hides while the keyboard is up on any screen under the tabs, and comes back when it goes. It never rides above the keyboard, so the field and its results keep the room, and the screen reader cannot reach tabs the keyboard hides.',
  'Motion': 'None of its own: the bar goes when the keyboard starts to show and returns when it has gone; the keyboard’s own motion covers the change.',
  'Reduce Motion': 'Nothing moves; unchanged.',
  'Reading order': ['Back (closes the search view)', 'Search, text field, “volc”', 'Recent searches, heading', 'Each search, then its Remove button (DS-06 board 7)'],
  'Targets': 'Back 48 × 48; the field 48 tall, the rest of the row, 8 from Back.',
};
const R = [
  row('4.1', 'Keyboard up: Explore’s search view', 'The search field in Explore’s header opens the search view (DS-06 board 7) with the keyboard up. The header becomes Back and the field; the tab bar is hidden.', KB,
    (ctx, p) => ({ top: top(ctx, p, `<div style="display: flex; align-items: center; gap: 8px; min-height: 56px; box-sizing: border-box; padding: 4px 16px 4px 4px">${iconBtn(ctx, 'back', 'Back', { an: 1 })}${searchField(ctx, { focus: true, inline: true, an: 2 })}</div>`), body: recent(ctx, 3), kb: kb(ctx) }), 'L D HC'),
  row('4.2', 'The session: no tab bar, no app header', 'The session is a full-screen modal (§8.2): its own top bar (exit, progress, timer, points; DS-04 board 8), the question’s ground running under the status bar and the home indicator. Leaving it returns to the tab and screen it started from, with the bar as it was.',
    { 'Rule': 'No tab bar and no app header in the session, the results or the review; the exit button is the only way out, with its confirmation (§8.2).', 'Status bar': 'Dark or light content by the ground’s lightness, as the theme’s text on that ground.', 'Motion': 'The modal’s own presentation on each platform.', 'Reduce Motion': 'The platform’s own.' },
    (ctx, p) => play(ctx), 'L D HC'),
  row('4.3', 'Android three-button navigation', 'With three-button navigation the system bar is 48 dp. The tab bar’s `surface` runs under it and the app asks for dark buttons on light themes and light buttons on dark ones, so the two read as one shelf. iPhone’s home indicator and Android’s gesture handle are on boards 1 to 3.',
    { 'Edge to edge': 'Both platforms draw the app under the system bars (Android 15 and later require it). The header pads by the top inset and the tab bar by the bottom inset, read from the safe-area insets, never a fixed number.', 'Targets': 'The tab bar’s 64 stays above the system bar; nothing of the app is placed in the inset.' },
    (ctx, p) => ({ top: top(ctx, p, todayHead(ctx)), body: today(ctx), tabs: tabBar(ctx, { badge: { Compete: 2 } }), nav: 'buttons' }), 'L D HC', ['android']),
];
bd({ ...B, rows: R });
