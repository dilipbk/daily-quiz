import { bd, set, row, group, SN, SET_NOT, ME, avatar, button, ann, p } from './g-settings.mjs';

const N = { ...SN, 'Role, label, state': 'Header title is a heading. Username and Avatar are buttons read label then value. Email and Google are text rows (no action), their value at the trailing edge as About’s Version is, so they do not look like the tappable rows; read label then value. Sign out is a button.', 'Haptics and sound': 'selection on Username, Avatar and Sign out; tap on Save your progress, the guest’s primary (DS-03 decision 15). No switches or sliders here. No sound. Group titles are headings; footers follow their group.' };
const profile = (ctx, an) => group(ctx, 'Profile', [row(ctx, { label: 'Username', sub: ME.user, an: an ? 2 : 0 }), row(ctx, { label: 'Avatar', sub: 'Change your look', an: an ? 3 : 0 })]);

const B = { n: 12, file: 'ds07-12-account.dc.html', title: 'Settings: Account', short: 'Account', reqs: '§7.11 Account, ONB-04, ONB-08, PRF-02, DS-05 boards 7, 11, 12, 13, A11Y-01, A11Y-07',
  intro: 'Who the player is and how they sign in (§7.11 Account). Username and Avatar open DS-05’s boards 11 and 12; Sign out opens DS-05 board 13. Sign-in methods are Google and the email link (ONB-04); the email is the one the account signs in with and is not shown to anyone else. Delete account is in Privacy (board 17), as §7.11 places it.',
  notDrawn: `The username and avatar editors, sign-in and sign out: DS-05 boards 7, 11, 12 and 13, cited, not redrawn. Sign in with Apple: arrives with iOS (ADR 0104). Passkeys: V1. ${SET_NOT} Signing out needs the network: DS-05 13 says so.`,
};
const R = [
  { id: '12.1', machine: { set: ['Account', 'Account: Username', 'Account: Avatar', 'Account: Email', 'Account: Linked sign-in providers', 'Account: Sign out'] }, title: 'Signed in', variants: 'L D HC AX',
    screen: (ctx) => set(ctx, 'Account', [profile(ctx, true), group(ctx, 'Signing in', [row(ctx, { label: 'Email', trail: ME.email, role: 'text', aria: `Email, ${ME.email}`, an: 4 }), row(ctx, { label: 'Google', trail: 'Connected', role: 'text', aria: 'Google, Connected', an: 5 })], 'You sign in with Google. Your email is never shown to other players.', { anFoot: 6 }),
      `<div style="margin-top: 16px">${ann(ctx, 7, button(ctx, 'Sign out', { variant: 'secondary' }))}</div>`], { an: 1 }),
    desc: 'Signed in with Google. Sign out is a secondary button at the end, away from the rows, so it is not hit by accident; DS-05 13’s sheet confirms it. Linked sign-ins are shown as facts: the MVP links one method per account.',
    notes: { 'Reading order': ['“Account”, heading', '“Username, Quinn”, button', '“Avatar, Change your look”, button', '“Signing in”, heading; “Email, quinn.f@example.com”', '“Google, Connected”', 'Footer: “You sign in with Google. Your email is never shown to other players.”', '“Sign out”, button'], ...N,
      'Taps': '1 to edit the username or avatar; 1 to Sign out, then DS-05 13’s sheet.', 'Copy forms': '“You sign in with {provider}.”: Google or the email link.' } },
  { id: '12.2', machine: { set: ['Account', 'Account: Username', 'Account: Avatar'] }, title: 'Guest', variants: 'L D',
    screen: (ctx) => set(ctx, 'Account', [profile(ctx, true), group(ctx, 'Save your progress', [p(ctx, 'You’re playing as a guest. Your streak, XP and badges are only on this phone. Sign in to keep them if you change or lose it.', { an: 4 })])], { an: 1, pinned: ann(ctx, 5, button(ctx, 'Save your progress')) }),
    desc: 'A guest (ONB-08) has a generated username and an avatar, and no sign-in yet. The one primary on the screen, pinned at the foot in the thumb zone, opens DS-05 board 7 (7.2, from Settings). No Sign out: a guest has nothing to sign out of, and leaving would lose the progress.',
    notes: { 'Reading order': ['“Account”, heading', '“Username, Quinn”, button', '“Avatar, Change your look”, button', '“Save your progress”, heading; the line', '“Save your progress”, button'], ...N, 'Reach and targets': 'Save your progress 56 dp, full width, pinned at the foot (811 to 867 of 915 dp), in the thumb zone; rows 56 to 72 dp.', 'Taps': '1 to sign in.', 'Copy forms': 'No variable.' } },
];
bd({ ...B, rows: R });
