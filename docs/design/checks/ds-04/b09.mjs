import { board, QUIZ, marksAt } from './lib.mjs';
import { screen, choices, timesUp, explain, next, notes } from './g-choice.mjs';

const Q = QUIZ[1], I = 1, T = 'true_false', RUN = { secs: 14, frac: 0.7, state: 'running' }, UP = { secs: 0, state: 'up' };
const play = (phase, pick) => (ctx) => { const done = phase === 'revealing', ok = pick === Q.answer;
  return screen(ctx, { q: Q, i: I, marks: marksAt(I, done ? (ok ? 'c' : 'i') : 'now'), timer: done && !pick ? UP : RUN, points: done && ok ? 280 : 135,
    zone: (done && !pick ? timesUp(ctx) : '') + choices(ctx, Q, pick, phase).replace(done && !pick ? 'margin-top: auto' : '\0', '') }); };
const explaining = (ctx) => screen(ctx, { q: Q, i: I, marks: marksAt(I, 'c'), timer: RUN, points: 280, zone: explain(ctx, Q, 'correct'), pinned: next(ctx) });

board({ n: 9, file: 'ds04-09-true-false.dc.html', title: 'Session: true_false', short: 'true_false',
  reqs: '§9.2, §10.2, §10.3, §10.4, A11Y-01, A11Y-02, A11Y-03, A11Y-05, A11Y-07',
  intro: 'A <code>true_false</code> question is a statement and two answers, drawn with the same AnswerButton as <code>single_choice</code> (board 8), in the same place and at the same size: the lower tile sits where the fourth answer of a four-answer question sits, so the thumb does not move between types. Only what differs from board 8 is drawn here; the timer’s warning, Untimed, Extended time, pictures and the explanation’s long and timed-out forms are board 8’s. <b>A second tap during <code>locked</code> does nothing, and Next question cannot fire twice.</b>',
  notDrawn: '<code>loading</code>, <code>intro</code>, <code>finishing</code>, <code>abandoned</code>, <code>reconnecting</code>, <code>error</code>: board 7. <code>paused</code>: board 14. Leave quiz: board 15. Warning, Untimed, Extended time, long text, pictures, auto-advance and the last question: board 8, the same for every type. Empty and offline: n/a, as board 8.',
  rows: [
    { id: '9.1', title: 'presenting', variants: 'L D HC AX', machine: { state: 'presenting', type: T }, screen: play('presenting'),
      desc: 'Question 2 of the Global Daily, on the History paper. The statement is the heading; “True” and “False” are the two answers, always in that order, never shuffled. A tap submits at once (PM ruling, plan question 13). <b>Measured:</b> the answers’ zone is 220 of 915 dp, 24%; two tiles keep the 88 dp of four, and they are not stretched to fill, so a statement with a picture has the room.',
      notes: notes({
        'Reading order': ['“Leave quiz”, button', '“Question 2 of 8. 1 correct, 0 incorrect.”, image', '“Timer, 14 seconds left”, timer', '“135 points”, text', '“Question 2 of 8. History. The Great Fire of London began in a bakery.”, heading. Focus lands here (A11Y-02)', '“True”, “False”: two buttons in the group “Answers”'],
        'Role, label, state': 'As board 8.1: each answer is one button whose label is its word; the ring is decoration.',
        'Focus and announcements': 'Focus moves to the statement. The timer speaks only at “5 seconds left”, “Paused, …” and “Time’s up”.',
        'Taps': '1 tap answers. 2 taps per question to the next one.',
        'Reach and targets': 'Each answer 380 × 88 dp, 8 dp apart; “False” ends 36 dp above the bottom edge. Leave quiz 48 × 48.',
        'Copy forms': '“Question 2 of 8”; “14 seconds left” / “1 second left”; “135 points” / “1 point”; “1 correct, 0 incorrect”.',
        'Tokens and components': 'As board 8.1: session header (9.4), QuestionView (8.3) on question.ground, AnswerButton text (8.1), with category.history.' }) },
    { id: '9.2', title: 'locked', variants: 'L D', machine: { state: 'locked', type: T }, screen: play('locked', 'True'),
      desc: 'As board 8.8: the chosen tile turns solid ink with a filled mark, the other is dimmed with a dashed edge, and input is off for at least 150 ms (§10.4). A second tap, on either tile, does nothing and plays no haptic. The clock stops at the tap.',
      notes: notes({
        'Reading order': ['The header, as 9.1; the timer holds at “14 seconds left”', 'The statement', '“True”, selected, dimmed; “False”, dimmed'],
        'Role, label, state': 'The chosen tile is selected and not actionable; the other is disabled.',
        'Focus and announcements': 'Focus stays on the tapped tile. Nothing is announced until the reveal.',
        'Haptics and sound': 'The tap: <b>selection</b>, once. Locked: none.',
        'Motion': 'Press: scale 0.98 (instant, snappy) and a 12% veil. Lock: the fill changes at once (opacity, fast).',
        'Reduce Motion': 'Press: the veil alone. Lock: the fill fades over 150 ms.',
        'Taps': 'The 1 tap of 9.1; extra taps are ignored.',
        'Tokens and components': 'answer.locked.*, answer.disabled.*, border.strong.' }) },
    { id: '9.3', title: 'revealing: correct', variants: 'L D HC AX', machine: { state: 'revealing', type: T }, screen: play('revealing', 'True'),
      desc: 'About 600 ms. “True” takes the correct colour, a tick and the word “Correct”. The segment fills and the points count up to 280: 100 base, 35 for 14 of 20 seconds left, and 10 for the second correct answer in a row (§10.5). The combo is in the number only; nothing announces it.',
      notes: notes({
        'Reading order': ['The header (“Question 2 of 8. 2 correct, 0 incorrect.”; “280 points”)', 'The statement', '“Correct, your answer. True.”; “False”, dimmed'],
        'Role, label, state': 'Both tiles are disabled and keep their result in their labels.',
        'Focus and announcements': 'Announced once: “Correct. True.” Focus then moves to the result heading of the explanation.',
        'Haptics and sound': '<b>correct</b> haptic and sound, once, paired with the tick and the word.',
        'Motion': 'The result fill fades in (opacity, fast); the tick scales from 0.6 to 1 (transform, snappy); the points count up (slow).',
        'Reduce Motion': 'Fills and marks fade in over 150 ms; nothing scales; the points change at once.',
        'Taps': '0.',
        'Copy forms': '“280 points”; “2 correct, 0 incorrect”.',
        'Tokens and components': 'answer.correct.*, progress.correct.*, answer.disabled.*.' }) },
    { id: '9.4', title: 'revealing: incorrect', variants: 'L D HC', machine: { state: 'revealing', type: T }, screen: play('revealing', 'False'),
      desc: '“False” takes the incorrect colour, a cross and “Incorrect”; “True” is marked “Correct answer” at the same moment. With two answers the right one is never in doubt, but it is still marked, so the screen reads the same as every other type.',
      notes: notes({
        'Reading order': ['The header (“1 correct, 1 incorrect”; “135 points”)', 'The statement', '“Correct answer. True.”', '“Incorrect, your answer. False.”'],
        'Role, label, state': 'As 9.3. The two results differ by fill, mark and word.',
        'Focus and announcements': 'Announced once: “Incorrect. The answer is True.”',
        'Haptics and sound': '<b>wrong</b> haptic and sound, once.',
        'Motion': 'As 9.3. Nothing shakes.',
        'Reduce Motion': 'As 9.3.',
        'Taps': '0.',
        'Tokens and components': 'answer.incorrect.*, answer.revealed.*, progress.incorrect.*.' }) },
    { id: '9.5', title: 'revealing: time ran out', variants: 'L D HC', machine: { state: 'revealing', type: T }, screen: play('revealing', null),
      desc: 'Owner ruling 2026-12-13 (plan question 8): no answer was given, so none is graded. “Time’s up” stands above the answers, the ring shows 0, and “True” is marked as the answer. No blame, and no hint that a guess would have been better.',
      notes: notes({
        'Reading order': ['The header (“Timer, Time’s up”; “1 correct, 1 incorrect”)', 'The statement', '“Time’s up”, text', '“Correct answer. True.”; “False”, dimmed'],
        'Role, label, state': 'No tile is selected.',
        'Focus and announcements': 'Announced once: “Time’s up. The answer is True.”',
        'Haptics and sound': '<b>wrong</b> haptic and sound at the reveal; no selection.',
        'Motion': 'As 9.4.',
        'Reduce Motion': 'As 9.3.',
        'Taps': '0.',
        'Tokens and components': 'timer.warning, warning.fill, answer.revealed.*.' }) },
    { id: '9.6', title: 'explaining', variants: 'L D', machine: { state: 'explaining', type: T }, screen: explaining,
      desc: 'As board 8.12: the explanation card replaces the two answers and Next question is pinned. The card says which word was right and why. Its incorrect, timed-out, long and last-question forms are board 8’s (8.13 to 8.15).',
      notes: notes({
        'Reading order': ['The header (“2 correct, 0 incorrect”; “280 points”)', 'The statement', '“Correct. True.”, heading: focus lands here. The explanation; “Source: Museum of London”, link; “Report a problem”, button', '“Next question”, button'],
        'Role, label, state': 'As board 8.12.',
        'Focus and announcements': 'Focus moves to the result heading; the result is not announced a second time.',
        'Haptics and sound': 'Next question: <b>tap</b>. The source and Report a problem: <b>selection</b>.',
        'Motion': 'The card fades in and rises 8 dp (opacity and transform, base, gentle). Next question is busy from the first tap; the next paper arrives within 300 ms.',
        'Reduce Motion': 'The card fades in over 150 ms and does not move.',
        'Taps': '1 (Next question).',
        'Reach and targets': 'Next question 380 × 56, pinned. Report a problem 48 high.',
        'Tokens and components': 'ExplanationPanel (14.1), Button L primary (13.1).' }) },
  ] });
