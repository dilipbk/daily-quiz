import { parts, card, segmented, compete, empty, button, ann, icon, ty, offlineBanner } from './g-compete.mjs';

const N = {
  'Role, label, state': 'As board 1. Won and lost differ in words and icon, not colour alone (A11Y-05): “You won” carries a tick, “You lost” a flag, “Draw” an equals sign. A loss is a fact: who won and both scores, no blame.',
  'Focus and announcements': 'Focus starts on the header title; switching to History moves it to the first card.',
  'Haptics and sound': 'selection on Rematch, Challenge back, Play World capitals, Start a new challenge, See the comparison, See the challenge and See your result; tap on Challenge a friend (2.2, the primary). No sound.',
  'Motion': 'Cards fade in (opacity, base). New pages fade in at the list’s end (opacity, base).',
  'Reduce Motion': 'Fades of at most 150 ms.',
  'Reach and targets': 'Secondary buttons 48 dp, full width; See the comparison a 48 dp box, start-aligned, 8 below.',
  'Tokens and components': 'ChallengeCard 10.6 (won, lost, draw, expired), StatusTag 10.7 (positive, outline, neutral), Button 13.1 secondary M and tertiary, segmented control 16.6, tab bar 16.1.',
};
const list = (ctx, an) => [segmented(ctx, 'History', an ? 2 : 0), card(ctx, 'won', { who: 'sam', sent: true, an: an ? [3, 4, 5] : [] }), card(ctx, 'lost', { an: an ? [6, 7, 8] : [] }), card(ctx, 'draw', { who: 'kenji', an: an ? [9] : [] }), card(ctx, 'expired'), card(ctx, 'expiredNone')];
const more = (ctx) => `<div role="status" style="display: flex; align-items: center; justify-content: center; gap: 8px; min-height: 48px; ${ty(ctx, 'footnote', { w: 600 })} color: ${ctx.c('text.secondary')}"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M12 3.5a8.5 8.5 0 1 1-8.5 8.5"/></svg>Loading more</div>`;

const B = { n: 2, file: 'ds07-02-compete-history.dc.html', title: 'Compete: History', short: 'History', reqs: 'CHL-01, CHL-03, CHL-05, BDG-01, ADR 0117 (q1, q2), A11Y-01, A11Y-05, A11Y-07',
  intro: 'Settled challenges, newest first: won, lost, draw and expired in one list. Points decide; equal points is a draw (ADR 0117, q2), and the card says so with its own tag. Rematch is for the player who sent the first challenge, Challenge back for the one who received it (CHL-05, q14): one tap each, to a new quiz from the same topic that the tapper plays first. Every card carries its route as a button: See the comparison (board 6), See the challenge (the expired landing, 5.5, with Report and Block) or See your result (6.7). An expired card names no duration, so a challenge a block ended reads the same as one that ran out (SAFE-02).',
  notDrawn: 'Loading and couldn’t load for the first page: as board 1 (1.3 to 1.5), same parts. Empty: 2.2.',
};
const R = [
    { id: '2.1', machine: { card: ['won', 'lost', 'draw', 'expired', 'expiredNone'] }, title: 'Won, lost, draw and expired', variants: 'L D HC AX', screen: (ctx) => compete(ctx, list(ctx, true), { an: 1, scrolls: true }),
      desc: 'Sam’s is one Quinn sent (Rematch); Amira’s and Kenji’s were received (Challenge back). Two expired cards: one received and never played, one sent that no one accepted (q1). A draw does not count toward the challenge badge (BDG-01, q2); the badge sheet (part B) says “Win 5 challenges”.',
      notes: { 'Reading order': ['“Compete”, heading', 'Tabs, History selected', '“You won. You won against Sam. Famous firsts, History. You: 1,020 points. Sam: 860.”', '“Rematch”, button', '“See the comparison”, button', '“You lost. Amira won. World capitals, Geography. Amira: 1,110 points. You: 1,020.”', '“Challenge back”, button', '“See the comparison”, button', '“Draw. A draw with Kenji. You both scored 940 points.” then its buttons; the expired cards: “Amira’s challenge ended. It ended before you played it.”, “Play World capitals”, “See the challenge”; “No one accepted. Your challenge has ended.”, “Start a new challenge”, “See your result”'], ...N,
        'Taps': '1 to rematch or challenge back; 1 to the comparison, the expired landing or your result. Play World capitals plays the quiz on its own (1); Start a new challenge opens the send sheet for the same quiz (board 4), as 6.7.',
        'Copy forms': '“1,020 points” / “1 point”: Intl number and plural rules (L10N-09). Expired cards carry no duration (SAFE-02).' } },
    { id: '2.2', title: 'Empty history', variants: 'L D HC', screen: (ctx) => compete(ctx, [segmented(ctx, 'History', 2), empty(ctx, { title: 'No finished challenges yet', body: 'When a challenge ends, you’ll see who won here.', an: [3, 4] }), ann(ctx, 5, button(ctx, 'Challenge a friend'))], { an: 1 }),
      desc: 'EmptyState 13.8, with the same one action as the empty Inbox (1.2).',
      notes: { 'Reading order': ['“Compete”, heading', 'Tabs', '“No finished challenges yet”, heading', 'The line', '“Challenge a friend”, button'], ...N, 'Taps': '1.', 'Copy forms': 'No variable.' } },
    { id: '2.3', title: 'Loading more at the list’s end', variants: 'L D', screen: (ctx) => compete(ctx, [segmented(ctx, 'History'), card(ctx, 'draw', { who: 'kenji', an: [2] }), card(ctx, 'expired'), card(ctx, 'expiredNone'), ann(ctx, 3, more(ctx))], { an: 1, scrolls: true }),
      desc: 'The list pages by cursor (§19). Near the end the next page loads under a row that says so; it fails quietly to “Couldn’t load more. Try again”, a tertiary in the same place.',
      notes: { 'Reading order': ['The cards above', '“Loading more” (status, read once)'], ...N, 'Taps': '0.', 'Copy forms': 'No variable.' } },
    { id: '2.4', title: 'Offline, with the cached list', variants: 'L D', screen: (ctx) => compete(ctx, [segmented(ctx, 'History'), card(ctx, 'won', { who: 'sam', sent: true, disabled: true, note: 'You: 1,020 points. Sam: 860. Connect to the internet to rematch.', an: [2, 3, 4] }), card(ctx, 'lost', { disabled: true, note: 'Amira: 1,110 points. You: 1,020. Connect to the internet to challenge back.' }), card(ctx, 'draw', { who: 'kenji', disabled: true })], { an: 1, scrolls: true, banner: offlineBanner(ctx, 'You’re offline. Showing challenges from your last visit.') }),
      desc: 'OfflineBanner 13.5 over the list from the last visit (OFF-03). Rematch and Challenge back need the server to make the new challenge (q15), so they are disabled (DS-03 decision 37) and each card says why in words. See the comparison still opens a comparison already on the phone; one never opened shows 6.10.',
      notes: { 'Reading order': ['“Compete”, heading; “Enter a code”, button', '“You’re offline. Showing challenges from your last visit.” (status)', 'Sam’s card, “Connect to the internet to rematch.”', '“Rematch”, button, dimmed', '“See the comparison”, button', 'Amira’s and Kenji’s cards, the same way'], ...N, 'Taps': '1 to a comparison on the phone.', 'Copy forms': 'As 2.1.' } },
  ];
parts(B, [R.slice(0, 2), R.slice(2)]);
