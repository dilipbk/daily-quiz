import { parts, sheetKb, h, p, picker, optionList, textField, button, ann, icon, px } from './g-compete.mjs';
import { landing } from './b05.mjs';
import { comparison } from './g-result.mjs';

const N = {
  'Role, label, state': 'Modal form sheet “Report” (16.3, §8.2 <code>report</code>); focus moves to its heading. The reason is the native exposed dropdown: “Reason, Choose a reason, drop-down list, collapsed”. The note is the platform text field (ADR 0110), optional. Send report is disabled until a reason is chosen (DS-03 decision 37).',
  'Focus and announcements': 'When the reason changes, focus stays on the picker and its value is read. After sending, the sheet’s content changes in place and its new heading is announced; Close closes it and focus returns to where Report was opened.',
  'Haptics and sound': 'tap on Send report and Close (the primary); selection on Block Amira K. (8.10); the picker: the platform’s own. No sound.',
  'Motion': 'Platform sheet and dropdown. The sent content cross-fades in (opacity, base).',
  'Reduce Motion': 'The platform’s own; the cross-fade is 150 ms.',
  'Reach and targets': 'Picker 56 dp, note field 56 dp and up, Send report 56 dp full width at the sheet’s foot; options 48 dp.',
  'Tokens and components': 'Bottom sheet 16.3 with its content, native exposed dropdown (16.5, 16.6), platform text field (ADR 0110), Button 13.1 L, disabled and loading.',
};
const T = {
  question: ['Report a problem', 'About this question: Which is the capital of Australia?', ['Wrong answer', 'Unclear', 'Offensive', 'Something else']],
  quiz: ['Report this quiz', 'About this quiz: World capitals', ['Wrong topic', 'Offensive', 'Doesn’t work', 'Something else']],
  player: ['Report Amira K.', 'About this player: Amira K.', ['Offensive username', 'Cheating', 'Something else']],
  app: ['Report a problem', 'About the app', ['Something isn’t working', 'My account or progress', 'Something else']],
};
// The screen behind the sheet, without its reading-order discs; at the largest text the frame is one screen (the sheet scrolls).
const bg = (ctx, t = 'question', layer) => { const quiet = { ...ctx, mark: false }; return { ...(t === 'question' ? comparison(quiet) : landing(quiet)), layer, oneScreen: true }; };
const form = (ctx, o = {}) => { const [title, about, opts] = T[o.t ?? 'question'];
  return bg(ctx, o.t, sheetKb(ctx, title, [h(ctx, title, 'title3', 1), p(ctx, about, { strong: true, an: 2 }), picker(ctx, o.reason, { open: o.open, an: 3 }), o.open ? optionList(ctx, opts, o.reason) : '', o.open ? '' : textField(ctx, { label: 'Note (optional)', value: o.note ?? '', focus: o.kb, help: o.kb ? `${o.note.length} of 500. Only our team reads it.` : 'Only our team reads it. Up to 500 characters.', an: 4 }), o.open ? '' : ann(ctx, 5, button(ctx, o.busy ? 'Sending report' : 'Send report', { disabled: !o.reason, loading: o.busy }))].join(''), o.kb, ctx.ax)); };
const done = (ctx, o) => bg(ctx, o.t, sheetKb(ctx, o.title, [`<span style="display: flex; color: ${ctx.c('text.primary')}">${icon(o.icon ?? 'check', px(ctx, 32, true), 2.6)}</span>`, h(ctx, o.title, 'title3', 1), p(ctx, o.body, { an: 2 }), o.block ? ann(ctx, 3, button(ctx, 'Block Amira K.', { variant: 'secondary' })) : '', ann(ctx, o.block ? 4 : 3, button(ctx, 'Close'))].join('')));
const RO = (x) => ['The heading', 'What is reported (“About this question: …”)', '“Reason”, drop-down list, with its value', '“Note (optional)”, edit box, with its help', x ?? '“Send report”, button'];
const ROD = (x) => ['The heading (announced)', 'The line', ...(x ? [x] : []), '“Close”, button'];

const B = { n: 8, file: 'ds07-08-report.dc.html', title: 'Report', short: 'Report', reqs: 'SAFE-01, SAFE-05, PLAY-05, SOC-03, SAFE-03, ADR 0117 (q4), q10, q11, q12, ADR 0110, A11Y-01, A11Y-07',
  intro: 'One form sheet for four targets: a question (from its explanation, PLAY-05), a quiz, a player (from More options on the landing and the comparison, ADR 0117, q4) and the app (from Help, part B). Each target has its own reasons (q11) and an optional note of up to 500 characters that only the team reads (SAFE-01; the note is moderated, SAFE-03). The thanks is the acknowledgement SAFE-05 asks for, and it promises only what is true: no time and no outcome (q10). BE-14 takes the reason lists.',
  notDrawn: 'Empty: n/a, the form is the content. Loading: the sheet opens on data already on screen. Slow: Send report keeps its loading state; a report that can’t be sent is kept (8.6). The question’s entry point, the explanation’s Report a problem, is DS-04’s (board 12).' };
const R = [
  { id: '8.1', title: 'A question: no reason chosen', variants: 'L D HC AX', screen: (ctx) => form(ctx),
    desc: 'The sheet as it opens, here over the comparison. Send report is disabled, with its dashed edge, until a reason is chosen; the note can stay empty. At the largest text the sheet opens at full height and scrolls down to Send report; the frame is cut at one screen.',
    notes: { 'Reading order': RO('“Send report”, button, dimmed'), ...N, 'Taps': '3 to send: the picker, a reason, Send report.', 'Copy forms': 'No variable.' } },
  { id: '8.2', title: 'Choosing a reason', variants: 'L D', screen: (ctx) => form(ctx, { open: true }),
    desc: 'The native dropdown opens under the field with PLAY-05’s four reasons. Back or a tap outside closes it with no change.',
    notes: { 'Reading order': ['The heading', 'The line', '“Reason”, drop-down list, expanded', 'The four options, each “option, 1 of 4”'], ...N, 'Taps': '1.', 'Copy forms': 'No variable.' } },
  { id: '8.3', title: 'A note typed, keyboard up', variants: 'L D AX', screen: (ctx) => form(ctx, { reason: 'Wrong answer', kb: true, note: 'Canberra is right, but the answer says Sydney.' }),
    desc: 'The sheet rides on the keyboard, scrolled to the note and Send report. The count appears while typing.',
    notes: { 'Reading order': RO(), ...N, 'Taps': '1 to send.', 'Copy forms': '“46 of 500”: Intl number formatting.' } },
  { id: '8.4', title: 'Sending', variants: 'L D', screen: (ctx) => form(ctx, { reason: 'Wrong answer', busy: true }),
    desc: 'The button’s loading state; a second tap does nothing, so one report is sent once.',
    notes: { 'Reading order': RO('“Sending report, button, busy”'), ...N, 'Taps': '0.', 'Copy forms': 'No variable.' } },
  { id: '8.5', title: 'Sent: the acknowledgement', variants: 'L D HC', screen: (ctx) => done(ctx, { title: 'Thanks for telling us', body: 'Our team reads every report.' }),
    desc: 'SAFE-05’s acknowledgement (q10). The 48 h is the team’s target, not a promise to the player, so the words make none.',
    notes: { 'Reading order': ROD(), ...N, 'Taps': '1.', 'Copy forms': 'No variable.' } },
  { id: '8.6', title: 'Couldn’t send: kept, sent later', variants: 'L D', screen: (ctx) => done(ctx, { icon: 'cloudUp', title: 'Saved to send later', body: 'We couldn’t send your report yet. It’s saved, and we’ll send it when we can.' }),
    desc: 'Offline or a failed send: the report goes to the outbox and is sent once, when it can be. The words are true in both cases: they don’t say “offline”.',
    notes: { 'Reading order': ROD(), ...N, 'Taps': '1.', 'Copy forms': 'No variable.' } },
];
const R2 = [
  { id: '8.7', title: 'Already reported', variants: 'L D', screen: (ctx) => done(ctx, { title: 'You’ve already reported this', body: 'Thanks. Our team has your report about this question.' }),
    desc: 'One report per player and target: a second Report opens this instead of the form.',
    notes: { 'Reading order': ROD(), ...N, 'Taps': '1.', 'Copy forms': '“this question” / “this quiz” / “this player”.' } },
  { id: '8.8', title: 'A quiz', variants: 'L D', screen: (ctx) => form(ctx, { t: 'quiz', reason: 'Wrong topic' }),
    desc: 'From More options on the landing or the comparison (and DS-06’s quiz detail). Reasons: Wrong topic, Offensive, Doesn’t work, Something else (q11).',
    notes: { 'Reading order': RO(), ...N, 'Taps': '3.', 'Copy forms': 'The quiz title is the catalogue’s.' } },
  { id: '8.9', title: 'A player', variants: 'L D HC', screen: (ctx) => form(ctx, { t: 'player', reason: 'Offensive username' }),
    desc: 'From More options (ADR 0117, q4). Reasons: Offensive username, Cheating, Something else (q11). Amira is not told.',
    notes: { 'Reading order': RO(), ...N, 'Taps': '3.', 'Copy forms': 'The username is the server’s.' } },
  { id: '8.10', title: 'A player, sent: block them too?', variants: 'L D HC', screen: (ctx) => done(ctx, { t: 'player', title: 'Thanks for telling us', body: 'Our team reads every report. You can also block Amira K. They won’t be told.', block: true }),
    desc: 'After reporting a player, one line and a secondary offer to block them too (q12). Block Amira K. opens the alert (7.2); Close changes nothing.',
    notes: { 'Reading order': ROD('“Block Amira K.”, button'), ...N, 'Taps': '1 to finish, or 2 to block.', 'Copy forms': 'No variable.' } },
  { id: '8.11', title: 'A problem with the app', variants: 'L D', screen: (ctx) => form(ctx, { t: 'app' }),
    desc: 'From Settings, Help, Report a problem (part B). Reasons: Something isn’t working, My account or progress, Something else (q11). Drawn here over the landing; part B draws it over Help.',
    notes: { 'Reading order': RO('“Send report”, button, dimmed'), ...N, 'Taps': '3.', 'Copy forms': 'No variable.' } },
];
parts(B, [R.slice(0, 3), R.slice(3), R2]);
