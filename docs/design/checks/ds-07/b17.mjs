import { bd, set, row, group, SN, SET_NOT } from './g-settings.mjs';

const N = { ...SN, 'Role, label, state': 'Header title is a heading; group titles are headings. Analytics is one switch read label, line and state. Delete account is a button in the error colour with a line that says what it does, so the colour is never the only sign (A11Y-05). Privacy policy is a link that opens in the in-app browser.', 'Haptics and sound': 'selection on Privacy policy and on Delete account or Delete your data (DS-03 decision 15); the switch keeps the platform’s own. No sound.' };
const FOOT = 'Where the law asks for your consent first, this starts off until you agree.';
const priv = (ctx, on, an, guest) => set(ctx, 'Privacy', [group(ctx, 'Your data', [row(ctx, { label: 'Share usage analytics', sub: 'Which screens and features get used, without your name. Never sold, never used for ads.', trail: 'switch', on, an: an ? 2 : 0 })], FOOT, { anFoot: an ? 3 : 0 }),
  group(ctx, '', [row(ctx, { label: 'Privacy policy', trail: 'external', role: 'link', an: an ? 4 : 0 })]),
  group(ctx, guest ? 'Your progress' : 'Your account', [row(ctx, guest ? { label: 'Delete your data', sub: 'Delete your progress from this phone and our servers', danger: true, an: an ? 5 : 0 } : { label: 'Delete account', sub: 'Delete your account and all your progress', danger: true, an: an ? 5 : 0 })])], { an: an ? 1 : 0 });

const B = { n: 17, file: 'ds07-17-privacy.dc.html', title: 'Settings: Privacy', short: 'Privacy', reqs: '§7.11 Privacy, PRIV-04, PRIV-02, ONB-09, PRIV-09, q5, q9, A11Y-01, A11Y-05, A11Y-07',
  intro: 'Analytics consent and deleting the account (§7.11 Privacy). The analytics switch is shown everywhere so the setting has one home (q9); its default follows FE-20 and FE-21’s consent rule (off until agreed in the EU and UK, PRIV-04), and the footer says so. Delete account opens DS-05 board 14 (PRIV-02, ONB-09); a guest has no account, so the row is Delete your data and opens DS-05 14.2 (17.3).',
  notDrawn: `Profile visibility: V1, with other players’ profiles (PRF-04, q5); the spec’s §7.11 row is marked V1. Data export: V1 (PRIV-03, q7). Deleting: DS-05 boards 14 and 15, cited. ${SET_NOT}`,
};
const R = [
  { id: '17.1', machine: { set: ['Privacy', 'Privacy: Analytics consent', 'Privacy: Delete account'] }, title: 'Default', variants: 'L D HC AX', screen: (ctx) => priv(ctx, true, true),
    desc: 'Analytics on, as where no consent is required. The line says what is collected and what never happens to it, in plain words (PRIV-04, §19.6). Delete account is last, alone in its group, in the error colour.',
    notes: { 'Reading order': ['“Privacy”, heading', '“Your data”, heading; “Share usage analytics, …, switch, on”', 'Footer: the consent line', '“Privacy policy”, link', '“Your account”, heading; “Delete account, Delete your account and all your progress”, button'], ...N,
      'Taps': '1 to switch; 1 to start deleting (DS-05 14 confirms).', 'Copy forms': 'No variable.' } },
  { id: '17.2', machine: { set: ['Privacy: Analytics consent'] }, title: 'Consent off', variants: 'L D', screen: (ctx) => priv(ctx, false, true),
    desc: 'Off: where consent is required and not given, or after the player turns it off. Nothing else changes in the app; no events are sent and none are queued.',
    notes: { 'Reading order': ['As 17.1, “switch, off”'], ...N, 'Taps': 'As 17.1.', 'Copy forms': 'No variable.' } },
  { id: '17.3', machine: { set: ['Privacy: Delete account'] }, title: 'Guest', variants: 'L D', screen: (ctx) => priv(ctx, true, true, true),
    desc: 'A guest (ONB-08) has no account to delete, so the row reads as Settings’ summary does (11.2): Delete your data, under “Your progress”, in the error colour with a line that says what it removes. It opens DS-05 14.2, the guest’s consequences screen (ONB-09, PRIV-02).',
    notes: { 'Reading order': ['As 17.1 to “Privacy policy”', '“Your progress”, heading; “Delete your data, Delete your progress from this phone and our servers”, button'], ...N, 'Taps': '1 to start deleting (DS-05 14.2 confirms).', 'Copy forms': 'No variable.' } },
];
bd({ ...B, rows: R });
