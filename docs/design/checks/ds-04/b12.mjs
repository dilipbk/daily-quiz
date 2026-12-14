import { board, button } from './lib.mjs';
import { START, MOVED, olist, dragList, hint, verdict, screen, explain, actionsMenu } from './g-ordering.mjs';

const HINT = 'Drag a row, or tap it and then tap its new place.';
const idle = (list) => list.map((l) => [l, 'idle']);
const zone = (ctx, list, h = HINT, an) => hint(ctx, h, an?.[0]) + olist(ctx, list, { an: an?.[1] });
const RIGHT = ['London', 'Rio de Janeiro', 'Tokyo', 'Paris'];
const MARKED = [['London', 'correct'], ['Tokyo', 'incorrect', { right: 3 }], ['Rio de Janeiro', 'incorrect', { right: 2 }], ['Paris', 'correct']];
const SHOWN = [['London', 'correct'], ['Rio de Janeiro', 'revealed'], ['Tokyo', 'revealed'], ['Paris', 'correct']];
const AN = { head: [1, 2, 3, 4], q: 5, pin: 8 };
const still = { secs: 9, frac: 9 / 30 }; // the clock stops at the moment of “Check answer”

const presenting = (ctx) => screen(ctx, { an: AN, zone: zone(ctx, idle(START), HINT, [6, 7]) });
const picked = (ctx) => screen(ctx, { timer: { secs: 19, frac: 19 / 30 }, zone: hint(ctx, HINT) + dragList(ctx, ['Rio de Janeiro'], 'London', ['Paris', 'Tokyo'], { an: 1 }) });
const selected = (ctx) => screen(ctx, { timer: { secs: 15, frac: 15 / 30 }, zone: hint(ctx, 'Now tap the place for Tokyo.', 1) + olist(ctx, [['London', 'idle'], ['Rio de Janeiro', 'idle'], ['Paris', 'idle'], ['Tokyo', 'selected']], { an: 2 }) });
const actions = (ctx) => screen(ctx, { timer: { secs: 15, frac: 15 / 30 }, zone: zone(ctx, [['London', 'idle'], ['Rio de Janeiro', 'idle'], ['Paris', 'focus'], ['Tokyo', 'idle']]), layer: actionsMenu(ctx, 'Paris, 3 of 4', ['Move up', 'Move down']) });
const warning = (ctx) => screen(ctx, { timer: { secs: 4, frac: 4 / 30, state: 'warning' }, zone: zone(ctx, idle(MOVED)) });
const locked = (ctx) => screen(ctx, { timer: still, zone: zone(ctx, MOVED.map((l) => [l, 'locked'])), pinned: button(ctx, 'Check answer', { disabled: true }) });
const reveal = (kind, list, o = {}) => (ctx) => screen(ctx, { timer: kind === 'timeout' ? { secs: 0, state: 'up' } : still, now: kind === 'correct' ? 'c' : 'i', zone: verdict(ctx, kind, 1) + olist(ctx, list, { an: 2, label: o.label }), pinned: button(ctx, 'Check answer', { disabled: true }) });
const explaining = (kind) => (ctx) => screen(ctx, { timer: kind === 'timeout' ? { secs: 0, state: 'up' } : still, now: kind === 'correct' ? 'c' : 'i', zone: explain(ctx, kind, 1), scroll: true, pinned: button(ctx, 'Next question'), an: { pin: 2 } });

const as = (id, over = {}) => ({ 'Reading order': `As ${id}.`, 'Role, label, state': `As ${id}.`, 'Focus and announcements': `As ${id}.`, 'Haptics and sound': `As ${id}.`, 'Motion': `As ${id}.`, 'Reduce Motion': `As ${id}.`, 'Taps': `As ${id}.`, 'Reach and targets': `As ${id}.`, 'Tokens and components': `As ${id}.`, ...over });

const B = { n: 12, short: 'Ordering', reqs: '§10.2 (presenting, locked, revealing, explaining), §7.4 QT ordering, §9.2, §10.3, §10.4, A11Y-01, A11Y-02, A11Y-03, A11Y-05, A11Y-07, A11Y-09' };
const NOT = 'Loading, error, intro, finishing, abandoned and reconnecting do not depend on the question type: board 7. Paused: board 14. Leave quiz: board 15. Untimed, Extended time, a long question, a question with a picture, the last question (“See results”) and auto-advance: drawn once, on board 8, and the same here. Empty: n/a, a session exists only with questions. Offline and slow: n/a while a question is on screen, the quiz is on the phone (board 7 for the start and the end). The row in every state and theme: board 13.';
const RULE = ' <strong>Duplicate taps:</strong> “Check answer” fires once; from that tap the rows and the button ignore input until the next question (the 150 ms lock of §10.4), and “Next question” fires once.';
const rows = [
  { id: '12.1', title: 'presenting: the starting order', variants: 'L D HC AX', machine: { state: 'presenting', type: 'ordering' }, screen: presenting,
    desc: 'Question 5 of the Global Daily. The rows arrive in the order the quiz gives them, never the right one. One line says how to move a row; the list sits at the bottom of the screen, within thumb reach, and “Check answer” is the one primary, pinned (PM ruling, plan question 13: <code>ordering</code> has no single tap, so it has a button). The button is live from the start: checking an untouched order is a wrong answer, not an error. The clock is 30 s for this type (§10.3). The answer zone (hint, list and button) takes about half of the screen here (49%; PM ruling, plan question 12).' + RULE,
    notes: {
      'Reading order': ['“Leave quiz”, button', '“Question 5 of 8. 4 correct, 1 incorrect.”, image', '“Timer, 22 seconds left”, timer', '“402 points”', '“Question 5 of 8. Sports. Put these Summer Olympics in order, earliest first.”, heading', '“Drag a row, or tap it and then tap its new place.”', '“Your order”, list, 4 items: “Rio de Janeiro, 1 of 4”, “Paris, 2 of 4”, “London, 3 of 4”, “Tokyo, 4 of 4”', '“Check answer”, button'],
      'Role, label, state': 'Each row is a list item with the actions “Move up” and “Move down” (12.4). With a screen reader running, the hint reads “Use the actions Move up and Move down to change the order.” The place numbers and grips are hidden. The timer’s value updates once a second for a screen reader (§10.3).',
      'Focus and announcements': 'When the question arrives, focus moves to the question heading (A11Y-02). Nothing is announced.',
      'Haptics and sound': 'Rows: selection on pick up, select and each move. Check answer: tap. Last 3 s: one light haptic and the tick sound per second (§10.3).',
      'Motion': 'A new question: the card and the list fade and rise 8 dp (opacity and transform, base, gentle), within 300 ms (rule 3.5). The timer ring and bar burn down on the UI thread. Rows: board 13.',
      'Reduce Motion': 'The question fades in over 150 ms. The timer shows the seconds as text and the bar steps once a second (A11Y-04; board 16). Rows: board 13.8.',
      'Taps': '1 gesture or 2 taps per row moved; 1 to check. The fewest for this quiz: 2 drags and “Check answer”.',
      'Reach and targets': 'Rows 380 × 64, 8 dp apart; the list ends 12 dp above the pinned bar. Check answer 380 × 56, its top at 823 of 915 dp. Leave quiz 48 × 48. On a 390 × 844 iPhone the button is pinned the same way, above the home indicator.',
      'Copy forms': '“Question 5 of 8”; “22 seconds left” / “1 second left”; “Rio de Janeiro, 1 of 4”. Through Intl (L10N-09).',
      'Tokens and components': 'Session header 9.4 with ProgressSegments 9.3, TimerRing 9.1, TimerBar 9.2; QuestionView 8.3 on category.sports.fill; the screen on category.sports.tint; OrderingRow (board 13); Button L primary (13.1). Hint: callout, text.secondary. Space md between zones.',
    } },
  { id: '12.2', title: 'presenting: a row picked up (drag)', variants: 'L D', machine: { state: 'presenting', type: 'ordering' }, screen: picked,
    desc: 'A long press is not needed: a row lifts as soon as a finger moves on it. London is being carried from place 3 to place 2; the dashed outline shows where it would land, and the rows it passes slide one place to make room. Letting go drops it there. Dragged off the list, the row returns to where it started.',
    notes: as('12.1', {
      'Reading order': ['The list: “Rio de Janeiro, 1 of 4”; “London, 2 of 4, Picked up”; “Paris, 3 of 4”; “Tokyo, 4 of 4”. The dashed place is hidden'],
      'Focus and announcements': 'Nothing is announced during a drag. A drag is not offered while a screen reader runs: the actions of 12.4 take its place.',
      'Haptics and sound': 'Pick up: selection. Each place passed: selection, at most one per 100 ms. Drop: none (the move is seen). No sound.',
      'Motion': 'Pick up: scale 1.02, turn −1°, the float shadow (instant, snappy); the row follows the finger. Rows giving way slide one place (transform, fast). Drop: the row settles (transform, fast, snappy).',
      'Reduce Motion': 'No scale, turn or shadow; the row keeps its 3 dp ink edge and still follows the finger. Rows giving way change place at once (board 13.8).',
      'Taps': '1 gesture.',
      'Tokens and components': 'OrderingRow picked up and drop target (board 13.1): answer.selected.*, border.strong; the float shadow.',
    }) },
  { id: '12.3', title: 'presenting: tap a row, then tap its place', variants: 'L D', machine: { state: 'presenting', type: 'ordering' }, screen: selected,
    desc: 'The same move without a drag (A11Y-09). A tap selects a row: it takes the ink edge and says “Tap a place”, and the hint changes to name it. A tap on any other row puts the selected row in that place and the rows between shift by one. A tap on the selected row again lets it go. Here Tokyo will go to place 3 when the player taps Paris.',
    notes: as('12.1', {
      'Reading order': ['“Now tap the place for Tokyo.”', 'The list: “London, 1 of 4”; “Rio de Janeiro, 2 of 4”; “Paris, 3 of 4”; “Tokyo, 4 of 4, Selected to move”'],
      'Role, label, state': 'The selected row is a list item, selected. The other rows’ hint: “Double tap to put Tokyo here.”',
      'Focus and announcements': 'On select: “Tokyo, selected to move.” On place: “Tokyo, now 3 of 4.” Focus stays on the row that moved.',
      'Haptics and sound': 'Select: selection. Place: selection. No sound.',
      'Motion': 'Select: the ink edge fades in (opacity, fast). Place: the rows slide to their new places (transform, fast).',
      'Reduce Motion': 'The rows change place at once; the moved row fades in over 150 ms.',
      'Taps': '2 per row moved.',
      'Copy forms': '“Now tap the place for {item}.” The item’s text is inserted whole; a long one wraps.',
      'Tokens and components': 'OrderingRow selected to place (board 13.1).',
    }) },
  { id: '12.4', title: 'presenting: “Move up” and “Move down” (screen reader, switch, keyboard)', variants: 'L D', machine: { state: 'presenting', type: 'ordering' }, screen: actions,
    desc: 'Every row carries two accessibility actions, so the order can be set with no drag and no second target (A11Y-09). TalkBack lists them in its own menu (a three-finger tap, or a swipe down then right); VoiceOver offers them one at a time on a swipe up or down, and a double tap performs the one chosen. The menu drawn here is a stand-in for TalkBack’s and is not ours; its real layout is the system’s. With a hardware keyboard the focused row shows the focus ring: Space picks it, arrow up and down move it, Space places it, Enter checks the answer.',
    notes: as('12.1', {
      'Reading order': ['Focus on “Paris, 3 of 4”; the screen reader then says that the row has actions, in its own words (VoiceOver: “Actions available”)', 'The system’s menu: “Move up”, “Move down”'],
      'Role, label, state': 'Actions: “Move up”, “Move down”. The first row has only “Move down”, the last only “Move up”. The actions are removed once “Check answer” is tapped. Each action has a name and a visible-language label, and the row is one accessible element: iOS drops an action that has no label (docs/research/DS-04-screen-reader-custom-actions.md).',
      'Focus and announcements': 'After an action focus stays on the moved row and one line is announced: “Paris, moved down. Now 4 of 4.”',
      'Haptics and sound': 'Each action: selection. No sound.',
      'Motion': 'The two rows trade places (transform, fast).',
      'Reduce Motion': 'They change place at once.',
      'Taps': '1 action per step: 2 actions set this quiz’s order from the start.',
      'Reach and targets': 'The system menu’s rows are the platform’s. The focus ring is 3 dp, 3 dp outside the row.',
      'Tokens and components': 'OrderingRow keyboard focus (board 13.1): focus.ring. The menu is system UI.',
    }) },
  { id: '12.5', title: 'presenting: the last 5 seconds', variants: 'L D', machine: { state: 'presenting', type: 'ordering' }, screen: warning,
    desc: 'The ring and the bar turn to the warning colour, the ring thickens and its number sits on the warning fill: three signals, not colour alone. Nothing else on the screen changes or moves, and no copy hurries the player (principle 5). If the clock reaches 0 the question locks with no answer (12.10).',
    notes: as('12.1', {
      'Reading order': ['“Timer, 4 seconds left”, timer; the rest as 12.1'],
      'Focus and announcements': 'Focus stays where it is. A screen reader hears the timer’s value once a second; “5 seconds left” is announced once, politely.',
      'Haptics and sound': 'One light haptic and the tick sound per second in the last 3 s (§10.3); the tick is paired with the ring’s change (A11Y-13).',
      'Motion': 'As board 8, row 8.2: trigger, 5 s left. The ring’s stroke thickens and takes the warning colour, and the disc pulses once a second (scale and opacity, fast).',
      'Reduce Motion': 'As 8.2: no pulse; the stroke, the colour and the seconds as text carry it.',
      'Tokens and components': 'TimerRing and TimerBar warning (9.1, 9.2): timer.warning, warning.fill, warning.onFill.',
    }) },
  { id: '12.6', title: 'locked: the order is being checked', variants: 'L D', machine: { state: 'locked', type: 'ordering' }, screen: locked,
    desc: 'From the tap on “Check answer” the rows turn to solid ink, as a locked AnswerButton does, and stop moving; the clock stops at 9 s. Grading is on the phone and instant; the state still lasts at least 150 ms (§10.2).' + RULE + ' The button is dimmed, with the dashed edge of a disabled Button, from the tap and through the reveal, as on <code>type_answer</code> (11.4): one behaviour for the two types that have it.',
    notes: as('12.1', {
      'Reading order': ['The list, each row dimmed: “London, 1 of 4”, “Tokyo, 2 of 4”, “Rio de Janeiro, 3 of 4”, “Paris, 4 of 4”', '“Check answer”, button, dimmed'],
      'Role, label, state': 'Rows and button: dimmed (not actionable). The move actions are removed.',
      'Focus and announcements': 'Focus stays on “Check answer”. Nothing is announced.',
      'Haptics and sound': 'tap, from the button. Nothing else.',
      'Motion': 'The rows’ ink fades in (opacity, instant).',
      'Reduce Motion': 'The same fade, 100 ms.',
      'Taps': '0: input is off.',
      'Tokens and components': 'OrderingRow locked (board 13.3): answer.locked.bg, answer.locked.text.',
    }) },
  { id: '12.7', title: 'revealing: correct', variants: 'L D HC AX', machine: { state: 'revealing', type: 'ordering' }, screen: reveal('correct', RIGHT.map((l) => [l, 'correct'])),
    desc: 'The whole order is right: every row takes the success fill and a tick, the word “Correct” stands above the list, the fifth progress segment fills and the points count up from 402 to 548. An ordering question is right or wrong as a whole; there is no part score (spec §7.4 names none). The reveal lasts 500 to 700 ms (§10.4), then the explanation takes the list’s place (12.12). “Check answer” stays in the pinned bar, dimmed, as on <code>type_answer</code> (11.5), so nothing jumps when “Next question” takes its place.',
    notes: as('12.1', {
      'Reading order': ['“Correct”', 'The list: “London, 1 of 4, Correct place” and so on', '“Check answer”, button, dimmed'],
      'Role, label, state': 'Rows dimmed; each label ends with its result. The word, the tick and the colour say the same thing (A11Y-05).',
      'Focus and announcements': 'The result is spoken once, when focus lands on the explanation’s result heading at the end of the reveal (DS-03 14.1): “Correct. London, Rio de Janeiro, Tokyo, Paris.” The word above the list is not a live region, so nothing is said twice.',
      'Haptics and sound': 'correct, haptic and sound, once. The points: none.',
      'Motion': 'The result fills fade in (opacity, fast); each tick scales from 0.6 to 1 (snappy). The points count up (text change over slow). No CelebrationLayer: a right answer is not a named reward (rule 3.4).',
      'Reduce Motion': 'The fills fade in over 150 ms; no scale; the points change at once.',
      'Taps': '0: the reveal ends by itself.',
      'Copy forms': '“548 points” / “1 point”.',
      'Tokens and components': 'OrderingRow correct (board 13.3): answer.correct.*; verdict: success, headline 700; ProgressSegments correct.',
    }) },
  { id: '12.8', title: 'revealing: incorrect, first each row is marked', variants: 'L D HC AX', machine: { state: 'revealing', type: 'ordering' }, screen: reveal('incorrect', MARKED),
    desc: 'The first half of the reveal, about 300 ms: the player’s order stays put and each row says whether it sat in the right place. London and Paris did; Tokyo and Rio de Janeiro did not. No blame copy: the word is “Incorrect”, as on every type.',
    notes: as('12.7', {
      'Reading order': ['“Incorrect”', 'The list: “London, 1 of 4, Correct place”; “Tokyo, 2 of 4, Incorrect place, belongs at 3”; “Rio de Janeiro, 3 of 4, Incorrect place, belongs at 2”; “Paris, 4 of 4, Correct place”'],
      'Focus and announcements': 'Spoken once, when focus lands on the explanation’s result heading: “Incorrect. The order is London, Rio de Janeiro, Tokyo, Paris.”',
      'Haptics and sound': 'wrong, haptic and sound, once.',
      'Copy forms': '“belongs at 3”: the place through Intl number formatting.',
      'Tokens and components': 'OrderingRow correct and incorrect (board 13.3): answer.correct.*, answer.incorrect.*; verdict: error, headline 700; ProgressSegments incorrect.',
    }) },
  { id: '12.9', title: 'revealing: incorrect, then the right order is shown', variants: 'L D HC', machine: { state: 'revealing', type: 'ordering' }, screen: reveal('incorrect', SHOWN, { label: 'The right order' }),
    desc: 'The second half: the two misplaced rows trade places, so the list now reads in the right order, and they take the outline and tick that AnswerButton gives the right option a player did not pick (§10.4: on a wrong answer the correct one is also shown). The rows that were right keep their fill.',
    notes: as('12.7', {
      'Reading order': ['“Incorrect”', '“The right order”, list: “London, 1 of 4, Correct place”; “Rio de Janeiro, 2 of 4, Correct order”; “Tokyo, 3 of 4, Correct order”; “Paris, 4 of 4, Correct place”'],
      'Focus and announcements': 'As 12.8; the move itself is not announced.',
      'Haptics and sound': 'None: wrong has already played.',
      'Motion': 'The misplaced rows slide to their places (transform, base, gentle) and their fill changes to the outline (opacity, fast).',
      'Reduce Motion': 'One 150 ms fade to the right order; nothing slides.',
      'Tokens and components': 'OrderingRow correct and revealed (board 13.3): answer.revealed.*.',
    }) },
  { id: '12.10', title: 'revealing: time ran out', variants: 'L D HC', machine: { state: 'revealing', type: 'ordering' }, screen: reveal('timeout', RIGHT.map((l) => [l, 'revealed']), { label: 'The right order' }),
    desc: 'The clock reached 0 before “Check answer”. A timeout is no answer, even when rows had been moved (owner ruling 2026-12-13, plan question 8; ADR 0084: the app sends <code>answer: null</code>), so the phone and the server grade it the same way. The reveal says “Time’s up”, in ink, not the error colour, and shows the right order in the outline state; it does not mark the player’s rows right or wrong and blames no one. The progress segment is marked incorrect, as the score counts it.',
    notes: as('12.7', {
      'Reading order': ['“Timer, Time’s up”', '“Time’s up”', '“The right order”, list: each row “…, Correct order”'],
      'Focus and announcements': 'Spoken once, when focus lands on the explanation’s result heading: “Time’s up. The order is London, Rio de Janeiro, Tokyo, Paris.”',
      'Haptics and sound': 'wrong, haptic and sound, once (DS-03 8.1: on a timeout only wrong plays).',
      'Motion': 'A row held at the deadline drops back first (transform, fast); then the rows slide to the right order (transform, base, gentle).',
      'Reduce Motion': 'One 150 ms fade to the right order.',
      'Tokens and components': 'OrderingRow revealed (board 13.3); TimerRing at 0 (9.1): timer.warning; verdict: text.primary, headline 700.',
    }) },
  { id: '12.11', title: 'explaining: after an incorrect order', variants: 'L D AX', machine: { state: 'explaining', type: 'ordering' }, screen: explaining('incorrect'),
    desc: 'The ExplanationPanel takes the list’s place (§9.2) and “Next question” is pinned under it. The result, the right order in one line, the explanation, the source and “Report a problem” are all on screen (§10.2). The player’s own order is kept for Review answers (board 18). At the largest text size the panel scrolls above the pinned button.' + RULE,
    notes: {
      'Reading order': ['“Incorrect. The order is London, Rio de Janeiro, Tokyo, Paris.”, heading; then the explanation, “Source: International Olympic Committee”, link, and “Report a problem”, button', '“Next question”, button'],
      'Role, label, state': 'As DS-03 14.1. The source opens in the in-app browser. “Report a problem” opens the report sheet (DS-07).',
      'Focus and announcements': 'Focus moves to the result heading and its label is read: the one announcement of the result (A11Y-02).',
      'Haptics and sound': 'Next question: tap. Source and Report a problem: selection.',
      'Motion': 'The panel fades in and rises 8 dp (opacity and transform, base, gentle). Next question to the next question: within 300 ms (rule 3.5).',
      'Reduce Motion': 'The panel fades in over 150 ms and does not move.',
      'Taps': '1 to the next question.',
      'Reach and targets': 'Next question 380 × 56, pinned, its top at 823 of 915 dp. Report a problem and the source: 48 high, 8 dp apart.',
      'Tokens and components': 'ExplanationPanel 14.1; Button L primary and tertiary (13.1); QuestionView 8.3.',
    } },
  { id: '12.12', title: 'explaining: after a correct order, and after a timeout', machine: { state: 'explaining', type: 'ordering' },
    frames: [{ id: '12.12a', label: 'Correct, light', v: 'L', screen: explaining('correct') }, { id: '12.12b', label: 'Correct, dark', v: 'D', screen: explaining('correct') }, { id: '12.12c', label: 'Time’s up, light', v: 'L', screen: explaining('timeout') }, { id: '12.12d', label: 'Time’s up, dark', v: 'D', screen: explaining('timeout') }],
    desc: 'The same panel with the other two results. After a timeout the heading is “Time’s up”, in ink with the clock icon, and the line under it gives the order: what is true and what comes next, with no blame (owner ruling 2026-12-13, plan question 8).',
    notes: as('12.11', {
      'Reading order': ['Correct: “Correct. London, Rio de Janeiro, Tokyo, Paris.”, heading. Time’s up: “Time’s up. The order is London, Rio de Janeiro, Tokyo, Paris.”, heading', 'The rest as 12.11'],
      'Tokens and components': 'As 12.11; result heading in success (correct) or text.primary (time’s up).',
    }) },
];
// Three parts: one board may not pass the canvas's 8000 px.
const part = (k, title, from, to) => board({ ...B, file: `ds04-12-ordering-${k}.dc.html`, title: `ordering: ${title} (part ${k} of 3)`, intro: 'The <code>ordering</code> question (spec §7.4) in the four machine states that depend on the question type. Its rows are the new OrderingRow (board 13). The layout is the session’s: the header, the question on its category paper, the answer zone at the bottom and one primary pinned under it. Three ways to set the order, so no player needs a drag (A11Y-09).', notDrawn: NOT, rows: rows.slice(from, to) });
part(1, 'presenting', 0, 5);
part(2, 'locked and revealing', 5, 9);
part(3, 'time ran out, and explaining', 9, 12);
