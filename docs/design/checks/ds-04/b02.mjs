import { board, RESULT } from './lib.mjs';
import { screen, scrolling, dailyCard, sectionTitle, turn, daily5, goal, cont, ann, LEGEND_FORMS } from './g-today.mjs';

const done = RESULT.slice(0, 2);
const plain = (ctx) => screen(ctx, {}, [ann(ctx, 4, dailyCard(ctx, 'progress', { done, an: [0, 5] })), sectionTitle(ctx, 'More for today'), daily5(ctx, 6), goal(ctx, 7, 0)]);
const dense = (ctx) => scrolling(ctx, {}, [sectionTitle(ctx, 'Your turn'), turn(ctx, 4), ann(ctx, 5, dailyCard(ctx, 'progress', { done, an: [0, 6] })), sectionTitle(ctx, 'More for today'), daily5(ctx, 7), goal(ctx, 8, 0), sectionTitle(ctx, 'Pick up where you left off'), cont(ctx, 9)]);
const denseEnd = (ctx) => scrolling(ctx, { an: 0 }, [`<div style="display: flex; flex-direction: column; gap: 12px; margin-top: -250px">${[sectionTitle(ctx, 'Your turn'), turn(ctx, 1), dailyCard(ctx, 'progress', { done }), sectionTitle(ctx, 'More for today'), daily5(ctx, 2), goal(ctx, 3, 0), sectionTitle(ctx, 'Pick up where you left off'), cont(ctx, 4)].join('')}</div>`]);

board({ n: 2, file: 'ds04-02-today-in-progress.dc.html', title: 'Today: daily in progress', short: 'Today', reqs: '§9.1 (items 2, 3, 6), DLY-04 (in progress), §10.6, PLAY-07, A11Y-01, A11Y-03, A11Y-07',
  intro: 'The second DLY-04 card state. A Global Daily the player left keeps its answers and offers “Continue quiz” until the end of the daily’s date in the player’s own time zone (§10.6). “Continue quiz” is Today’s one primary. A session of any other source that was left shows once, in its own module at the end of Today (§9.1 item 6); the daily and a challenge are never repeated there.',
  notDrawn: 'Loading, slow, error and offline: board 5. The session’s own <code>abandoned</code> landing is drawn on board 7 and is this screen. Empty: n/a, this state exists only once a daily was started.',
  rows: [
    { id: '2.1', title: 'Daily in progress', variants: 'L D', screen: plain,
      desc: 'The player left the Global Daily on question 3. The card shows the answers so far as cells (filled with a tick, outlined with a cross: shape, not colour alone), the count, and when the offer ends. Taps from launch back into the quiz: 1. Continue quiz opens the session on the pause overlay (board 14), and the time away counts as pause time (§10.3).',
      notes: {
        'Reading order': ['“Today”, heading; then “Sunday, December 13”', '“Streak: 12 days. Not played yet today.”, button', '“Profile”, button', '“In progress. Question 3 of 8. Open until midnight. Your answers are saved. 2 of 8 answered: 2 correct, 0 incorrect.”, one item in the group “Today’s quiz”', '“Continue quiz”, button', '“More for today”, heading; “Play Daily 5. 5 questions picked for you, about 1 minute.”, button', '“Daily goal. 0 of 50 XP today.”, button; hint “Opens the goal choices”', 'Tabs: Today (selected), Explore, Compete, Profile'],
        'Role, label, state': 'The daily card is a group with two stops: its text as one item, then its button. The cells are hidden; their meaning is in the label (“2 correct, 0 incorrect”). The streak chip stays an outline flame: a daily that is not finished does not qualify (STK-01).',
        'Focus and announcements': 'Returning from the session, focus goes to the daily card and its new title is read: “In progress. Question 3 of 8.”',
        'Haptics and sound': 'Continue quiz: tap. Module cards: selection. No sound.',
        'Motion': 'Trigger: Today is shown again after the session. The card’s content cross-fades from available to in progress (opacity, base). Press: scale 0.98 (instant, snappy) plus a 12% veil of the control’s own ink.',
        'Reduce Motion': 'One fade of 150 ms; press shows the veil alone.',
        'Taps': '1 to the pause overlay of the daily; 2 to the question (Resume quiz).',
        'Reach and targets': 'Continue quiz 332 × 56. Module cards 380 wide, at least 72 high, 8 dp apart. Streak and avatar 48 × 48.',
        'Copy forms': '“Question 3 of 8”; “2 of 8 answered” / “1 of 8 answered”; “2 correct, 0 incorrect” / “1 correct, 1 incorrect”. “Open until midnight” is the end of the daily’s date on the device’s clock (DLY-02). ' + LEGEND_FORMS,
        'Time zone and DST': 'The offer ends at local 00:00, on a 23-hour and a 25-hour day alike. If the device crosses into a zone where the daily’s date is already over, the card moves to the new date’s available state and the old session is gone (ADR 0024).',
        'Concurrent': 'If the daily was finished on another device, the card shows completed as soon as that result syncs, and Continue quiz is gone (PM ruling, plan question 13). Until it syncs, Continue quiz still opens the local session; the server keeps the first finished attempt.',
        'Tokens and components': 'DailyCard in progress (10.1): StatusTag outline in the paper’s onFill, the cells, category.science.fill and onFill, radius cutPaper; Button on paper; module cards as board 1.',
      } },
    { id: '2.2', title: 'The densest Today', variants: 'L D HC AX', screen: dense,
      desc: 'Every MVP module at once: the daily in progress, a challenge waiting, Daily 5, the goal ring and another session left unfinished. Today scrolls; at the default size the last module starts above the tab bar and its lower edge is cut by it, so the page reads as scrollable. The daily card keeps the one primary; every other card is one secondary target.',
      notes: {
        'Reading order': ['“Today”, heading; the date', '“Streak: 12 days. Not played yet today.”, button', '“Profile”, button', '“Your turn”, heading; “Play Sam’s challenge. History, 5 questions, ends in 2 days.”, button', 'The daily card’s text, one item', '“Continue quiz”, button', '“More for today”, heading; “Play Daily 5…”, button', '“Daily goal. 0 of 50 XP today.”, button', '“Pick up where you left off”, heading; “Continue World capitals. Geography, question 4 of 10.”, button', 'Tabs'],
        'Role, label, state': 'As 2.1. The Continue module is one button; its tag “In progress” is part of its label through the word “Continue”. It leaves Today when the session is finished or its expiresAt passes (§10.6).',
        'Focus and announcements': 'As 2.1.',
        'Haptics and sound': 'As 2.1.',
        'Motion': 'As 2.1. Nothing loops (rule 3.6).',
        'Reduce Motion': 'As 2.1.',
        'Taps': '1 to the daily’s pause overlay; 1 to the challenge; 1 to Daily 5; 1 to the other session’s pause overlay.',
        'Reach and targets': 'As 2.1. At the largest size each module card grows with its text and loses its leading art; the primary sits directly under the card’s title, inside the first screen (the dashed line).',
        'Copy forms': '“question 4 of 10”; “ends in 2 days” / “ends in 1 day” / “ends today”. ' + LEGEND_FORMS,
        'Tokens and components': 'As 2.1, plus ChallengeCard “your turn” (a stand-in; its states are DS-07’s) and QuizCard S in progress (10.3) with StatusTag “In progress”.',
      } },
    { id: '2.3', title: 'The densest Today, scrolled to its end', variants: 'L D', screen: denseEnd,
      desc: 'The same screen as 2.2 after a scroll of 250 dp, to show the last module. The header stays; the daily card and its primary have scrolled partly out. The Continue module is the last thing on Today in the MVP (§9.1 item 6; item 7 is V1 and V2).',
      notes: {
        'Reading order': ['“Your turn”, heading; “Play Sam’s challenge…”, button', 'The daily card and “Continue quiz”', '“More for today”, heading; “Play Daily 5…”, button', '“Daily goal. 0 of 50 XP today.”, button', '“Pick up where you left off”, heading; “Continue World capitals. Geography, question 4 of 10.”, button'],
        'Role, label, state': 'As 2.2. The order a screen reader meets is the order of 2.2, whatever is scrolled into view.',
        'Focus and announcements': 'As 2.1.',
        'Haptics and sound': 'As 2.1.',
        'Motion': 'The page scrolls with the platform’s own physics and overscroll; the app adds nothing.',
        'Reduce Motion': 'The platform’s own.',
        'Taps': '1 to the other session’s pause overlay, after one scroll.',
        'Reach and targets': 'As 2.1. The last module clears the tab bar by 16 dp at the end of the scroll.',
        'Tokens and components': 'As 2.2.',
      } },
  ] });
