import { parts, compete, card, listTitle, segmented, sheetKb, h, p, quizPaper, button, ann, avatar, P, skel, toastTop, appBar, ty, esc, icon } from './g-compete.mjs';
import { results } from '../ds-04/g-results.mjs';

const N = {
  'Role, label, state': 'Modal sheet “Challenge a friend” (16.3) over the results; focus moves to its heading. The quiz paper is one text item. Send challenge is the sheet’s one primary.',
  'Focus and announcements': 'While creating, the button reads “Creating challenge, busy”. When the system share sheet closes, focus returns to the results and the toast is announced politely.',
  'Haptics and sound': 'tap on Send challenge. The system share sheet: the platform’s own. No sound.',
  'Motion': 'The platform sheet slides up; the share sheet is the platform’s. The toast rises 16 and fades in (base, gentle).',
  'Reduce Motion': 'The platform’s own for the sheets; the toast fades over 150 ms with no rise.',
  'Reach and targets': 'Send challenge 56 dp, full width, at the sheet’s foot: the thumb zone on a 390 × 844 iPhone too.',
  'Tokens and components': 'Bottom sheet 16.3, the quiz on its Geography paper (category.geography.fill / onFill), Button 13.1 L and loading, Toast 13.4 (top, over a pinned action), results from DS-04 board 17.',
};
const res = (ctx, o = {}) => results(ctx, { kind: 'World capitals · Geography', rank: null, ...o });
const send = (ctx, o = {}) => ({ ...res({ ...ctx, mark: false }), layer: sheetKb(ctx, 'Challenge a friend', (() => { const paper = quizPaper(ctx, { score: 'You got 6 of 8 · 1,020 points', an: 2 }), rest = [p(ctx, 'The first person to accept plays the same 8 questions. They have 3 days. They’ll see your username, Quinn F., and your score.', { an: 3 }), o.line ?? '', ann(ctx, 4, button(ctx, o.label ?? (o.busy ? 'Creating challenge' : 'Send challenge'), { icon: o.busy || o.label ? undefined : 'share', loading: o.busy, disabled: o.disabled }))];
  // Largest text: the action comes right under the heading, then the line and the paper, so it is on the first screen (rule 1.3).
  return [h(ctx, 'Challenge a friend', 'title3', 1), ...(ctx.ax ? [rest[2], rest[1], rest[0], paper] : [paper, ...rest])].join(''); })()), oneScreen: true });
// Stand-in for the Android share sheet: never ships, drawn so the message and the link can be read.
const shareSheet = (ctx) => { const t = (l, i) => `<span style="display: flex; flex-direction: column; align-items: center; gap: 6px; width: 72px; ${ty(ctx, 'caption', { native: true })} color: ${ctx.c('text.primary')}"><span style="display: flex; align-items: center; justify-content: center; width: 56px; height: 56px; border-radius: 999px; background: ${ctx.c('surface.sunken')}">${icon(i, 24)}</span>${l}</span>`;
  return `<div data-layer style="position: absolute; inset: 0; display: flex; flex-direction: column; justify-content: flex-end; background: rgba(0,0,0,0.5); z-index: 10"><div style="display: flex; flex-direction: column; gap: 16px; padding: 24px 16px 40px; border-radius: 28px 28px 0 0; background: ${ctx.c('surface')}; ${ctx.hc ? `border: 2px solid ${ctx.c('text.primary')};` : ''}"><span style="${ty(ctx, 'caption', { w: 700 })} color: ${ctx.c('text.secondary')}; text-transform: uppercase; letter-spacing: 0.06em">System share sheet (stand-in)</span><p style="margin: 0; padding: 12px; border-radius: 12px; background: ${ctx.c('surface.sunken')}; ${ty(ctx, 'callout')} color: ${ctx.c('text.primary')}">${esc('Can you beat my 6 of 8 on World capitals? Play my challenge on Octoday: octoday.app/c/K7Q4MX (code K7Q 4MX)')}</p><div style="display: flex; justify-content: space-between">${t('Messages', 'share')}${t('Email', 'share')}${t('Copy', 'link')}${t('More', 'dots')}</div></div></div>`; };
const sent = (ctx, o = {}) => ({ ...res(ctx, o), layer: toastTop(ctx, 'Challenge sent. It’s in Compete.', { icon: 'check' }) });

const B = { n: 4, file: 'ds07-04-send-challenge.dc.html', title: 'Send a challenge', short: 'Send', reqs: 'CHL-01, CHL-02, CHL-05, ONB-03, NTF-01, §10.1, ADR 0117 (q1), q14, q15, A11Y-01, A11Y-07',
  intro: 'A challenge starts from a played quiz (CHL-01): “Challenge a friend” on its results (DS-04 board 17) or on its detail opens this sheet. Send challenge asks the server for the code (so it needs a connection, q15), then opens the system share sheet with a message, the link and the code. The first person to accept takes it (ADR 0117, q1). Rematch and Challenge back skip the sheet: one tap starts a new quiz that the tapper plays first, and it reaches the other player’s Your turn with no link (q14, DS-02 D9).',
  notDrawn: 'Empty and loading: the sheet opens on data already on screen. Slow: the button keeps its loading state; after 6 s it becomes 4.3. The share sheet’s targets are the platform’s and the player’s apps, not ours: drawn as a labelled stand-in. A quiz detail as the entry point: the same sheet (DS-06).' };
const R = [
  { id: '4.1', title: 'The sheet', variants: 'L D HC AX', screen: (ctx) => send(ctx),
    desc: 'What, how it works, and what the other player will see, then one action. At the largest text the sheet opens at full height and scrolls; Send challenge comes right under the heading, then the line and the quiz paper, so the action is on the first screen, and the frame is cut at one screen.',
    notes: { 'Reading order': ['“Challenge a friend”, heading', '“World capitals. Geography, 8 questions, about 2 minutes. You got 6 of 8, 1,020 points.”', 'The line', '“Send challenge”, button'], ...N, 'Taps': '2 to send: Send challenge, then a target in the share sheet.', 'Copy forms': '“8 questions”, “3 days”, “1,020 points”: Intl plural and number rules (L10N-09). The 3 days follow the tunable expiry (CHL-03).' } },
  { id: '4.2', title: 'Creating', variants: 'L D', screen: (ctx) => send(ctx, { busy: true }),
    desc: 'The button’s loading state. A second tap does nothing until the share sheet opens, so one tap makes one challenge.',
    notes: { 'Reading order': ['As 4.1', '“Creating challenge, button, busy”'], ...N, 'Taps': '0 while it runs.', 'Copy forms': 'No variable.' } },
  { id: '4.3', title: 'Couldn’t create', variants: 'L D', screen: (ctx) => send(ctx, { label: 'Try again', line: p(ctx, 'We couldn’t create the challenge. Try again.', { icon: 'alert', strong: true }) }),
    desc: 'The server failed or timed out. The line says what happened; the primary becomes Try again.',
    notes: { 'Reading order': ['As 4.1', '“We couldn’t create the challenge. Try again.” (announced)', '“Try again”, button'], ...N, 'Taps': '1.', 'Copy forms': 'No variable.' } },
  { id: '4.4', title: 'Offline', variants: 'L D', screen: (ctx) => send(ctx, { disabled: true, line: p(ctx, 'You’re offline. Connect to the internet to send this challenge.', { icon: 'offline', strong: true }) }),
    desc: 'The code comes from the server, so sending needs a connection (q15). The button is disabled and comes back with the connection.',
    notes: { 'Reading order': ['As 4.1', 'The offline line', '“Send challenge”, button, dimmed'], ...N, 'Taps': '1 once back online.', 'Copy forms': 'No variable.' } },
  { id: '4.5', title: 'The system share sheet (stand-in)', variants: 'L D', screen: (ctx) => ({ ...res(ctx), layer: shareSheet(ctx) }),
    desc: 'The platform’s share sheet with the app’s message: the score, the quiz, the link (an App Link, CHL-02) and the code for anyone who can’t open links. The link opens the landing (board 5); without the app it opens the web share page (DS-08).',
    notes: { 'Reading order': ['The platform’s own.'], ...N, 'Taps': '1 to a target.', 'Copy forms': '“my 6 of 8”: Intl plural rules. The URL and code are not translated.', 'Tokens and components': 'Platform share sheet (stand-in, never ships).' } },
];
const R2 = [
  { id: '4.6', title: 'Challenge sent', variants: 'L D HC', screen: (ctx) => sent(ctx),
    desc: 'Back on the results with a toast. Its lasting place is Compete, where the waiting card is (4.8); results keep Next quiz as the primary (RES-02, q16).',
    notes: { 'Reading order': ['“Challenge sent. It’s in Compete.” (status, polite)', 'The results as DS-04 17.1'], ...N, 'Taps': '0.', 'Copy forms': 'No variable.' } },
  { id: '4.7', title: 'First challenge sent: the save-progress card', variants: 'L D AX', screen: (ctx) => sent(ctx, { slot: true, actions: false, streak: null }),
    desc: 'A guest’s first challenge exposes their username, so the save-progress card (DS-05 board 10, ONB-03) takes the results’ card slot on this visit, and Review answers stands alone, as in DS-04 17 with the card; the streak is on the card, so its row drops. The notification primer waits for a later visit: one card per visit, and the card wins (NTF-01).',
    notes: { 'Reading order': ['The toast', 'The results', '“Save your progress”, heading, its line, “Sign in to save it”, “Skip for now”'], ...N, 'Taps': '1 to sign in, 1 to skip.', 'Copy forms': '“13-day streak”: Intl plural rules (DS-05).', 'Tokens and components': 'As 4.6, with DS-05’s save-progress card (board 10).' } },
  { id: '4.8', title: 'Sent: the waiting card on Compete', variants: 'L D HC', screen: (ctx) => compete(ctx, [segmented(ctx), listTitle(ctx, 'Waiting'), card(ctx, 'waiting', { an: [2] })], { an: 1 }),
    desc: 'No one has accepted yet (q1), so the card names no one: “Waiting for someone to accept”. When someone accepts, it reads “Waiting for Amira” in place and focus stays on it (10.6). It opens the sender’s landing with the code and Share again (5.7).',
    notes: { 'Reading order': ['“Compete”, heading', 'Tabs', '“Waiting”, heading', '“Waiting. Waiting for someone to accept. World capitals, Geography. You got 6 of 8. Ends in 3 days.”'], ...N, 'Taps': '1 to its landing.', 'Copy forms': 'As 1.1.', 'Tokens and components': 'ChallengeCard 10.6 waiting, StatusTag neutral with the clock.' } },
  { id: '4.9', title: 'Rematch and Challenge back: one tap', variants: 'L D', screen: (ctx) => ({ top: appBar(ctx, 'Rematch', { back: 'x', backLabel: 'Close', an: 1 }), body: [`<div style="display: flex; flex-direction: column; align-items: center; gap: 12px; padding-top: 24px; text-align: center">${avatar(ctx, P.sam.ini, 64)}${h(ctx, 'Rematch with Sam', 'title2', 2)}${p(ctx, '5 new questions from History. You play first, then it goes to Sam’s Your turn.', { an: 3 })}</div>`, skel(ctx, 200, 24), skel(ctx, 88), skel(ctx, 88)].join('') }),
    desc: 'Tapping Rematch (you sent the first challenge) or Challenge back (you received it) on a card or the comparison starts the new quiz at once (CHL-05): this is the session’s loading state (DS-04 board 7) with the challenge line. No sheet and no link: it reaches Sam’s Your turn when Quinn finishes (q14). Offline the buttons are disabled (q15).',
    notes: { 'Reading order': ['“Close”, button', '“Rematch with Sam”, heading', 'The line', '“Loading the quiz” (status)'], ...N, 'Haptics and sound': 'selection on Rematch or Challenge back (secondary). No sound.', 'Taps': '1.', 'Copy forms': '“5 new questions”: Intl plural rules. “Challenge back with Amira” for the receiver.', 'Tokens and components': 'Avatar 13.3 Lg, Skeleton 13.7, DS-04’s session loading.' } },
];
parts(B, [R, R2]);
