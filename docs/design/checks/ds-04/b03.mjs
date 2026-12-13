import { board, offlineBanner } from './lib.mjs';
import { screen, dailyCard, button, sectionTitle, daily5, goal, ann, toastLayer, LEGEND_FORMS } from './g-today.mjs';

const HELD = 'Your rank shows when this result syncs.';
const rest = (ctx, n) => [sectionTitle(ctx, 'More for today'), daily5(ctx, n), goal(ctx, n && n + 1, 22)];
const lit = { lit: true };
const done = (ctx) => screen(ctx, lit, [ann(ctx, 4, dailyCard(ctx, 'completed', { an: [0, 5, 6] })), ...rest(ctx, 7)]);
const waiting = (ctx) => screen(ctx, lit, [ann(ctx, 5, dailyCard(ctx, 'completed', { an: [0, 6, 7], rank: HELD, rankIcon: 'clock', sync: 'Saved on this device. Syncs when you’re back online.' })), ...rest(ctx)], { banner: ann(ctx, 4, offlineBanner(ctx)) });
const arrived = (ctx) => screen(ctx, lit, [ann(ctx, 4, dailyCard(ctx, 'completed', { an: [0, 5, 6] })), ...rest(ctx)], { layer: toastLayer(ctx, 'Back online. Your results are synced.', { icon: 'check' }) });
const failed = (ctx) => screen(ctx, lit, [ann(ctx, 4, dailyCard(ctx, 'completed', { an: [0, 6, 7], rank: HELD, rankIcon: 'clock', sync: 'Couldn’t sync yet. We’ll keep trying.', syncIcon: 'alert', extra: [ann(ctx, 5, button(ctx, 'Try now', { variant: 'tertiary', start: true, color: ctx.cat('science', 'onFill') }))] })), ...rest(ctx)]);
const corrected = (ctx) => screen(ctx, { lit: true, streak: 11 }, [ann(ctx, 4, dailyCard(ctx, 'completed', { an: [0, 5, 6], streak: '11 days in a row', sync: 'Your streak is 11 days. It was updated when this result synced.', syncIcon: 'check' })), ...rest(ctx)]);

const same = { 'Haptics and sound': 'As 3.1.', 'Reduce Motion': 'As 3.1.', 'Reach and targets': 'As 3.1.' };
board({ n: 3, file: 'ds04-03-today-completed.dc.html', title: 'Today: daily completed', short: 'Today', reqs: '§9.1, DLY-04 (completed), DLY-05, DLY-06, RES-05, OFF-03, OFF-06, STK-02, XP-03, A11Y-01, A11Y-03, A11Y-05',
  intro: 'The third DLY-04 card state: the score, the result grid, the streak and the rank. It shows in the visit that finished the daily; from the next visit that day the card is the compact countdown of board 4 (PM ruling, plan question 1). “Share result” is Today’s one primary. A result that has not reached the server yet says so in one quiet line and never blocks sharing or review (RES-05).',
  notDrawn: 'Friends’ results on the card: V1 (DLY-04). Loading, slow and error of Today itself: board 5. Empty: n/a, the state exists only after a finished daily. The share step: board 19. Review answers: board 18.',
  rows: [
    { id: '3.1', title: 'Completed, in the visit that finished it', variants: 'L D HC AX', screen: done,
      desc: 'The player comes back from the results screen. The card holds 6 of 8, the grid in the order played (no question or answer text: nothing here spoils the quiz), the streak after today’s session and the percentile (DLY-06). The streak chip is now the solid flame. The goal ring shows the 22 XP this daily earned (10 for the session, 2 for each of 6 correct answers; XP-01).',
      notes: {
        'Reading order': ['“Today”, heading; then “Sunday, December 13”', '“Streak: 12 days. Played today.”, button', '“Profile”, button', '“6 of 8 correct. Done for today. 6 correct, 2 incorrect. 12 days in a row. Better than 72% of players today.”, one item in the group “Today’s quiz”', '“Share result”, button', '“Review answers”, button', '“More for today”, heading; “Play Daily 5. 5 questions picked for you, about 1 minute.”, button', '“Daily goal. 22 of 50 XP today.”, button; hint “Opens the goal choices”', 'Tabs: Today (selected), Explore, Compete, Profile'],
        'Role, label, state': 'The card is a group with three stops: its text as one item, then its two buttons. The grid is hidden; the label carries its meaning in words. Correct is a filled cell with a tick and incorrect an outlined cell with a cross (A11Y-05).',
        'Focus and announcements': 'Returning from results, focus goes to the card and its title is read: “6 of 8 correct. Done for today.”',
        'Haptics and sound': 'Share result: tap. Review answers and the module cards: selection. No sound. No celebration here: it played on the results screen (design standards 3.4).',
        'Motion': 'Trigger: Today is shown again after the results. The card’s content cross-fades from its earlier state (opacity, base). The ring’s number and line fade to the new value (opacity, fast); the arc never grows. Press: scale 0.98 (instant, snappy) plus a 12% veil.',
        'Reduce Motion': 'One fade of 150 ms; press shows the veil alone.',
        'Taps': '1 to the share step (board 19). 1 to Review answers (board 18). 1 to Daily 5.',
        'Reach and targets': 'Share result 332 × 56; Review answers 48 high, start-aligned, 8 dp under it. At the largest size the buttons sit directly under the score and the lines follow.',
        'Copy forms': '“6 of 8 correct” / “1 of 8 correct” / “0 of 8 correct”; “Better than 72% of players today” (Intl percent); “22 of 50 XP today”. ' + LEGEND_FORMS,
        'Tokens and components': 'DailyCard completed (10.1): type display for the score, the cells, callout lines with flame and trophy icons; Button on paper, Button tertiary in onFill; StreakFlame inline lit (12.1); DailyGoalRing (12.4).',
      } },
    { id: '3.2', title: 'Result waiting to sync, rank held', variants: 'L D', screen: waiting,
      desc: 'The daily was finished offline, or the send has not finished. The result sits in the outbox (OFF-03). The rank needs the server, so its line keeps its place and says so in words (map decision D8): never a spinner without end and never “0%”. Share result and Review answers work as always.',
      notes: {
        'Reading order': ['Header, as 3.1', '“You’re offline. Today’s quizzes are on this phone.”, status, one stop', 'The card’s text, one item: “6 of 8 correct. Done for today. 6 correct, 2 incorrect. 12 days in a row. Your rank shows when this result syncs. Saved on this device. Syncs when you’re back online.”', '“Share result”, button', '“Review answers”, button', 'Daily 5; the daily goal', 'Tabs'],
        'Role, label, state': 'The banner is a status, not a control, and cannot be dismissed while offline (13.5). The sync line is text inside the card’s one item. The streak and the XP are the device’s optimistic values (STK-02, XP-04).',
        'Focus and announcements': 'The banner is announced once, politely, when it appears. Nothing else is announced.',
        ...same,
        'Motion': 'Trigger: the device goes offline. The banner grows in under the header and pushes the content down (scaleY of a clipping layer and opacity, base).',
        'Taps': 'As 3.1: nothing waits on the network.',
        'Tokens and components': 'As 3.1, plus OfflineBanner (13.5) and the pending mark (13.6): the cloud icon plus words, footnote, in the paper’s onFill.',
      } },
    { id: '3.3', title: 'Synced: the rank arrives', variants: 'L D', screen: arrived,
      desc: 'The connection is back and the outbox is empty. The banner leaves at once, the sync line fades out and the rank fades into the line that held its place, so nothing on the card moves. One toast confirms it, 8 dp above the tab bar, for 4 s.',
      notes: {
        'Reading order': ['Header, as 3.1', 'The card’s text, one item, now ending “Better than 72% of players today.”', '“Share result”, button', '“Review answers”, button', 'Daily 5; the daily goal', '“Back online. Your results are synced.”, status', 'Tabs'],
        'Role, label, state': 'The toast is a status; focus does not move to it. It has no action, so nothing is lost when it leaves.',
        'Focus and announcements': 'Announced politely, once each: “Better than 72% of players today”, then “Back online. Your results are synced.” Focus stays where it was.',
        ...same,
        'Motion': 'Trigger: the outbox empties. The sync line fades out and the rank fades in (opacity, fast); the row keeps its height. The toast rises 16 dp and fades in (transform and opacity, base, gentle) and fades out (fast).',
        'Reduce Motion': 'Fades of 150 ms; the toast does not rise.',
        'Taps': 'As 3.1.',
        'Tokens and components': 'As 3.1, plus Toast (13.4): toast.bg, toast.text, radius lg. With a screen reader on or at an accessibility text size the toast stays until dismissed.',
      } },
    { id: '3.4', title: 'Couldn’t sync yet', variants: 'L D', screen: failed,
      desc: 'Three sends have failed while the device is online. The mark says so and offers “Try now”; the outbox keeps retrying on its own with backoff (OFF-03). The result is safe on the device, and the line says what is true without alarm. “Try now” is a tertiary: Share result stays the one primary.',
      notes: {
        'Reading order': ['Header, as 3.1', 'The card’s text, one item, ending “Your rank shows when this result syncs. Couldn’t sync yet. We’ll keep trying.”', '“Try now”, button', '“Share result”, button', '“Review answers”, button', 'Daily 5; the daily goal', 'Tabs'],
        'Role, label, state': 'While sending, the button reads “Try now, busy” and keeps focus. A second tap while busy does nothing (duplicate and retry).',
        'Focus and announcements': 'When the send succeeds, focus moves from Try now to the card’s text and the rank is announced as in 3.3.',
        'Haptics and sound': 'Try now: selection. No error haptic: nothing the player did went wrong.',
        'Motion': 'Trigger: a tap on “Try now”, or the outbox’s own retry. While sending, the mark turns once per 1000 ms (motion.spin; rotation). Success: as 3.3.',
        'Reduce Motion': 'The mark does not turn: its opacity goes from 1 to 0.6 and back once per 1000 ms.',
        'Taps': '1 to retry.',
        'Reach and targets': 'Try now 48 high, start-aligned, 8 dp above Share result.',
        'Tokens and components': 'As 3.2; the alert icon plus words replace the cloud (13.6).',
      } },
    { id: '3.5', title: 'Streak corrected after validation', variants: 'L D', screen: corrected,
      desc: 'The server’s validation gave a different streak from the one the device showed (STK-02). XP settles without comment; a changed streak gets one plain line on the card, with no alert and no blame (PM ruling, plan question 6). The chip and the card show the server’s number. The line stays for this visit to Today and is gone on the next.',
      notes: {
        'Reading order': ['“Today”, heading; the date', '“Streak: 11 days. Played today.”, button', '“Profile”, button', 'The card’s text, one item, ending “11 days in a row. Better than 72% of players today. Your streak is 11 days. It was updated when this result synced.”', '“Share result”, button', '“Review answers”, button', 'Daily 5; the daily goal', 'Tabs'],
        'Role, label, state': 'The line is text in the card’s one item. It states the fact and its cause; it does not say the player lost anything (spec §5 principle 5).',
        'Focus and announcements': 'Announced politely, once: “Your streak is 11 days. It was updated when this result synced.” Focus stays where it was.',
        ...same,
        'Motion': 'Trigger: the server’s streak arrives and differs. The streak number and the line cross-fade (opacity, fast).',
        'Taps': 'None: the line is not a control. The streak chip opens the streak detail (DS-06).',
        'Copy forms': '“Your streak is 11 days.” / “Your streak is 1 day.” / “Your streak is 0 days.”',
        'Tokens and components': 'As 3.1; the line is footnote in the paper’s onFill with the check icon.',
      } },
  ] });
