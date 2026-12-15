import { bd, card, segmented, compete, sheetKb, h, p, textField, button, ann } from './g-compete.mjs';

const N = {
  'Role, label, state': 'Modal sheet “Enter a code” (16.3); focus moves to its heading, then the field opens the keyboard. The field is the platform text field (ADR 0110): “Challenge code, edit box”; its help or error text is read with it. Find challenge is disabled until 6 characters are typed (DS-03 decision 37).',
  'Focus and announcements': 'An error is announced and focus returns to the field. When the challenge is found, the sheet closes and focus moves to the landing’s heading (board 5).',
  'Haptics and sound': 'tap on Find challenge. The keyboard: the platform’s own.',
  'Motion': 'The platform sheet slides up; the keyboard pushes it up with it.',
  'Reduce Motion': 'The platform’s own.',
  'Reach and targets': 'Field 56 dp; Find challenge 56 dp, full width, just above the keyboard where the thumb is.',
  'Tokens and components': 'Bottom sheet 16.3, platform text field (ADR 0110), Button 13.1 L, disabled and loading; keyboard stand-in (never ships).',
};
const back = (ctx, layer) => compete(ctx, [segmented(ctx), card(ctx, 'turn')], { layer, oneScreen: ctx.ax });
const code = (ctx, o) => back(ctx, sheetKb(ctx, 'Enter a code', [h(ctx, 'Enter a code', 'title3', 1), p(ctx, 'Ask the person who sent the challenge. The code has 6 letters and numbers.', { an: 2 }), textField(ctx, { label: 'Challenge code', value: o.value ?? 'K7Q 4M', focus: !o.offline, error: o.error, help: o.help ?? 'Capitals or not, it doesn’t matter.', an: 3 }), o.line ?? '', ann(ctx, 4, button(ctx, o.busy ? 'Finding challenge' : 'Find challenge', { disabled: o.disabled, loading: o.busy }))].join(''), true));

bd({ n: 3, file: 'ds07-03-enter-code.dc.html', title: 'Enter a code', short: 'Enter a code', reqs: 'CHL-01, CHL-02, SEC-07, DS-02 D3, ADR 0110, q20, A11Y-01, A11Y-07',
  intro: 'For a challenge shared as a code, not a link (DS-02 D3). The code is 6 characters from letters and digits with no look-alikes (no 0, O, 1 or I), shown as two groups of 3 (q20, BE-15 to confirm). Typed in any case; the space is added as you type. A found code opens the landing (board 5): the code itself accepts nothing (SEC-07).',
  notDrawn: 'Empty: the sheet opens with an empty field and Find challenge disabled, as 3.1 with no text. A code that is found but expired, taken or your own: the landing’s own states (5.5, 5.8, 5.7). A code from or to a blocked player: 3.3, the same as a code that does not exist (q13). So this sheet has one error only.',
  rows: [
    { id: '3.1', title: 'Typing, keyboard up', variants: 'L D AX', screen: (ctx) => code(ctx, { disabled: true }),
      desc: 'Five of six characters typed: Find challenge stays disabled, with its dashed edge, until the sixth. At the largest text the sheet opens at full height and scrolls; 3.1d is cut at one screen (915 dp), scrolled so the field and Find challenge sit above the keyboard, with the heading and line above, out of view.',
      notes: { 'Reading order': ['“Enter a code”, heading', 'The line', '“Challenge code, K7Q 4M, edit box. Capitals or not, it doesn’t matter.”', '“Find challenge”, button, dimmed'], ...N, 'Taps': '6 characters, then 1. A pasted code fills the field and enables the button.', 'Copy forms': 'No variable.' } },
    { id: '3.2', title: 'Checking', variants: 'L D', screen: (ctx) => code(ctx, { value: 'K7Q 4MX', busy: true }),
      desc: 'The button’s loading state. A second tap does nothing while it runs, so one code is checked once.',
      notes: { 'Reading order': ['As 3.1', '“Finding challenge, button, busy”'], ...N, 'Taps': '0 while it runs.', 'Copy forms': 'No variable.' } },
    { id: '3.3', title: 'Code not found', variants: 'L D', screen: (ctx) => code(ctx, { value: 'K7Q 4MW', error: true, help: 'We can’t find this code. Check it with the person who sent it.' }),
      desc: 'One neutral error for a code that does not exist and for a challenge between two players when one has blocked the other: BE-15 returns the same answer for both (ADR 0117, q13), so by code both show this error in the sheet and nothing hints at a block. By link, both show the landing’s 5.6.',
      notes: { 'Reading order': ['As 3.1', 'The field: “K7Q 4MW, invalid entry. We can’t find this code. Check it with the person who sent it.”'], ...N, 'Taps': 'Edit, then 1.', 'Copy forms': 'No variable.' } },
    { id: '3.4', title: 'Offline', variants: 'L D', screen: (ctx) => code(ctx, { value: 'K7Q 4MX', disabled: true, line: p(ctx, 'You’re offline. Connect to the internet to find this challenge.', { icon: 'offline', strong: true }) }),
      desc: 'The code stays typed; Find challenge comes back when the connection does.',
      notes: { 'Reading order': ['As 3.1', '“You’re offline. Connect to the internet to find this challenge.”', '“Find challenge”, button, dimmed'], ...N, 'Taps': '1 once back online.', 'Copy forms': 'No variable.' } },
  ] });
