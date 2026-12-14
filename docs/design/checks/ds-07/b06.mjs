import { N, verdict, res, comparison } from './g-result.mjs';
import { parts } from './g-compete.mjs';

const B = { n: 6, file: 'ds07-06-challenge-result.dc.html', title: 'Challenge result and comparison', short: 'Result', reqs: 'CHL-01, CHL-05, RES-01, RES-02, RES-05, BDG-01, ADR 0117 (q2), q14, q16, A11Y-01, A11Y-05',
  intro: 'A challenge’s results are DS-04’s results (board 17) with one block on top: the verdict. Points decide; equal points is a draw (ADR 0117, q2); time is shown but breaks no tie. Next quiz stays the pinned primary (RES-02); the verdict carries “See the comparison” (q16). The comparison shows both players’ score, time and each question (CHL-01), with Challenge back or Rematch one tap away (CHL-05).',
  notDrawn: 'Loading and errors: as DS-04 board 17, which never waits on the network (results are scored on the phone). The comparison of a lost or a drawn challenge: the same screen with the verdict of 6.2 or 6.3. Ghosts and emotes on results: V1 (CHL-04, CHL-06).' };
const R = [
  { id: '6.1', machine: { result: ['won'] }, title: 'Won', variants: 'L D HC AX', screen: (ctx) => res(ctx, verdict(ctx, 'You won', 'positive', null, 'You won against Amira', '1,020 points to 860', 'See the comparison')),
    desc: 'Quinn played Amira’s challenge and finished second, so the verdict is known at once. A win counts toward the challenge badge (BDG-01).',
    notes: { 'Reading order': ['“You won. You won against Amira”, heading, then “1,020 points to 860”', '“See the comparison”, button', 'The results as DS-04 17.1', '“Next quiz”, button (pinned)'], ...N, 'Taps': '1 to the comparison.', 'Copy forms': '“1,020 points to 860”: Intl number formatting (L10N-09).' } },
  { id: '6.2', machine: { result: ['lost'] }, title: 'Lost', variants: 'L D HC', screen: (ctx) => res(ctx, verdict(ctx, 'You lost', 'outline', 'flag', 'Amira won', 'Amira: 1,110 points. You: 1,020.', 'See the comparison')),
    desc: 'A loss is a fact, never blame: who won and both scores.',
    notes: { 'Reading order': ['“You lost. Amira won”, heading, then the scores', '“See the comparison”, button', 'The results', '“Next quiz”'], ...N, 'Taps': '1.', 'Copy forms': 'As 6.1.' } },
  { id: '6.3', machine: { result: ['draw'] }, title: 'Draw', variants: 'L D HC', screen: (ctx) => res(ctx, verdict(ctx, 'Draw', 'outline', 'equals', 'A draw with Amira', 'You both scored 940 points.', 'See the comparison')),
    desc: 'Equal points (ADR 0117, q2). A draw does not count toward the challenge badge (BDG-01).',
    notes: { 'Reading order': ['“Draw. A draw with Amira”, heading, then the line', '“See the comparison”, button', 'The results', '“Next quiz”'], ...N, 'Taps': '1.', 'Copy forms': '“940 points”: Intl plural and number rules.' } },
  { id: '6.4', machine: { result: ['waiting'] }, title: 'The sender’s result, waiting', variants: 'L D', screen: (ctx) => res(ctx, verdict(ctx, 'Waiting', 'neutral', 'clock', 'Waiting for someone to accept', 'We’ll tell you when they’ve played.')),
    desc: 'Quinn played first and sent the challenge (board 4). No verdict yet; the Challenges notification (NTF-02) says when someone has played.',
    notes: { 'Reading order': ['“Waiting. Waiting for someone to accept”, heading, then the line', 'The results', '“Next quiz”'], ...N, 'Taps': '0 here.', 'Copy forms': 'No variable.' } },
];
const R2 = [
  { id: '6.5', title: 'The opponent’s result, waiting to sync', variants: 'L D', screen: (ctx) => res(ctx, verdict(ctx, 'Not synced yet', 'neutral', 'cloudUp', 'Who won shows when your result syncs', null), { sync: 'waiting', xp: null }),
    desc: 'Quinn played Amira’s challenge offline (its questions were on the phone, q15). The result is saved in the outbox (RES-05) and the verdict waits for the server. Nothing is guessed on the phone.',
    notes: { 'Reading order': ['“Not synced yet. Who won shows when your result syncs”, heading', 'The results with “Saved on this device. Syncs when you’re back online.”', '“Next quiz”'], ...N, 'Taps': '0.', 'Copy forms': 'No variable.' } },
  { id: '6.6', machine: { result: ['won'] }, title: 'The comparison', variants: 'L D HC AX', screen: (ctx) => comparison(ctx),
    desc: 'Score, time and each question for both players (CHL-01). The list scrolls; Challenge back is pinned (Rematch for the player who sent the first challenge, q14). More options holds Report and Block (board 7, board 8).',
    notes: { 'Reading order': ['“Back”, button; “More options”, button', '“You won. You won against Amira”, heading, then the line', 'The table: points, correct and time for you and Amira', '“Your results: correct, correct, incorrect…”, then Amira’s', 'Each question: “1. Capital of Australia. You: correct, 4 s. Amira: correct, 6 s.”', '“Challenge back”, button'], ...N, 'Taps': '1 to challenge back.', 'Copy forms': '“6 of 8”, “1 min 40 s”, “4 s”: Intl plural and duration formatting (L10N-09).' } },
  { id: '6.7', machine: { result: ['expiredNone'] }, title: 'Expired, with no opponent result', variants: 'L D', screen: (ctx) => comparison(ctx, { opp: false }),
    desc: 'Quinn’s challenge ended before anyone accepted (q1). Only Quinn’s side shows; Start a new challenge opens the send sheet (board 4) for the same quiz.',
    notes: { 'Reading order': ['“Back”, button', '“Expired. No one accepted”, heading, then the line', 'Your points, correct and time', 'Your results', 'Each question, yours only', '“Start a new challenge”, button'], ...N, 'Taps': '1, then the send sheet.', 'Copy forms': '“open for 3 days” follows the tunable expiry.' } },
];
parts(B, [R, R2]);
