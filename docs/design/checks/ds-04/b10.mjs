import { board, QUIZ, explanation, ann, ty, esc } from './lib.mjs';
import { sess, zone, pin, imageGrid, statusLine, FLAGS } from './g-media.mjs';

const Q = 2, q = QUIZ[Q]; // question 3 of the Global Daily: Geography, image_choice
const HAN = [1, 2, 3, 4];
const idle = [[0, 'idle'], [1, 'idle'], [2, 'idle'], [3, 'idle']];
const rest = (i) => [i, 'disabled'];

const presenting = (ctx) => sess(ctx, Q, { han: HAN, qan: 5, timer: { secs: 22, frac: 0.73 }, zone: zone(ctx, imageGrid(ctx, idle, { an: 6 })) });
const three = (ctx) => sess(ctx, Q, { timer: { secs: 22, frac: 0.73 }, zone: zone(ctx, imageGrid(ctx, idle.slice(0, 3), { an: 6 })) });
const loading = (pic) => (ctx) => sess(ctx, Q, { timer: { secs: 30, frac: 1, state: 'paused' }, zone: zone(ctx, imageGrid(ctx, idle.map(([i, s]) => [i, s, { pic }]), { an: 6 })) });
const failed = (ctx) => sess(ctx, Q, { timer: { secs: 30, frac: 1 }, zone: zone(ctx, imageGrid(ctx, [[0, 'idle'], [1, 'idle'], [2, 'idle', { pic: 'failed' }], [3, 'idle']], { an: 6 }) + pin(ctx, 7, 'Reload pictures', { variant: 'tertiary', start: true, icon: 'reload' })) });
const locked = (ctx) => sess(ctx, Q, { timer: { secs: 14, frac: 0.47 }, zone: zone(ctx, imageGrid(ctx, [[0, 'locked'], [1, 'idle'], [2, 'idle'], [3, 'idle']], { an: 6 })) });
const correct = (ctx) => sess(ctx, Q, { han: HAN, qan: 5, mark: 'c', points: 415, timer: { secs: 14, frac: 0.47 }, zone: zone(ctx, imageGrid(ctx, [[0, 'correct', { cap: 'Correct' }], rest(1), rest(2), rest(3)], { an: 6 })) });
const incorrect = (ctx) => sess(ctx, Q, { mark: 'i', timer: { secs: 14, frac: 0.47 }, zone: zone(ctx, imageGrid(ctx, [[0, 'revealed', { cap: 'Correct answer' }], [1, 'incorrect', { cap: 'Incorrect' }], rest(2), rest(3)], { an: 6 })) });
const timedOut = (ctx) => sess(ctx, Q, { mark: 'i', timer: { secs: 0, state: 'up' }, zone: zone(ctx, statusLine(ctx, 'Time’s up', 'clock') + imageGrid(ctx, [[0, 'revealed', { cap: 'Correct answer' }], rest(1), rest(2), rest(3)], { an: 6 })) });
// In `explaining` the pictures leave with the answers, so the right picture stays beside its label.
const answerRow = (ctx) => `<p style="margin: 0; display: flex; align-items: center; gap: 12px; color: ${ctx.c('text.primary')}; ${ty(ctx, 'headline')}"><span role="img" aria-label="${esc(FLAGS[0].alt)}" style="flex: none; display: block; width: 96px; aspect-ratio: 4 / 3; box-sizing: border-box; border-radius: 12px; overflow: hidden; border: 1px solid ${ctx.c('border')}">${FLAGS[0].pic}</span><span style="min-width: 0; overflow-wrap: anywhere">The answer is Flag 1</span></p>`;
const explaining = (ctx) => sess(ctx, Q, { mark: 'i', timer: { secs: 14, frac: 0.47 }, qan: 5, zone: zone(ctx, ann(ctx, 6, answerRow(ctx)) + explanation(ctx, { verdict: 'incorrect', head: 'Incorrect', body: q.why, source: q.source, an: 7 })), pinned: pin(ctx, 8, 'Next question') });

const AS = 'As 10.1.';
const base = { n: 10, short: 'image_choice', reqs: '§7.4, §9.2, §10.2, §10.3, §10.4, QT-01, QT-05, A11Y-01, A11Y-02, A11Y-03, A11Y-05, A11Y-07, A11Y-10' };
const LOCK = 'A tap on a tile submits at once (§10.4; PM ruling, plan question 13). A second tap during <code>locked</code> does nothing: input is off for at least 150 ms, and off until the next question.';

board({ ...base, file: 'ds04-10-image-choice-1.dc.html', title: 'image_choice: presenting and locked (part 1 of 2)',
  intro: `Question 3 of the Global Daily: four pictures in a 2 × 2 grid, one to a row at the largest text size. The session layout is the one of board 8: the session header, the question card on its category tint, the answers at the bottom of the screen. ${LOCK} A choice has no primary button. The clock is 30 s: 20 s for a choice type plus 10 s for media (§10.3). The option labels here are neutral (“Flag 1”) because a label that names the flag would give the answer away; the picture’s alt text describes it without naming it (A11Y-10).`,
  notDrawn: 'Revealing and explaining: part 2. Warning (last 5 s), Untimed and Extended time: board 8, the header is the same. Loading, error, intro, finishing: board 7. Paused: board 14. Empty: n/a, a session exists only with questions. Offline: n/a here, the session’s pictures are preloaded with it (§10.7); a picture that still fails is 10.4. Selected: n/a on touch, a tap submits; the hardware-keyboard path is board 16.',
  rows: [
    { id: '10.1', title: 'Presenting: four pictures', variants: 'L D HC AX', screen: presenting, machine: { state: 'presenting', type: 'image_choice' },
      desc: 'The whole tile is the target. The label is always shown under the picture, so a tile is still an answer when its picture is not there. Measured at the default size: the answer zone is 372 of 915 dp, in the lower half; each tile is 184 × 180. At the largest size the tiles stack, the question scrolls with them, and nothing is pinned because a choice has no primary. On a 390 × 844 iPhone the grid keeps its place at the bottom; tiles are 173 wide.',
      notes: {
        'Reading order': ['“Leave quiz”, button', '“Question 3 of 8. 2 correct, 0 incorrect.”, image', '“Timer, 22 seconds left”, timer', '“265 points”', '“Question 3 of 8. Geography. Which of these is the flag of Japan?”, heading; focus lands here', 'Answers, a group of 4: “Flag 1. A red disc in the centre of a white field.”, then Flag 2, Flag 3, Flag 4, each one item'],
        'Role, label, state': 'Each tile is one button: its label, then the picture’s alt text. The picture, the ring mark and the category icon are not separate stops. No tile is selected before the tap. The timer’s value is read once a second only while a screen reader runs (§10.3).',
        'Focus and announcements': 'When the question arrives, focus moves to the question heading (A11Y-02). Nothing else is announced.',
        'Haptics and sound': 'Tile: selection within 100 ms of the tap. Last 3 s: tick, once a second, with the tick sound; the ring and bar turn to the warning colour and thicken as well (A11Y-13).',
        'Motion': 'A new question: the card and the grid fade and rise 8 dp (opacity and transform, base, gentle), inside 300 ms. Press: scale 0.98 (instant, snappy) and a 12% veil of the tile’s ink over the picture too. The timer ring and bar run on the UI thread.',
        'Reduce Motion': 'The question fades in over 150 ms and does not move. Press: the veil alone. The timer shows its seconds as text and the bar steps once a second (A11Y-04; board 16).',
        'Taps': '1 tap answers. 0 taps to see every option: all four pictures are on screen at the default size.',
        'Reach and targets': 'Tiles 184 × 180 at the default size, 12 apart; 380 wide at the largest size. Leave quiz 48 × 48.',
        'Copy forms': '“22 seconds left” / “1 second left”; “2 correct” / “1 correct”; “265 points” / “1 point”. All through Intl plural rules (L10N-09).',
        'Tokens and components': 'Session header (9.4): ProgressSegments, TimerRing, TimerBar. QuestionView (8.3): question.card.bg, question.card.text, question.ground (Geography), radius cutPaper. AnswerButton image (8.2): answer.idle.bg, answer.idle.text, answer.idle.mark; radius lg, picture md; padding 8, 8, 12; label headline.',
      } },
    { id: '10.2', title: 'Presenting: three pictures', variants: 'L D', screen: three, machine: { state: 'presenting', type: 'image_choice' },
      desc: 'An image_choice has 2 to 4 options (§7.4). Three keep the grid: the third tile takes one cell, start-aligned, at the same size as the others, so a tile is never wider than its siblings. Two options are one row of two.',
      notes: {
        'Reading order': ['Header, as 10.1', 'The question heading', 'Answers, a group of 3'],
        'Role, label, state': AS, 'Focus and announcements': AS, 'Haptics and sound': AS, 'Motion': AS, 'Reduce Motion': AS, 'Taps': '1 tap answers.',
        'Reach and targets': 'Tiles 184 × 180, 12 apart. The empty cell is not a target.',
        'Tokens and components': AS,
      } },
    { id: '10.3', title: 'Presenting: pictures loading, then slow', screen: null, machine: { state: 'presenting', type: 'image_choice' },
      frames: [{ id: '10.3a', label: 'Light, loading', v: 'L', screen: loading('loading') }, { id: '10.3b', label: 'Dark, loading', v: 'D', screen: loading('loading') }, { id: '10.3c', label: 'Light, after 2 s', v: 'L', screen: loading('slow') }, { id: '10.3d', label: 'Dark, after 2 s', v: 'D', screen: loading('slow') }],
      desc: 'Pictures are preloaded with the session (§10.7), so this is the slow case. The timer waits for the pictures, in its paused state, for up to 5 s (PM ruling, plan question 7). Each placeholder has the picture’s own 4:3 box, so nothing moves when a picture lands. After 2 s each placeholder says “Still loading”. A tile is a target the whole time: a slow picture never blocks an answer (DS-03 8.2).',
      notes: {
        'Reading order': ['Header, as 10.1, with “Timer, paused, 30 seconds left”', 'The question heading', 'Answers: “Flag 1, picture loading”, then the others the same'],
        'Role, label, state': 'Each tile: its label, then “picture loading”. The placeholder is hidden. The timer says “paused”.',
        'Focus and announcements': 'Focus is on the question heading. When a picture arrives, focus stays where it is and nothing is announced; the tile’s label gains the alt text.',
        'Haptics and sound': 'Tile: selection. No tick while the timer waits.',
        'Motion': 'A picture that arrives fades in over its placeholder (opacity, fast). The placeholder is a loading skeleton, the one thing that may pulse (rule 3.6).',
        'Reduce Motion': 'The placeholder does not pulse. The picture appears in a 150 ms fade.',
        'Taps': '1 tap answers, with or without the pictures.',
        'Reach and targets': AS,
        'Tokens and components': 'AnswerButton image, loading (8.2): skeleton.bg, text.secondary; caption at 700. TimerRing and TimerBar paused (9.1, 9.2): timer.paused.',
      } },
    { id: '10.4', title: 'Presenting: one picture failed', variants: 'L D', screen: failed, machine: { state: 'presenting', type: 'image_choice' },
      desc: 'A picture failed, or the 5 s ceiling passed. The clock starts. The tile shows “Picture not loaded” and the picture’s alt text in the picture’s place, at the picture’s size, so the player can still answer from the description. One “Reload pictures” sits under the grid; it is a tertiary button, never a primary. Reloading does not stop the clock.',
      notes: {
        'Reading order': ['Header, as 10.1', 'The question heading', 'Answers: Flag 1, Flag 2; “Flag 3. Picture not loaded. A yellow disc, a little left of centre, on a light blue field.”; Flag 4', '“Reload pictures”, button'],
        'Role, label, state': 'The failed tile is still one button: label, “Picture not loaded”, then the alt text. “Reload pictures” is a button; while it works it is busy and cannot fire twice.',
        'Focus and announcements': 'Nothing is announced when the picture fails; the tile’s label carries it. After a reload that works, focus stays on “Reload pictures” until it leaves, then moves to the first answer.',
        'Haptics and sound': 'Tile: selection. Reload pictures: selection.',
        'Motion': 'The reloaded picture fades in (opacity, fast). “Reload pictures” leaves by a fade; the grid does not move.',
        'Reduce Motion': 'Fades of 150 ms.',
        'Taps': '1 tap answers. 1 tap reloads.',
        'Reach and targets': 'Reload pictures: a 48 box, 12 below the grid, start-aligned. Tiles as 10.1.',
        'Tokens and components': 'AnswerButton image, failed (8.2): border.strong (dashed), text.primary; alt text footnote. Button tertiary (13.1).',
      } },
    { id: '10.5', title: 'Locked', variants: 'L D', screen: locked, machine: { state: 'locked', type: 'image_choice' },
      desc: `The tapped tile turns ink and keeps its picture inside an 8 dp ink frame; its ring fills. ${LOCK} The clock stops at the tap. The state lasts at least 150 ms, then the reveal follows.`,
      notes: {
        'Reading order': ['Header, as 10.1; the timer keeps its last value', 'The question heading', 'Answers: “Flag 1”, selected, dimmed; the others dimmed'],
        'Role, label, state': 'Flag 1: selected, not actionable. The other tiles: not actionable. Leave quiz stays a button.',
        'Focus and announcements': 'Focus stays on the tapped tile through lock and reveal. Nothing is announced until the reveal.',
        'Haptics and sound': 'None: selection fired at the tap, and the result fires at the reveal (one haptic per 100 ms).',
        'Motion': 'The tile’s ink fades in (opacity, instant).',
        'Reduce Motion': 'The same; nothing moves.',
        'Taps': '0: input is off.',
        'Reach and targets': AS,
        'Tokens and components': 'AnswerButton image, locked (8.2): answer.locked.bg, answer.locked.text.',
      } },
  ] });

board({ ...base, file: 'ds04-10-image-choice-2.dc.html', title: 'image_choice: revealing and explaining (part 2 of 2)',
  intro: 'The reveal lasts 500 to 700 ms (§10.4). Every result carries a word and a mark as well as its colour (A11Y-05): a tick disc and “Correct”; a cross disc and “Incorrect”, each on the tile the player chose; an outlined tick and “Correct answer” on the right tile when the player chose another or ran out of time. Tiles the reveal does not name are dimmed with a dashed edge. Then the explanation replaces the grid and Next question is pinned under it (§9.2).',
  notDrawn: 'Presenting and locked: part 1. The last question (“See results”), auto-advance, and the explanation expanded and at the largest text size: board 8, the panel is the same. Empty, loading, offline: n/a, as part 1.',
  rows: [
    { id: '10.6', title: 'Revealing: correct', variants: 'L D HC AX', screen: correct, machine: { state: 'revealing', type: 'image_choice' },
      desc: 'The chosen tile takes the correct colours, the tick disc and its caption. The current progress segment fills with a tick and the points count up (265 to 415). The pictures stay, so the player sees what was right.',
      notes: {
        'Reading order': ['“Leave quiz”, button', '“Question 3 of 8. 3 correct, 0 incorrect.”', 'The timer, stopped', '“415 points”', 'The question heading', 'Answers: “Correct, your answer. Flag 1. A red disc in the centre of a white field.”; the others dimmed'],
        'Role, label, state': 'Each tile keeps its result in its label and is no longer actionable.',
        'Focus and announcements': 'Announced once: “Correct. Flag 1.” Focus stays on the tile, then moves to the result heading when the explanation arrives.',
        'Haptics and sound': 'correct, with the correct sound. The caption, the tick and the colour change with it (A11Y-13).',
        'Motion': 'The result layer fades in (opacity, fast) and the mark scales from 0.6 to 1 (snappy). Points: the number counts up (opacity cross-fade per step, base).',
        'Reduce Motion': 'The result fades in over 150 ms with no scale. The points change at once.',
        'Taps': '0: the reveal runs by itself for 500 to 700 ms.',
        'Reach and targets': 'No targets but Leave quiz, 48 × 48.',
        'Copy forms': '“415 points” / “1 point”; “3 correct” / “1 correct”.',
        'Tokens and components': 'AnswerButton image, correct and disabled (8.2): answer.correct.bg, answer.correct.text, answer.disabled.bg, answer.disabled.text, border.strong. ProgressSegments correct (9.3). Caption: caption at 700.',
      } },
    { id: '10.7', title: 'Revealing: incorrect', variants: 'L D HC', screen: incorrect, machine: { state: 'revealing', type: 'image_choice' },
      desc: 'The chosen tile takes the incorrect colours and the cross; the right tile is marked at the same moment with the outlined tick and “Correct answer” (§10.4). No points are added. Nothing on the screen blames the player.',
      notes: {
        'Reading order': ['Header: “Question 3 of 8. 2 correct, 1 incorrect.”', 'The question heading', 'Answers: “Correct answer. Flag 1. …”; “Incorrect, your answer. Flag 2. …”; the others dimmed'],
        'Role, label, state': 'As 10.6.',
        'Focus and announcements': 'Announced once: “Incorrect. The answer is Flag 1.”',
        'Haptics and sound': 'wrong, with the wrong sound.',
        'Motion': 'As 10.6, on both tiles together.',
        'Reduce Motion': 'As 10.6.',
        'Taps': '0.',
        'Reach and targets': 'As 10.6.',
        'Tokens and components': 'AnswerButton image, incorrect and revealed (8.2): answer.incorrect.bg, answer.incorrect.text, answer.revealed.bg, answer.revealed.border, answer.revealed.mark. ProgressSegments incorrect (9.3).',
      } },
    { id: '10.8', title: 'Revealing: timed out', variants: 'L D HC', screen: timedOut, machine: { state: 'revealing', type: 'image_choice' },
      desc: 'The clock reached 0 with no tile tapped. A timeout is no answer (owner ruling 2026-12-13, plan question 8; ADR 0084). The screen says “Time’s up” and marks the right tile; it says nothing about speed. The segment takes the incorrect mark, because the question scores as unanswered.',
      notes: {
        'Reading order': ['Header: “Timer, time’s up”', 'The question heading', '“Time’s up”, status', 'Answers: “Correct answer. Flag 1. …”; the others dimmed'],
        'Role, label, state': 'No tile is selected. “Time’s up” is a status line, not a control.',
        'Focus and announcements': 'Announced once: “Time’s up. The answer is Flag 1.” Focus moves to the result heading when the explanation arrives.',
        'Haptics and sound': 'wrong only: nothing was tapped (DS-03 8.1).',
        'Motion': 'As 10.6. “Time’s up” fades in (opacity, fast).',
        'Reduce Motion': 'As 10.6.',
        'Taps': '0.',
        'Reach and targets': 'As 10.6.',
        'Tokens and components': 'TimerRing and TimerBar at 0 (9.1, 9.2): timer.warning, warning.fill, warning.onFill. AnswerButton image, revealed and disabled. Status line: headline at 700, text.primary.',
      } },
    { id: '10.9', title: 'Explaining', variants: 'L D HC', screen: explaining, machine: { state: 'explaining', type: 'image_choice' },
      desc: 'The explanation replaces the grid and Next question is pinned under it (§9.2). The pictures leave with the grid, so the right picture stays, small, beside “The answer is Flag 1”: a label alone would not say which flag it was. Drawn for an incorrect answer, the board quiz’s result for question 3; a correct answer reads “Correct” in the success colour and the same row reads “Your answer: Flag 1”. Next question cannot fire twice: it is off from the tap until the next question shows, within 300 ms.',
      notes: {
        'Reading order': ['Header, as 10.7', 'The question heading', '“Incorrect. The answer is Flag 1. A red disc in the centre of a white field.”, heading; focus lands here', 'The explanation text', '“Source”, then the link “CIA World Factbook”', '“Report a problem”, button', '“Next question”, button'],
        'Role, label, state': 'The result word, the answer line and the picture’s alt text are one heading. The source is a link that opens the in-app browser. Report a problem opens the report sheet (16.3; its flow is DS-07’s).',
        'Focus and announcements': 'Focus moves to the result heading and its label is read once. No separate announcement.',
        'Haptics and sound': 'Next question: tap. Source and Report a problem: selection. The result haptic fired at the reveal, not again here.',
        'Motion': 'The panel fades in and rises 8 dp (opacity and transform, base, gentle). The next question arrives within 300 ms of the tap.',
        'Reduce Motion': 'The panel fades in over 150 ms and does not move.',
        'Taps': '1 to the next question.',
        'Reach and targets': 'Next question 380 × 56, pinned, its top at 823 of 915 dp. Report a problem and the source: 48 high, 8 apart.',
        'Tokens and components': 'ExplanationPanel (14.1): surface.raised, error, text.primary, text.secondary. Button L primary (13.1). The answer row: the picture at 96 × 72, radius md; headline.',
      } },
  ] });
