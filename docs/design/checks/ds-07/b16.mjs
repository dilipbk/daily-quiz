import { bd, set, row, group, SN, SET_NOT } from './g-settings.mjs';

const N = { ...SN, 'Role, label, state': 'Header title is a heading. Rows on the group screen are buttons read label then value. On the lists, each option is a radio button or a checkbox read with its state and position (“English, radio button, not checked, 2 of 2”); the only content language is checked and dimmed (“English, checkbox, checked, unavailable”).',
  'Focus and announcements': 'Focus starts on the header title. Choosing an app language applies at once, goes back and returns focus to its row.',
  'Haptics and sound': 'selection on App language and Content languages, the rows that open a screen (DS-03 decision 15); the platform’s own on radio buttons and checkboxes. No sound.',
  'Motion': 'The platform’s own screen transition.',
  'Reach and targets': 'Rows 56 dp (72 with a second line); the whole row is the target. Settings is visited rarely, so its rows may sit high. iPhone 390 × 844: inset grouped rows, 44 pt.',
  'Longer strings': 'Checked at 40% longer: language names and footers wrap and rows grow; the radio button and checkbox stay at the row’s leading edge at every size (16.2d, 16.3d).',
  'Tokens and components': 'Native header 16.2 with Back; Material list items with radio buttons and checkboxes 16.5 (surface, bg, border, text.primary, text.secondary).' };
const FOOT = 'Quizzes are in English.';

const B = { n: 16, file: 'ds07-16-language.dc.html', title: 'Settings: Language', short: 'Language', reqs: '§7.11 Language, L10N-03, L10N-11, q8, A11Y-01, A11Y-07',
  intro: 'The structure of §7.11 Language with the launch’s one language (L10N-11, q8): the app language follows the device (L10N-03), with English as the only override; content languages allow many, and English is the only one. The screens make no promise of more: they grow when languages arrive (V1).',
  notDrawn: `Other languages: V1 options. Right-to-left layouts: with the first such language. ${SET_NOT}`,
};
const R = [
  { id: '16.1', machine: { set: ['Language', 'Language: App language', 'Language: Content languages'] }, title: 'The group', variants: 'L D AX', screen: (ctx) => set(ctx, 'Language', [group(ctx, '', [row(ctx, { label: 'App language', sub: 'Use device language (English)', an: 2 }), row(ctx, { label: 'Content languages', sub: 'English', an: 3 })], FOOT, { anFoot: 4 })], { an: 1 }),
    desc: 'Two rows. The app language shows what “device language” resolves to, so the player knows what they get.',
    notes: { 'Reading order': ['“Language”, heading', '“App language, Use device language (English)”, button', '“Content languages, English”, button', 'Footer: “Quizzes are in English.”'], ...N, 'Taps': '1 to a list.', 'Copy forms': 'Language names in their own language (“English”, later “Español”), from Intl.DisplayNames.' } },
  { id: '16.2', machine: { set: ['Language: App language'] }, title: 'The app-language list', variants: 'L D AX', screen: (ctx) => set(ctx, 'App language', [group(ctx, '', [row(ctx, { label: 'Use device language', sub: 'English (United States)', trail: 'radio', on: true, an: 2 }), row(ctx, { label: 'English', trail: 'radio', on: false, an: 3 })])], { an: 1 }),
    desc: 'A radio list on its own screen (the list grows with languages; a dialog would not). Choosing applies at once and the screen goes back.',
    notes: { 'Reading order': ['“App language”, heading', '“Use device language, English (United States), radio button, checked, 1 of 2”', '“English, radio button, not checked, 2 of 2”'], ...N, 'Taps': '1.', 'Copy forms': 'As 16.1.' } },
  { id: '16.3', machine: { set: ['Language: Content languages'] }, title: 'The content-language list', variants: 'L D AX', screen: (ctx) => set(ctx, 'Content languages', [group(ctx, '', [row(ctx, { label: 'English', trail: 'check', on: true, disabled: true, an: 2 })], 'At least one language stays on. Quizzes are in English.', { anFoot: 3 })], { an: 1 }),
    desc: 'Checkboxes, since many are allowed (§7.11). The last checked language cannot be unchecked: it is dimmed and the footer says why.',
    notes: { 'Reading order': ['“Content languages”, heading', '“English, checkbox, checked, unavailable”', 'Footer'], ...N, 'Taps': '0 today.', 'Copy forms': 'As 16.1.' } },
];
bd({ ...B, rows: R });
