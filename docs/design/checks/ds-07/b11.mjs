import { bd, set, row, group, SN, SET_NOT, ME } from './g-settings.mjs';

const GROUPS = ['Account', 'Play', 'Notifications', 'Accessibility', 'Sound and haptics', 'Language', 'Privacy', 'Blocked users', 'Help', 'About'];
const list = (ctx, guest, an) => {
  // Material divider between the three blocks (11.1).
  const hr = `<hr aria-hidden="true" style="flex: none; margin: 8px 0; border: 0; border-top: 1px solid ${ctx.c('border')}">`;
  const r = (label, sub, lead, i) => row(ctx, { label, sub, lead, an: an ? i + 2 : 0 });
  return [group(ctx, '', [r('Account', guest ? 'Guest. Save your progress' : `${ME.user} · ${ME.email}`, 'user', 0), r('Play', 'Standard mode · Standard timer', 'play', 1), r('Notifications', 'Streak reminder at 7:30 PM', 'bell', 2),
    r('Accessibility', 'Contrast, answer size, font, motion', 'access', 3), r('Sound and haptics', 'Sound effects on · Haptics on', 'speaker', 4), r('Language', 'English', 'globe', 5)]), hr,
    group(ctx, '', [r('Privacy', guest ? 'Analytics, delete your data' : 'Analytics, delete account', 'shield', 6), r('Blocked players', guest ? 'None' : '2 players', 'block', 7)]), hr,
    group(ctx, '', [r('Help', 'FAQ, contact support, report a problem', 'help', 8), r('About', 'Version 1.0.0, terms, privacy policy', 'info', 9)])];
};
const N = { ...SN, 'Role, label, state': 'Header title is a heading; Back is a button. Each group is one button read name then summary (“Notifications, Streak reminder at 7:30 PM, button”); the leading icons are hidden.', 'Reach and targets': 'Rows 72 dp, the whole row is the target. The list scrolls by about one row. iPhone 390 × 844: the same list as inset grouped rows.' };

const B = { n: 11, file: 'ds07-11-settings.dc.html', title: 'Settings', short: 'Settings', reqs: '§7.11, §8.3 settings/index, ONB-08, q7, A11Y-01, A11Y-03, A11Y-07',
  intro: 'Settings opens from the gear on Profile (board 9), as a stack over the tabs. One row per MVP group of §7.11, in the spec’s order, each with a summary of what is set, so a player can check a setting without opening it. Three blocks by how often they are used: the play and comfort groups, then privacy and safety, then help and about. Each row opens its board (12 to 19).',
  notDrawn: `Subscription (manage, restore): V1, MON-05 (q7). ${SET_NOT}`,
};
const R = [
  { id: '11.1', machine: { set: GROUPS }, title: 'Signed in', variants: 'L D HC AX', screen: (ctx) => set(ctx, 'Settings', list(ctx, false, true), { an: 1, scrolls: true }),
    desc: 'Quinn, signed in with Google. The summaries are live values (the reminder time, the language, how many players are blocked). At the largest text the icons drop and each summary wraps under its name.',
    notes: { 'Reading order': ['“Settings”, heading', '“Account, Quinn, quinn.f@example.com”, button', 'Play', 'Notifications', 'Accessibility', 'Sound and haptics', 'Language', 'Privacy', 'Blocked players, 2 players', 'Help', 'About'], ...N,
      'Taps': '1 to any group.', 'Copy forms': '“{n} players” / “1 player” / “None”: Intl plural. The reminder time in the device’s clock format.' } },
  { id: '11.2', machine: { set: GROUPS }, title: 'Guest', variants: 'L D', screen: (ctx) => set(ctx, 'Settings', list(ctx, true, true), { an: 1, scrolls: true }),
    desc: 'A guest (ONB-08): the same groups. Account says what a guest can do next, “Save your progress”, which opens board 12’s guest state. Privacy says “delete your data”, since there is no account to delete (DS-05 14.2).',
    notes: { 'Reading order': ['“Settings”, heading', '“Account, Guest. Save your progress”, button', 'The other groups as 11.1; “Blocked players, None”'], ...N, 'Taps': 'As 11.1.', 'Copy forms': 'As 11.1.' } },
];
bd({ ...B, rows: R });
