import { board, questionCard, answers, QUIZ } from './lib.mjs';
import { sess, list, phone, lexend, largerAnswers, timerBarAlone, srFocus, tablet } from './g-frame.mjs';

const Q = QUIZ[0], M = { state: 'presenting', type: 'all' };
const AS8 = 'As board 8, row 8.1.';
const tabletNotes = { 'Reading order': ['“Leave quiz”, button', '“Question 1 of 8. 0 correct, 0 incorrect.”, image', '“Timer, 12 seconds left”, timer', '“0 points”', 'The question, heading (focus starts here)', 'Answers, a group of four; “Saturn”, selected, 2 of 4'],
  'Role, label, state': 'The key hints are hidden from the screen reader: the group already reads “2 of 4”. The hint line is read after the answers.',
  'Focus and announcements': 'Tab order: Leave quiz, the answers as one group (arrow keys move inside it), then Next question when it appears. Keys 1 to 4 select an answer and move the focus ring to it; Enter answers; in <code>explaining</code> Enter advances; Esc opens the Leave quiz alert (board 15). A touch still answers at once (PM ruling, plan question 13): “selected” exists only on the keyboard path.',
  'Haptics and sound': 'As board 8. A key press gives no haptic.',
  'Motion': 'Trigger: a key 1 to 4. The ring and the selected state appear in the same frame (no tween). The rest as board 8.',
  'Reduce Motion': 'As board 8.',
  'Taps': '2 key presses to answer (a number, then Enter); 1 tap by touch.',
  'Reach and targets': 'Answers 88 high, 12 dp apart beside their hints. The question and the answers are centred on the same line, so the eye does not travel.',
  'Tokens and components': 'AnswerButton selected (8.1): answer.selected.bg, answer.selected.border; focus.ring, 3 dp, 3 dp off the tile; key hint: border.strong, footnote 700; hint line: footnote, text.secondary.' };

board({ n: 16, file: 'ds04-16-session-accessibility.dc.html', title: 'Session with accessibility settings', short: 'Session', reqs: 'A11Y-12, A11Y-04, A11Y-01, A11Y-02, A11Y-11, A11Y-07, §9.2, §10.3, DS-03 8.4, 9.1, 9.2',
  intro: 'The <code>presenting</code> screen of board 8 under each setting that changes how it looks or reads: the dyslexia-friendly font, larger answer buttons, Reduce Motion, a running screen reader, and one tablet in landscape with a hardware keyboard. The settings change no label, no state and no score. Each can be combined with any theme and text size; the high-contrast theme and the largest text size are drawn on boards 8 to 12.',
  notDrawn: 'Loading, empty, error, offline and slow: as boards 7 and 8; the settings do not change them. High contrast and largest text: boards 8 to 12. Untimed and Extended time (A11Y-08): board 8, rows 8.3 and 8.4. The Settings screen that offers these: DS-07. The full tablet and hardware-keyboard pass (every state, the web): DS-09 or a new ticket (PM ruling, plan question 10).',
  rows: [
    { id: '16.1', title: 'Dyslexia-friendly font', variants: 'L D', machine: M, screen: (ctx) => lexend(phone(ctx, sess(ctx, 0, { mark: true }))),
      desc: 'Lexend replaces Figtree and Inter everywhere in the branded content (DS-03 8.4). The seconds and the points keep Inter, because Lexend has no tabular figures and the numbers must not shift as they change. Lexend is wider: the question and the answers wrap sooner, and nothing clips.',
      notes: { 'Reading order': [AS8], 'Role, label, state': 'Unchanged by the setting.', 'Focus and announcements': AS8, 'Haptics and sound': AS8, 'Motion': AS8, 'Reduce Motion': AS8, 'Taps': '1 to answer.', 'Reach and targets': 'Answers 88 high, as board 8.',
        'Tokens and components': 'type.family.dyslexia (Lexend) for every text token except the timer’s seconds and the points (Inter, tabular). All else as board 8.' } },
    { id: '16.2', title: 'Larger answer buttons', variants: 'L D', machine: M, screen: (ctx) => sess(ctx, 0, { timer: null, mark: ctx.mark, under: timerBarAlone(ctx, { secs: 12, frac: 0.6 }), zone: largerAnswers(ctx, Q, { an: 6 }) }),
      desc: 'Answers are at least 96 high with their text one step up, title3 (DS-03 8.4). To give the height back, the header uses TimerBar alone (DS-03 9.2): no ring, and the seconds sit in a slot of fixed width at the end of the bar, so the time is still text (A11Y-04). Four answers and the question fit one screen without scrolling.',
      notes: { 'Reading order': ['“Leave quiz”, button', '“Question 1 of 8. 0 correct, 0 incorrect.”, image', '“0 points”', '“Timer, 12 seconds left”, timer (the bar takes the ring’s role)', 'The question, heading', 'Four answers'],
        'Role, label, state': 'TimerBar alone is the one timer: label “Timer”, the same values and the same three announced moments as the ring.', 'Focus and announcements': AS8,
        'Haptics and sound': 'As board 8; the bar takes over the tick haptic and sound in the last 3 s.', 'Motion': 'As board 8; the bar’s fill scales on x (transform, linear over the limit).', 'Reduce Motion': 'The bar steps once a second.', 'Taps': '1 to answer.',
        'Reach and targets': 'Answers 380 × 96, 8 dp apart. The answer zone is 408 of 915 dp.', 'Copy forms': '“12 seconds left” / “1 second left”.',
        'Tokens and components': 'size.answerLarger (96); type title3 on AnswerButton (8.4); TimerBar alone (9.2): timer.track, timer.running, text.primary, footnote 700 tabular.' } },
    { id: '16.3', title: 'Reduce Motion: the timer in its last 5 seconds', variants: 'L D', machine: M, screen: (ctx) => sess(ctx, 0, { timer: { secs: 4, frac: 0.2, state: 'warning' } }),
      desc: 'With Reduce Motion on, the ring and the bar step once a second instead of sweeping, and the warning disc appears with one fade and does not pulse (DS-03 9.1). The seconds are text inside the ring in every state, so the remaining time never depends on movement (A11Y-04). The warning is three changes, one of them colour: the arc thickens, the number sits on a disc, the colour turns.',
      notes: { 'Reading order': [AS8 + ' The timer reads “Timer, 4 seconds left”.'], 'Role, label, state': 'Unchanged by the setting.', 'Focus and announcements': '“5 seconds left” is announced once, politely, as with motion on.',
        'Haptics and sound': 'The tick haptic and sound once in each of the last 3 s, paired with the number changing (A11Y-13).', 'Motion': 'None: see Reduce Motion.', 'Reduce Motion': 'Ring and bar: one step per second, no sweep. Warning disc: opacity, 150 ms, no pulse. Stroke width is set, not animated.', 'Taps': '1 to answer.', 'Reach and targets': AS8,
        'Copy forms': '“4 seconds left” / “1 second left”.', 'Tokens and components': 'TimerRing and TimerBar in warning (9.1, 9.2): timer.warning, warning.fill, warning.onFill.' } },
    { id: '16.4', title: 'A screen reader is running', variants: 'L D', machine: M, screen: (ctx) => sess(ctx, 0, { mark: ctx.mark, body: srFocus(ctx, questionCard(ctx, { dom: Q.dom, at: 1, n: 8, text: Q.text, an: ctx.mark ? 5 : 0 })) + answers(ctx, list(Q), { an: ctx.mark ? 6 : 0 }) }),
      desc: 'The screen looks the same; what changes is where focus is and what is read. When a question appears, focus moves to the question text, drawn here with a stand-in for the system’s focus box, and the question is read as one item (A11Y-02). The timer’s value updates once a second while a screen reader runs (§10.3) but is announced only at 5 seconds left and at time’s up, so it never talks over the question.',
      notes: { 'Reading order': ['“Leave quiz”, button', '“Question 1 of 8. 0 correct, 0 incorrect.”, image', '“Timer, 12 seconds left”, timer', '“0 points”', '“Question 1 of 8. Science. Which planet has the most known moons?”, heading: focus starts here', 'Answers, a group of four: “Jupiter”, 1 of 4; “Saturn”, 2 of 4; “Uranus”, 3 of 4; “Neptune”, 4 of 4'],
        'Role, label, state': 'Each answer is one item with its position in the group. After the answer: “selected”, then “Correct” or “Incorrect”; the unchosen ones are disabled.',
        'Focus and announcements': 'On reveal: “Correct. Saturn.” or “Incorrect. The answer is Saturn.”, assertively, and focus moves to the verdict of the explanation. Time’s up: “Time’s up. The answer is Saturn.” A player who needs longer than the limit to hear the question has Extended time and Untimed (A11Y-08).',
        'Haptics and sound': AS8, 'Motion': AS8, 'Reduce Motion': AS8, 'Taps': '1 double-tap to answer.', 'Reach and targets': AS8, 'Copy forms': '“12 seconds left” / “1 second left”; “1 of 4”.',
        'Tokens and components': 'As board 8. The focus box is the system’s own (TalkBack, VoiceOver); the outline here is board furniture in focus.ring.' } },
    { id: '16.5', title: 'Tablet, landscape, with a hardware keyboard: light', machine: M, frames: [{ id: '16.5a', v: 'L', w: 864, label: 'Light · 1280 × 800 dp, shown at 67.5%', name: 'Tablet', screen: (ctx) => tablet(ctx, 0) }],
      desc: 'One frame to prove the §9.2 layout holds: the question zone on the left, the answer zone on the right (PM ruling, plan question 10). With a hardware keyboard attached, each answer shows its key, 1 to 4, and the focus ring is visible (A11Y-11). “Saturn” has been selected with the 2 key; Enter answers. The key hints appear only while a hardware keyboard is attached; phones show no letters or numbers (PM ruling, plan question 12).',
      notes: tabletNotes },
    { id: '16.6', title: 'Tablet, landscape, with a hardware keyboard: dark', machine: M, frames: [{ id: '16.6a', v: 'D', w: 864, label: 'Dark · 1280 × 800 dp, shown at 67.5%', name: 'Tablet', screen: (ctx) => tablet(ctx, 0) }],
      desc: 'The same frame in the dark theme. Its own row only because the frame is wider than a phone.',
      notes: Object.fromEntries(Object.keys(tabletNotes).map((k) => [k, k === 'Reading order' ? ['As 16.5.'] : 'As 16.5.'])) },
  ] });
