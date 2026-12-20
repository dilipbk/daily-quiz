import { parts, row, top, header, todayHead, tabBar, iconBtn, labelBtn } from './g-chrome.mjs';
import { HEAD, TABN } from './notes.mjs';
import { settings, badges, profile, blocked, today, compete, competePin, explore, searchField } from './content.mjs';

const PUSH = {
  'Back': 'A 48 × 48 button at the start, the brand’s arrow on both platforms (no iOS chevron, no Material-only glyph), label “Back”. It pops the stack. The system routes stay: iOS swipe from the left edge, Android’s back gesture and button, predictive back on Android 14 and later (the native stack keeps them; only the header view is the app’s).',
  'Title': 'title3 (20/25, Figtree 800), left aligned beside Back, capped at 1.6×, wraps.',
  'Focus': 'After a push, focus goes to the new title; after Back, to the control that opened the screen (the gear, the See all badges button).',
  'Motion': 'Push and pop are the native stack’s own transition on each platform; the header moves with its screen. The divider as on board 1.',
  'Reduce Motion': 'The platform’s own: iOS cross-fades the push; Android’s “Remove animations” cuts it. The divider fade is unchanged.',
};
const PRESS = { 'Pressed': 'As every button in DS-03 (13.1): a 12% veil of the control’s own ink (text.primary) over it and 0.98 scale; in high contrast also a 2 inner outline of text.primary. In at press (`instant`), out at lift (`fast`). Reduce Motion: the veil only, which shows in every theme. Settings takes the disc drawn on Back (2.4).' };
const n = (o) => ({ ...HEAD, ...PUSH, ...o });

const B = { n: 2, file: 'ds13-02-header-pushed.dc.html', title: 'Header: pushed screens, pressed and focus', short: 'Header', reqs: '§8.2, §8.3, §12.1 (amended by ADR 0133), A11Y-01, A11Y-03, A11Y-07, A11Y-11',
  intro: 'A pushed screen’s header: Back, then the title, then up to two buttons. The same bar on both platforms, the same height as a tab root’s. A screen pushed over the tabs (Settings, §8.3) has no tab bar; a screen pushed inside a tab’s own stack (Badges in Profile) keeps it, with its tab still selected, so the player always sees where they are.',
  notDrawn: 'A third header button: never drawn, because a header holds at most two; a third action goes into a More options menu (the native menu, DS-03 16.4) as the second button. A pushed screen with a search field: none at MVP (Explore’s search is on board 4). Disabled header buttons: none at MVP; a button that cannot act is not shown.',
};
const R = [
  row('2.1', 'Settings, pushed over the tabs', 'From Profile’s gear. No tab bar: Settings sits on the root stack, over the tabs (§8.3).',
    n({ 'Reading order': ['Back', 'Settings, heading', 'The settings rows (DS-07 board 11)'] }),
    (ctx, p) => ({ top: top(ctx, p, header(ctx, { title: 'Settings', back: true, backAn: 1, an: 2 })), body: settings(ctx, 3) })),
  row('2.2', 'Badges, pushed inside Profile, scrolled', 'From See all badges. The tab bar stays and Profile stays selected; selecting Profile again pops back to its root.',
    n({ 'Reading order': ['Back', 'Badges, heading', '7 of 15 earned, then the grid (DS-07 board 10)', 'The tabs, Profile selected'], ...TABN }),
    (ctx, p) => ({ top: top(ctx, p, header(ctx, { title: 'Badges', back: true, backAn: 1, an: 2 }), { scrolled: true }), body: badges(ctx, 3), shift: 60, tabs: tabBar(ctx, { active: 'Profile', an: 4 }) }), 'L D HC AX'),
  row('2.3', 'A long title', 'The German title, more than twice the English (rule 4.6). At the default size it fits one line beside Back; at the largest text (1.6×) it wraps to three lines and the bar grows. It is never cut.',
    n({ 'Reading order': ['Back', 'Blocked players, heading', 'No blocked players, heading, and its line (DS-07 board 18)'] }),
    (ctx, p) => ({ top: top(ctx, p, header(ctx, { title: 'Blockierte Spielerinnen und Spieler', back: true, backAn: 1, an: 2 })), body: blocked(ctx, 3) }), 'L HC AX'),
  row('2.4', 'Pressed', 'Back pressed: a 40 disc of the 12% veil of text.primary behind the arrow, the button at 0.98 scale. The screen pops when the finger lifts inside the target.',
    n({ 'Pressed': 'Disc in at press (`instant`); out at lift or when the finger leaves (`fast`). In high contrast the disc also gets a 2 inner outline of text.primary. Reduce Motion: the disc only, no scale.' }),
    (ctx, p) => ({ top: top(ctx, p, header(ctx, { title: 'Badges', back: true, backState: 'pressed' })), body: badges(ctx), tabs: tabBar(ctx, { active: 'Profile' }) }), 'L D HC AX'),
  row('2.5', 'Keyboard focus', 'With a hardware keyboard (tablets and the web, A11Y-11): a 2 focus.ring outline round the 48 target. Tab moves in reading order: header, content, tab bar.',
    n({ 'Keyboard': 'Tab and Shift-Tab move; Enter or Space presses. On iOS and Android with a keyboard the system focus system draws its own ring on the same element; the app draws this one where the platform draws none (the web).' }),
    (ctx, p) => ({ top: top(ctx, p, header(ctx, { title: 'Profile', actions: [iconBtn(ctx, 'gear', 'Settings', { state: 'focus' })] })), body: profile(ctx), tabs: tabBar(ctx, { active: 'Profile' }) }), 'L D HC AX'),
  row('2.6', 'Pressed: the streak button', 'The veil fills the chip and it scales to 0.98; in high contrast it also gets a 2 inner outline of text.primary.', n(PRESS),
    (ctx, p) => ({ top: top(ctx, p, todayHead(ctx, { streakState: 'pressed' })), body: today(ctx), tabs: tabBar(ctx) }), 'L D HC AX'),
  row('2.7', 'Pressed: Enter a code', 'The veil fills the capsule and it scales to 0.98; in high contrast also the 2 inner outline.', n(PRESS),
    (ctx, p) => ({ top: top(ctx, p, header(ctx, { title: 'Compete', actions: [labelBtn(ctx, 'keyboard', 'Enter a code', { state: 'pressed' })] })), body: compete(ctx), pinned: competePin(ctx), tabs: tabBar(ctx, { active: 'Compete' }) }), 'L D HC AX'),
  row('2.8', 'Pressed: Explore’s search button', 'The veil darkens its surface.sunken fill and it scales to 0.98; in high contrast also the 2 inner outline. Its icon, placeholder and outline turn text.primary while pressed, as a pressed tab’s icon does, so they keep 4.5:1 on the veiled fill (contrast.txt).', n(PRESS),
    (ctx, p) => ({ top: top(ctx, p, header(ctx, { title: 'Explore', below: searchField(ctx, { state: 'pressed' }) })), body: explore(ctx), tabs: tabBar(ctx, { active: 'Explore', explore: true }) }), 'L D HC AX'),
  row('2.9', 'Pressed: the avatar', 'The veil covers the avatar’s own 36 disc and the button scales to 0.98; in high contrast also the 2 outline round the 40 target circle.', n(PRESS),
    (ctx, p) => ({ top: top(ctx, p, todayHead(ctx, { avatarState: 'pressed' })), body: today(ctx), tabs: tabBar(ctx) }), 'L D HC AX'),
];
parts(B, [R.slice(0, 3), R.slice(3, 5), R.slice(5)]);
