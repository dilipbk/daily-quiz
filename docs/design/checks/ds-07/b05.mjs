import { parts, appBar, more, menu, avatar, P, h, p, tag, quizPaper, codeBox, empty, button, ann, skel } from './g-compete.mjs';

export const N = {
  'Role, label, state': 'Stack screen over the tabs, no tab bar. The header title is a heading; More options is “More options for Amira K.’s challenge, button, menu”. The avatar is hidden (the name is in the heading). The quiz paper is one text item. Play challenge is the screen’s one primary, pinned.',
  'Focus and announcements': 'Focus starts on the heading. If the challenge expires or is taken while the screen is open, tapping Play challenge shows 5.5 or 5.8 in place and its heading is announced.',
  'Haptics and sound': 'tap on the primary; selection on More options. No sound.',
  'Motion': 'The screen pushes in (platform). States swap by a cross-fade (opacity, base).',
  'Reduce Motion': 'The platform’s own for the push; swaps fade over 150 ms.',
  'Reach and targets': 'Primary 56 dp, pinned at the foot: on a 390 × 844 iPhone it sits at about 760 pt. More options 48 dp at the top right: rare, so out of the thumb zone on purpose.',
  'Tokens and components': 'Native header with menu 16.2 and 16.4, Avatar 13.3 Lg, the quiz on its Geography paper, StatusTag 10.7, Button 13.1 L, EmptyState 13.8 and ErrorState 13.9.',
};
const top = (ctx, o = {}) => appBar(ctx, o.title ?? 'Challenge', { back: o.back ?? true, an: 1, trail: o.more === false ? '' : more(ctx, 'More options for Amira K.’s challenge', 2) });
export const landing = (ctx, o = {}) => ({ top: top(ctx, o), body: [`<div style="display: flex; ${ctx.ax ? 'flex-direction: column;' : 'align-items: center;'} gap: 16px">${avatar(ctx, P.amira.ini, 64)}${h(ctx, 'Amira K. challenged you', 'title1', 3)}</div>`, quizPaper(ctx, { score: 'Amira got 6 of 8', an: 4 }), tag(ctx, 'Ends in 2 days', 'outline', 'clock'), p(ctx, 'You’ll play the same 8 questions. Amira will see your score.', { an: 5 })].join(''), pinned: ann(ctx, 6, button(ctx, 'Play challenge', { icon: 'play' })) + (o.notNow ? ann(ctx, 7, button(ctx, 'Not now', { variant: 'tertiary' })) : ''), layer: o.layer });
const state = (ctx, o) => ({ top: top(ctx, { more: o.more ?? false }), body: empty(ctx, { sad: o.sad, pose: o.pose, title: o.title, body: o.body, an: [3, 4] }), pinned: ann(ctx, 5, button(ctx, o.cta, { icon: o.icon })) });
const loading = (ctx, s) => ({ top: top(ctx, { more: false }), body: [`<div style="display: flex; align-items: center; gap: 16px">${skel(ctx, 64, 32, '64px')}${skel(ctx, 32, 8, '60%')}</div>`, skel(ctx, 140, 24), skel(ctx, 24, 8, '40%'), s ? p(ctx, s === 3 ? 'Still loading the challenge.' : 'This is taking longer than usual. Check your connection.', { an: 3 }) : ''].join(''), pinned: s === 6 ? ann(ctx, 4, button(ctx, 'Try again', { variant: 'secondary', icon: 'reload' })) : '' });
const RO = ['“Back”, button', '“More options for Amira K.’s challenge”, button', '“Amira K. challenged you”, heading', '“World capitals. Geography, 8 questions, about 2 minutes. Amira got 6 of 8.”', '“Ends in 2 days.” “You’ll play the same 8 questions. Amira will see your score.”', '“Play challenge”, button'];
const SO = (t) => ['“Back”, button', `“${t}”, heading (focus moves here)`, 'The line', 'The button'];

const B = { n: 5, file: 'ds07-05-challenge-landing.dc.html', title: 'Challenge landing', short: 'Landing', reqs: 'CHL-01, CHL-02, CHL-03, SEC-07, SOC-03, SAFE-01, ONB-01, ONB-06, DS-02 D6, ADR 0117 (q1, q3, q4), q13, q17, §8.3 challenge/[code], A11Y-01, A11Y-07',
  intro: 'Where a challenge link or code lands (<code>challenge/[code]</code>). It shows who, which quiz, their score (the score only, never a question’s result: q17) and the time left. The link does nothing by itself: accepting takes the tap on Play challenge (SEC-07), and the first person to tap it takes the challenge (ADR 0117, q1). Report and Block live in More options here and on the comparison, the two screens that show another player (ADR 0117, q4).',
  notDrawn: 'Empty: n/a, a challenge always has a quiz and a sender. The web share page for a link opened without the app: DS-08 (WEB-01). Deferred deep linking after an install: V1 (CHL-02).' };
const R = [
  { id: '5.1', machine: { landing: ['turn'] }, title: 'Default: from a link', variants: 'L D HC AX', screen: (ctx) => landing(ctx),
    desc: 'Opened from the link in a message or from a Your turn card. The score is the sender’s, as a fact; the line says what is shared back.',
    notes: { 'Reading order': RO, ...N, 'Taps': '1 to accept and play.', 'Copy forms': '“Amira got 6 of 8”, “8 questions”: Intl plural rules. “Ends in 2 days” / “1 day” / “20 hr” from <code>expiresAt</code> in UTC.' } },
  { id: '5.2', title: 'Loading', variants: 'L D', screen: (ctx) => loading(ctx),
    desc: 'Skeleton 13.7 in the landing’s shape while the code is checked.',
    notes: { 'Reading order': ['“Back”, button', '“Loading the challenge” (status, read once)'], ...N, 'Taps': '0.', 'Copy forms': 'No variable.' } },
  { id: '5.3', title: 'Slow: after 3 s and after 6 s', frames: [['a', 'L', 3], ['b', 'D', 3], ['c', 'L', 6], ['d', 'D', 6]].map(([s, v, t]) => ({ id: `5.3${s}`, v, label: `${t} s · ${v === 'L' ? 'Light' : 'Dark'}`, screen: (ctx) => loading(ctx, t) })),
    desc: 'As DS-04 5.2: a line at 3 s; at 6 s the line names the connection and Try again appears.',
    notes: { 'Reading order': ['“Back”, button', 'The line (status)', 'At 6 s: “Try again”, button'], ...N, 'Taps': '1 to try again.', 'Copy forms': 'No variable.' } },
  { id: '5.4', machine: { landing: ['turn'] }, title: 'Offline: the link is kept', variants: 'L D', screen: (ctx) => state(ctx, { sad: true, title: 'You’re offline', body: 'We’ve kept this challenge. Connect to the internet to open it.', cta: 'Try again', icon: 'reload' }),
    desc: 'DS-02 D6: the link is saved on the phone, and the challenge also waits under Your turn once it loads. Try again works as soon as the connection is back.',
    notes: { 'Reading order': SO('You’re offline'), ...N, 'Taps': '1.', 'Copy forms': 'No variable.' } },
];
const R2 = [
  { id: '5.5', machine: { landing: ['expired'] }, title: 'Expired', variants: 'L D', screen: (ctx) => state(ctx, { title: 'This challenge has ended', body: 'Amira’s challenge was open for 3 days. You can still play World capitals on your own.', cta: 'Play World capitals', icon: 'play' }),
    desc: 'After 72 h (CHL-03). The quiz can still be played, as an ordinary quiz.',
    notes: { 'Reading order': SO('This challenge has ended'), ...N, 'Taps': '1.', 'Copy forms': '“open for 3 days” follows the tunable expiry.' } },
  { id: '5.6', machine: { landing: ['notAvailable'] }, title: 'Not available: no such code, or blocked', variants: 'L D', screen: (ctx) => state(ctx, { sad: true, title: 'This challenge isn’t available', body: 'Check the link or the code with the person who sent it.', cta: 'Go to Compete' }),
    desc: 'One neutral state for a code that doesn’t exist and for a challenge from someone who blocked you, or whom you blocked (q13, SOC-03): the words never say which. BE-15 returns the same answer for both.',
    notes: { 'Reading order': SO('This challenge isn’t available'), ...N, 'Taps': '1.', 'Copy forms': 'No variable.' } },
  { id: '5.7', machine: { landing: ['waiting', 'own'] }, title: 'Your own challenge', variants: 'L D HC', screen: (ctx) => ({ top: top(ctx, { title: 'Your challenge', more: false }), body: [tag(ctx, 'Waiting', 'neutral', 'clock'), h(ctx, 'Waiting for someone to accept', 'title1', 3), quizPaper(ctx, { score: 'You got 6 of 8', an: 4 }), codeBox(ctx, 5), p(ctx, 'Ends in 3 days. The first person to accept plays it.')].join(''), pinned: ann(ctx, 6, button(ctx, 'Share again', { icon: 'share' })) }),
    desc: 'The sender opening their own link, or their waiting card. It shows the code and offers Share again (the same share sheet, 4.5). Once someone accepts, the heading names them (q1).',
    notes: { 'Reading order': ['“Back”, button', '“Waiting. Waiting for someone to accept”, heading', 'The quiz paper', '“Challenge code: K, 7, Q, 4, M, X”', 'The line', '“Share again”, button'], ...N, 'Taps': '1, then a share target.', 'Copy forms': '“Ends in 3 days”: as 5.1.' } },
  { id: '5.8', machine: { landing: ['taken'] }, title: 'Already taken', variants: 'L D', screen: (ctx) => state(ctx, { title: 'Someone already took this challenge', body: 'Each challenge is for one player. You can still play World capitals on your own.', cta: 'Play World capitals', icon: 'play' }),
    desc: 'A link shared in a group: the first person to accept took it (ADR 0117, q1). It doesn’t say who. The quiz is still there to play, as an ordinary quiz.',
    notes: { 'Reading order': SO('Someone already took this challenge'), ...N, 'Taps': '1.', 'Copy forms': 'No variable.' } },
  { id: '5.9', title: 'More options: Report and Block', variants: 'L D HC', screen: (ctx) => landing({ ...ctx, mark: false }, { layer: menu(ctx, [['Report quiz', 'flag'], ['Report Amira K.', 'flag'], ['Block Amira K.', 'block']], 1) }),
    desc: 'The Material dropdown menu (16.4) from More options. Report quiz and Report Amira K. open the report sheet with that target (board 8); Block opens the confirmation (board 7). SAFE-01’s Report on a profile waits for profiles (PRF-04, V1); until then this menu and the comparison’s are where another player can be reported (ADR 0117, q4).',
    notes: { 'Reading order': ['“Report quiz”, menu item', '“Report Amira K.”, menu item', '“Block Amira K.”, menu item'], ...N, 'Focus and announcements': 'Focus moves to the first item; back, Esc or a tap outside closes the menu and focus returns to More options.', 'Taps': '2 to report or block.', 'Copy forms': 'The username is the server’s, already filtered (SAFE-03).' } },
  { id: '5.10', machine: { landing: ['turn'] }, title: 'First launch from a link', variants: 'L D', screen: (ctx) => landing(ctx, { back: false, notNow: true }),
    desc: 'The app was installed but never opened. The age screen comes first and is never skipped (ONB-06, DS-05 board 2); then this landing. The challenge takes the place of the interests step and the first quiz, and its results lead to the primer (ONB-01, ADR 0117, q3). Not now goes on with onboarding at the interests step, and the challenge waits under Your turn.',
    notes: { 'Reading order': ['“More options for Amira K.’s challenge”, button', '“Amira K. challenged you”, heading', 'The quiz paper', 'The time left and the line', '“Play challenge”, button', '“Not now”, button'], ...N, 'Taps': '1 to play, after the age screen.', 'Copy forms': 'As 5.1.' } },
];
if (process.argv[1].endsWith('b05.mjs')) parts(B, [R, R2]);
