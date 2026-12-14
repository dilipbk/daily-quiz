import { bd, card, segmented, compete, empty, button, ann, icon, ty } from './g-compete.mjs';

const N = {
  'Role, label, state': 'As board 1. Won and lost differ in words and icon, not colour alone (A11Y-05): “You won” carries a tick, “You lost” a flag, “Draw” an equals sign. A loss is a fact: who won and both scores, no blame.',
  'Focus and announcements': 'Focus starts on the header title; switching to History moves it to the first card.',
  'Haptics and sound': 'selection on Rematch, Challenge back, Start a new challenge and See the comparison. No sound.',
  'Motion': 'Cards fade in (opacity, base). New pages fade in at the list’s end.',
  'Reduce Motion': 'Fades of at most 150 ms.',
  'Reach and targets': 'Secondary buttons 48 dp, full width; See the comparison a 48 dp box, start-aligned, 8 below.',
  'Tokens and components': 'ChallengeCard 10.6 (won, lost, draw, expired), StatusTag 10.7 (positive, outline, neutral), Button 13.1 secondary M and tertiary, segmented control 16.6, tab bar 16.1.',
};
const list = (ctx, an) => [segmented(ctx, 'History', an ? 2 : 0), card(ctx, 'won', { who: 'sam', sent: true, an: an ? [3, 4, 5] : [] }), card(ctx, 'lost', { an: an ? [6, 7, 8] : [] }), card(ctx, 'draw', { who: 'kenji', an: an ? [9] : [] }), card(ctx, 'expired'), card(ctx, 'expiredNone')];
const more = (ctx) => `<div role="status" style="display: flex; align-items: center; justify-content: center; gap: 8px; min-height: 48px; ${ty(ctx, 'footnote', { w: 600 })} color: ${ctx.c('text.secondary')}"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M12 3.5a8.5 8.5 0 1 1-8.5 8.5"/></svg>Loading more</div>`;

bd({ n: 2, file: 'ds07-02-compete-history.dc.html', title: 'Compete: History', short: 'History', reqs: 'CHL-01, CHL-03, CHL-05, BDG-01, ADR 0117 (q1, q2), A11Y-01, A11Y-05, A11Y-07',
  intro: 'Settled challenges, newest first: won, lost, draw and expired in one list. Points decide; equal points is a draw (ADR 0117, q2), and the card says so with its own tag. Rematch is for the player who sent the first challenge, Challenge back for the one who received it (CHL-05, q14): one tap each, to a new quiz from the same topic that the tapper plays first. Every finished card opens the comparison (board 6).',
  notDrawn: 'Loading and couldn’t load for the first page: as board 1 (1.3 to 1.5), same parts. Offline: the cached list with the OfflineBanner, as 1.6; Rematch and Challenge back are disabled offline, since a new challenge needs the server (q15).',
  rows: [
    { id: '2.1', machine: { card: ['won', 'lost', 'draw', 'expired', 'expiredNone'] }, title: 'Won, lost, draw and expired', variants: 'L D HC AX', screen: (ctx) => compete(ctx, list(ctx, true), { an: 1, scrolls: true }),
      desc: 'Sam’s is one Quinn sent (Rematch); Amira’s and Kenji’s were received (Challenge back). Two expired cards: one received and never played, one sent that no one accepted (q1). A draw does not count toward the challenge badge (BDG-01, q2); the badge sheet (part B) says “Win 5 challenges”.',
      notes: { 'Reading order': ['“Compete”, heading', 'Tabs, History selected', '“You won. You won against Sam. Famous firsts, History. You: 1,020 points. Sam: 860.”', '“Rematch”, button', '“See the comparison”, button', '“You lost. Amira won. World capitals, Geography. Amira: 1,110 points. You: 1,020.”', '“Challenge back”, button', '“See the comparison”, button', '“Draw. A draw with Kenji. You both scored 940 points.” then its buttons; the expired cards and “Start a new challenge”'], ...N,
        'Taps': '1 to rematch or challenge back; 1 to the comparison.',
        'Copy forms': '“1,020 points” / “1 point”: Intl number and plural rules (L10N-09). “It was open for 3 days” follows the tunable expiry (CHL-03).' } },
    { id: '2.2', title: 'Empty history', variants: 'L D HC', screen: (ctx) => compete(ctx, [segmented(ctx, 'History', 2), empty(ctx, { title: 'No finished challenges yet', body: 'When a challenge ends, you’ll see who won here.', an: [3, 4] }), ann(ctx, 5, button(ctx, 'Challenge a friend'))], { an: 1 }),
      desc: 'EmptyState 13.8, with the same one action as the empty Inbox (1.2).',
      notes: { 'Reading order': ['“Compete”, heading', 'Tabs', '“No finished challenges yet”, heading', 'The line', '“Challenge a friend”, button'], ...N, 'Taps': '1.', 'Copy forms': 'No variable.' } },
    { id: '2.3', title: 'Loading more at the list’s end', variants: 'L D', screen: (ctx) => compete(ctx, [segmented(ctx, 'History'), card(ctx, 'draw', { who: 'kenji', an: [2] }), card(ctx, 'expired'), card(ctx, 'expiredNone'), ann(ctx, 3, more(ctx))], { an: 1, scrolls: true }),
      desc: 'The list pages by cursor (§19). Near the end the next page loads under a row that says so; it fails quietly to “Couldn’t load more. Try again”, a tertiary in the same place.',
      notes: { 'Reading order': ['The cards above', '“Loading more” (status, read once)'], ...N, 'Taps': '0.', 'Copy forms': 'No variable.' } },
  ] });
