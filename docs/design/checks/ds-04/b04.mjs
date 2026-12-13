import { board } from './lib.mjs';
import { screen, dailyCard, sectionTitle, turn, turnPrimary, daily5, goal, ann, LEGEND_FORMS } from './g-today.mjs';

const lit = { lit: true };
const unlock = (ctx) => screen(ctx, lit, [sectionTitle(ctx, 'Your turn'), turnPrimary(ctx, [4, 5]), ann(ctx, 6, dailyCard(ctx, 'unlock', { an: [0, 7] })), sectionTitle(ctx, 'More for today'), daily5(ctx, 8), goal(ctx, 9, 22)]);
const lastMinute = (ctx) => screen(ctx, lit, [ann(ctx, 4, dailyCard(ctx, 'unlock', { an: [0, 5], countdown: 'Less than 1&nbsp;min' })), sectionTitle(ctx, 'More for today'), daily5(ctx, 6), goal(ctx, 7, 22)]);
const midnight = (ctx) => screen(ctx, { date: 'Monday, December 14' }, [sectionTitle(ctx, 'Your turn'), turn(ctx, 4), ann(ctx, 5, dailyCard(ctx, 'available', { an: [0, 6], dom: 'history', subject: 'History and 4 more subjects' })), sectionTitle(ctx, 'More for today'), daily5(ctx, 7), goal(ctx, 8, 0)]);

board({ n: 4, file: 'ds04-04-today-next-unlock.dc.html', title: 'Today: next unlock', short: 'Today', reqs: '§9.1, DLY-04 (next unlock), DLY-02, STK-03, A11Y-01, A11Y-03, A11Y-07',
  intro: 'The fourth DLY-04 card state. From the next visit after the daily was finished, the card is compact: the countdown to the next quiz, today’s score and the streak (PM ruling, plan question 1). It has nothing to play, so it gives up Today’s primary: the first playable card takes it, “Your turn” first, above the card as §9.1 orders it, then a session to continue (DS-03 10.1). At 00:00 in the player’s time zone the card becomes available in place (DLY-02).',
  notDrawn: 'Loading, slow, error and offline: board 5 (the countdown needs no network: it runs on the device’s clock). Empty: n/a. A Global Daily still open in a session at 00:00 is the session’s case (owner ruling 2026-12-13, plan question 14): it may be played to its end, and Today shows the new date’s card on return.',
  rows: [
    { id: '4.1', title: 'Default: the countdown, and the primary moves down', variants: 'L D HC AX', screen: unlock,
      desc: 'The countdown reads “7 hr, 42 min” (Intl.DurationFormat, short) and updates each minute, so nothing ticks. “See today’s result” is a tertiary that opens the results of the finished daily. The challenge waiting in “Your turn” carries the primary, “Play Sam’s challenge”, as a full-width button inside its card. Its top sits at 260 of 915 dp (§9.1 fixes Today’s order, so rule 1.6’s lower-half default does not apply). At the largest text its top is at 769 of 915 dp and its lower edge passes the first screen by 16 dp.',
      notes: {
        'Reading order': ['“Today”, heading; then “Sunday, December 13”', '“Streak: 13 days. Played today.”, button', '“Profile”, button', '“Your turn”, heading; “Sam challenged you. History, 5 questions, ends in 2 days.”, one item in the group “Your turn”', '“Play Sam’s challenge”, button', '“Next quiz in 7 hours, 42 minutes. Today: 6 of 8 correct. 13 days in a row.”, one item in the group “Today’s quiz”', '“See today’s result”, button', '“More for today”, heading; “Play Daily 5. 5 questions picked for you, about 1 minute.”, button', '“Daily goal. 22 of 50 XP today.”, button; hint “Opens the goal choices”', 'Tabs: Today (selected), Explore, Compete, Profile'],
        'Role, label, state': 'The countdown is text, not a timer role: it is not announced as it changes. The sleeping mascot is hidden. The challenge card is a group with two stops here (text, then button), because it holds the primary; where it is secondary (boards 1 and 2) it is one button.',
        'Focus and announcements': 'On arrival focus starts on the heading. The countdown changing is not announced.',
        'Haptics and sound': 'Play Sam’s challenge: tap. See today’s result and the module cards: selection. No sound.',
        'Motion': 'Trigger: the minute changes. The countdown’s digits change without animation, once a minute. Press: scale 0.98 (instant, snappy) plus a 12% veil. Nothing loops: the sleeping mascot is a still image at MVP (rule 3.6).',
        'Reduce Motion': 'Press shows the veil alone.',
        'Taps': '1 to the challenge. 1 to today’s result. 1 to Daily 5.',
        'Reach and targets': 'Play Sam’s challenge 348 × 56. See today’s result 48 high, start-aligned. Module cards at least 72 high, 8 dp apart. At the largest size the challenge’s button stays directly under its title.',
        'Copy forms': '“7 hr, 42 min” / “1 hr, 1 min” / “42 min” / “1 min”; read as “7 hours, 42 minutes” / “1 hour, 1 minute”. “Today: 6 of 8 correct”. ' + LEGEND_FORMS,
        'Time zone and DST': 'The countdown is the real time left until local 00:00, taken from the instant, so a 23-hour day shows an hour less and a 25-hour day an hour more; it never jumps at the change. If the device moves to another zone, the card follows the device’s date: the countdown is recomputed, and if the new date has an unplayed daily the card becomes available.',
        'Tokens and components': 'DailyCard next unlock (10.1 compact): category.science.fill and onFill, radius cutPaperM, title1 with tabular figures, Mascot sleeping (56); Button tertiary in onFill; ChallengeCard “your turn” with Button primary L (a stand-in; DS-07’s); module cards as board 1.',
      } },
    { id: '4.2', title: 'The last minute before 00:00', variants: 'L D', screen: lastMinute,
      desc: 'Under one minute the countdown stops counting: it reads “Less than 1 min” and makes no show of the seconds (no urgency; spec §5 principle 5). Here nothing waits in “Your turn” and no session was left, so the module collapses and Today has no primary: Daily 5 keeps its own secondary play mark, as on every board.',
      notes: {
        'Reading order': ['Header, as 4.1', '“Next quiz in less than 1 minute. Today: 6 of 8 correct. 13 days in a row.”, one item', '“See today’s result”, button', '“More for today”, heading; “Play Daily 5…”, button', '“Daily goal. 22 of 50 XP today.”, button', 'Tabs'],
        'Role, label, state': 'As 4.1.',
        'Focus and announcements': 'As 4.1.',
        'Haptics and sound': 'As 4.1.',
        'Motion': 'As 4.1.',
        'Reduce Motion': 'As 4.1.',
        'Taps': '1 to Daily 5. 1 to today’s result.',
        'Reach and targets': 'As 4.1.',
        'Copy forms': '“Less than 1 min”, read “less than 1 minute”.',
        'Tokens and components': 'As 4.1, without ChallengeCard.',
      } },
    { id: '4.3', title: '00:00 arrives while Today is open', variants: 'L D', screen: midnight,
      desc: 'At 00:00 local time the new date’s daily unlocks (DLY-02) and Today changes in place: the header’s date, the card (available, on the new quiz’s first subject), the streak chip (an outline again: not played yet today; the count is kept) and the goal ring (0 of 50). The daily card takes the primary back and the challenge returns to a secondary card. If a finger is down when the change is due, it waits until the press ends, so a tap never lands on a control that has just moved.',
      notes: {
        'Reading order': ['“Today”, heading; then “Monday, December 14”', '“Streak: 13 days. Not played yet today.”, button', '“Profile”, button', '“Your turn”, heading; “Play Sam’s challenge. History, 5 questions, ends in 2 days.”, button', '“Today’s quiz. History and 4 more subjects. 8 questions, about 2 minutes.”, one item', '“Play today’s quiz”, button', '“More for today”, heading; “Play Daily 5…”, button', '“Daily goal. 0 of 50 XP today.”, button', 'Tabs'],
        'Role, label, state': 'As board 1, row 1.1.',
        'Focus and announcements': 'Announced politely, once: “Today’s quiz is ready.” Focus stays where it was; if it was on “See today’s result”, which is gone, it moves to the daily card’s text.',
        'Haptics and sound': 'None for the change. Play today’s quiz: tap.',
        'Motion': 'Trigger: the device clock reaches 00:00 local time. The card’s content and the header’s date cross-fade (opacity, base); the card grows to its full height and the modules below move down with it (transform, base, gentle).',
        'Reduce Motion': 'One fade of 150 ms; the modules change place without moving.',
        'Taps': '1 to the first question of the new daily.',
        'Reach and targets': 'As board 1, row 1.1.',
        'Copy forms': 'The date through Intl.DateTimeFormat (weekday, month, day). ' + LEGEND_FORMS,
        'Time zone and DST': 'The change fires at the device’s local 00:00. The streak is credited by the local date at the instant a session completes (STK-03), so a quiz finished at 00:00:01 counts for December 14.',
        'Tokens and components': 'As board 1, row 1.1; the new daily leads with History (category.history.fill and onFill).',
      } },
  ] });
