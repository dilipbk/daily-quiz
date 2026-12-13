import { board } from './lib.mjs';
import { leave } from './g-frame.mjs';

const T = { secs: 12, frac: 0.6 };
const NOTES = { 'Role, label, state': 'The platform’s alert (Material; 16.8), unstyled. Neither button is destructive: nothing is lost, so “Leave quiz” is not red. The cover behind it is not reachable while the alert is open.',
  'Focus and announcements': 'The alert takes focus and its title and message are read. Focus starts on “Keep playing”, the safe choice. After “Keep playing” the cover lifts and focus returns to the question text; after “Leave quiz” focus goes to the card that opened the session (board 7, row 7.8).',
  'Haptics and sound': 'Leave quiz in the header: selection. The alert’s buttons: the platform’s own. No sound.',
  'Motion': 'Trigger: Leave quiz, Android back or Esc. The pause cover is set in the same frame (no tween), then the platform’s alert scales and fades in over its scrim. Trigger: “Keep playing”. The alert leaves the platform’s way, the cover fades out (opacity, base) and the timer starts when the fade ends.',
  'Reduce Motion': 'The platform’s own for the alert (Android “Remove animations” cuts it). The cover leaves with a fade of 150 ms.',
  'Taps': '2 to leave (Leave quiz, then “Leave quiz”). 1 to go on playing; the scrim and Android back do the same as “Keep playing”.',
  'Reach and targets': 'Android text buttons 48 dp high, the platform’s own spacing (rule 1.10). At the largest size they stack, end-aligned, “Leave quiz” above “Keep playing” (16.8).' };

board({ n: 15, file: 'ds04-15-exit.dc.html', title: 'Exit: Leave quiz', short: 'Exit', reqs: 'PLAY-07, §10.2 (QUIT_REQUESTED, abandoned), §10.3, §10.6, §9.2 (Esc), DLY-04, CHL-03, DLY-03, A11Y-01, A11Y-03, A11Y-11',
  intro: 'Leaving mid-quiz asks first (PLAY-07). The confirmation is the platform’s alert, and it pauses the session exactly as the background does: the question is covered, the clock stops and the pause time is logged (PM ruling, plan question 4). So the alert always sits over the pause cover of board 14. Leave quiz in the header, Android back and the Esc key on a hardware keyboard (§9.2) all open the same alert. Its message says what happens to the answers, per kind of session; in every MVP session they are kept (PLAY-07), so the confirming button is not destructive.',
  notDrawn: 'Loading, empty, error, offline and slow: n/a, the alert reads nothing from the network; offline it is the same. High contrast: the alert is the platform’s and takes the system’s own contrast; it carries no category, correct or incorrect colour (rule 1.2). Where the player lands after leaving: board 7, row 7.8. Leaving from <code>loading</code> or <code>error</code> needs no alert (board 7). Tier A (V2) keeps no progress and gets its own message with that tier.',
  rows: [
    { id: '15.1', title: 'Leaving the Global Daily', variants: 'L D AX', screen: (ctx) => leave(ctx, 2, 'Your answers are saved. You can continue this quiz until midnight.', { timer: T }),
      desc: 'The daily can be resumed until the end of its date (DLY-04, §10.6). “Midnight” is the player’s local midnight (DLY-02). A daily still on screen at 00:00 may be played to its end, but once left it cannot be resumed (owner ruling 2026-12-13, plan question 14): from 00:00 the message reads “This quiz closed at midnight. If you leave now, you can’t continue it.”, and that case alone makes “Leave quiz” destructive. Which date is credited is BE-06’s.',
      notes: { 'Reading order': ['“Leave quiz?”, alert title', '“Your answers are saved. You can continue this quiz until midnight.”', '“Keep playing”, button', '“Leave quiz”, button (at the largest size the stack puts “Leave quiz” first, and it is read first)'], ...NOTES,
        'Copy forms': 'No count. “until midnight” is fixed wording, not a formatted time, so it holds in every locale and on 23- and 25-hour days.',
        'Tokens and components': 'Native alert (16.8): surface.raised, text.primary, text.secondary; the system’s scrim. Behind it: the pause cover (board 14).' } },
    { id: '15.4', title: 'Leaving the Global Daily after 00:00', variants: 'L D AX', screen: (ctx) => leave(ctx, 5, 'This quiz closed at midnight. If you leave now, you can’t continue it.', { timer: T, destructive: true }),
      desc: 'Experience map 2, “a daily left unfinished at midnight”. The daily was still on screen at 00:00: it may be played to its end, but once left it cannot be resumed (owner ruling 2026-12-13, plan question 14). The message says so before the player decides, and this case alone makes “Leave quiz” destructive: the word is in the error colour, and its position and order do not change. “Keep playing” is still the safe choice and takes focus. After leaving, Today shows the new date’s card (2.4).',
      notes: { 'Reading order': ['“Leave quiz?”, alert title', '“This quiz closed at midnight. If you leave now, you can’t continue it.”', '“Keep playing”, button', '“Leave quiz”, button'], ...NOTES,
        'Role, label, state': 'The platform’s alert (Material; 16.8). “Leave quiz” is the destructive action here: error colour on the label, and the words say what is lost (A11Y-05: not colour alone). The cover behind it is not reachable while the alert is open.',
        'Copy forms': 'No count. “at midnight” is fixed wording, not a formatted time.',
        'Tokens and components': 'Native alert (16.8): surface.raised, text.primary, text.secondary, error on the destructive label; the system’s scrim. Behind it: the pause cover (board 14).' } },
    { id: '15.2', title: 'Leaving another session that can be resumed: a challenge', variants: 'L D', screen: (ctx) => leave(ctx, 1, 'Your answers are saved. You can continue until this challenge ends in 2 days.', { timer: T, marks: ['c', 'now', 'up', 'up', 'up'], points: 135, line: 'You’re on question 2 of 5.' }),
      desc: 'A challenge can be resumed until its <code>expiresAt</code> (CHL-03, PLAY-07); it waits under “Your turn” on Today with its card in progress. A quiz from Explore uses the same alert with “You can continue it from Today.” as its second sentence (§9.1 item 6). The challenge’s own flow is DS-07’s; this row fixes only the alert.',
      notes: { 'Reading order': ['“Leave quiz?”, alert title', '“Your answers are saved. You can continue until this challenge ends in 2 days.”', '“Keep playing”, button', '“Leave quiz”, button'], ...NOTES,
        'Copy forms': '“ends in 2 days” / “ends in 1 day” / “ends today” (Intl plural rules and relative time, L10N-09).',
        'Tokens and components': 'As 15.1.' } },
    { id: '15.3', title: 'Leaving a practice replay', variants: 'L D', screen: (ctx) => leave(ctx, 2, 'Your practice answers are saved. Practice doesn’t change today’s score or your streak.', { timer: null }),
      desc: 'A replay of today’s quiz for practice (DLY-03) earns no XP and changes no score, and the alert says so, so nobody stays in a quiz out of worry. Its progress is kept as for any session that is not Tier A (PLAY-07, §10.6). Drawn with the Untimed setting: the cover has no ring.',
      notes: { 'Reading order': ['“Leave quiz?”, alert title', '“Your practice answers are saved. Practice doesn’t change today’s score or your streak.”', '“Keep playing”, button', '“Leave quiz”, button'], ...NOTES,
        'Tokens and components': 'As 15.1.' } },
  ] });
