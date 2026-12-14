import { board, QUIZ, explanation, answerButton, textField, keyboard, line, ann } from './lib.mjs';
import { sess, zone, pin, statusLine } from './g-media.mjs';

const Q = 3, q = QUIZ[Q]; // question 4 of the Global Daily: Arts, type_answer
const HAN = [1, 2, 3, 4];
const T = { secs: 21, frac: 0.7 }, STOP = { secs: 12, frac: 0.4 };
// A typed answer's result is the AnswerButton's result tile, read as text: nothing here can be tapped.
const tile = (ctx, text, state, sub) => answerButton(ctx, text, state, { sub, minH: 64 }).replace(/^<button role="radio" aria-checked="\w+" (aria-disabled="true" )?(aria-description="[^"]*" )?/, '<div ').replace('cursor: pointer; ', '').replace(/<\/button>$/, '</div>');
const field = (ctx, o) => textField(ctx, { label: 'Your answer', ...o });
const check = (ctx, on, n) => pin(ctx, n, 'Check answer', { disabled: !on });
// Largest text: the frame is one screen, cut at 915 dp, and the page is drawn scrolled to its end, as it is with the caret in the field.
const up = (ctx, s) => ({ ...s, bottom: keyboard(ctx), oneScreen: true, bodyStyle: ctx.ax ? 'justify-content: flex-end; overflow: hidden" data-scrolls="1' : '' });
const typing = (ctx, o) => up(ctx, sess(ctx, Q, { timer: T, ...o.s, zone: field(ctx, { focus: true, ...o.f }), pinned: check(ctx, o.on, o.pan), bottom: true }));
const reveal = (ctx, o) => up(ctx, sess(ctx, Q, { timer: STOP, ...o.s, zone: `<div style="display: flex; flex-direction: column; gap: 12px">${o.zone}</div>`, pinned: check(ctx, false, o.pan), bottom: true }));

const empty = (ctx) => typing(ctx, { s: { han: HAN, qan: 5 }, f: { an: 6 }, on: false, pan: 7 });
const typed = (ctx) => typing(ctx, { f: { value: 'Vincent van G', an: 6 }, on: true, pan: 7 });
const atCap = (ctx) => typing(ctx, { s: { timer: { secs: 4, frac: 0.13, state: 'warning' } }, f: { value: 'who also painted Sunflowers', help: '0 characters left. An answer can be up to 256 characters.', an: 6 }, on: true });
const locked = (ctx) => up(ctx, sess(ctx, Q, { timer: STOP, zone: field(ctx, { value: 'Vincent van Gogh', disabled: true, an: 6 }), pinned: check(ctx, false, 7), bottom: true }));
const correct = (ctx) => reveal(ctx, { s: { han: HAN, qan: 5, mark: 'c' }, pan: 7, zone: ann(ctx, 6, tile(ctx, 'Vincent van Gogh', 'correct', 'Correct')) });
const accepted = (typedText, note) => (ctx) => reveal(ctx, { s: { mark: 'c' }, zone: tile(ctx, typedText, 'correct', 'Correct') + line(ctx, 'callout', note, { color: ctx.c('text.primary'), w: 600 }) });
const incorrect = (ctx) => reveal(ctx, { s: { mark: 'i' }, zone: tile(ctx, 'Claude Monet', 'incorrect', 'Incorrect') + tile(ctx, q.answer, 'revealed', 'Correct answer') });
const timedOut = (ctx) => reveal(ctx, { s: { mark: 'i', timer: { secs: 0, state: 'up' } }, zone: statusLine(ctx, 'Time’s up', 'clock') + field(ctx, { value: 'Vincent van G', disabled: true, help: 'Not checked. Time ran out first.' }) + tile(ctx, q.answer, 'revealed', 'Correct answer') });
const explaining = (ctx) => sess(ctx, Q, { mark: 'c', timer: STOP, qan: 5, zone: zone(ctx, explanation(ctx, { verdict: 'correct', head: 'Correct', answerLine: q.answer, body: q.why, source: q.source, an: 6 })), pinned: pin(ctx, 7, 'Next question') });

const AS = 'As 11.1.', ASR = 'As 11.5.';
const base = { n: 11, short: 'type_answer', reqs: '§7.4, QT-03, QT-05, §9.2, §10.2, §10.3, §10.4, ADR 0084, ADR 0110, A11Y-01, A11Y-02, A11Y-03, A11Y-05, A11Y-07' };
const TWICE = 'Check answer cannot fire twice: the button and the keyboard’s Done key are off from the first tap, and stay off through <code>locked</code> and the reveal.';

board({ ...base, file: 'ds04-11-type-answer-1.dc.html', title: 'type_answer: presenting and locked (part 1 of 2)',
  intro: `Question 4 of the Global Daily: the player types the answer. The field is the platform’s outlined text field (ADR 0110), its label above it, on the question’s category tint. A typed answer has no single tap, so the one primary is “Check answer”, pinned above the keyboard (PM ruling, plan question 13). The clock is 30 s (§10.3). The layout is board 8’s: session header, question card, answer zone, the primary pinned. The answer zone sits under the question, not at the bottom of the screen, because the keyboard holds the bottom. ${TWICE}`,
  notDrawn: 'Revealing and explaining: part 2. Untimed and Extended time: board 8, the header is the same. Loading, error, intro, finishing: board 7. Paused: board 14 (the keyboard closes under the overlay and the typed text is kept). Empty, offline and slow: n/a, the question is on the device with its session (§10.7) and typing needs no network. Field error: n/a, any text is a valid answer; only the 256 cap limits it (11.3).',
  rows: [
    { id: '11.1', title: 'Presenting: empty', variants: 'L D HC AX', screen: empty, machine: { state: 'presenting', type: 'type_answer' },
      desc: 'The field has the caret and the keyboard is up when the question arrives, so the first key is the first tap. Check answer is disabled, with the dashed edge of a disabled Button, until the field holds one character that is not a space. Measured at the default size: Check answer’s top is at 611 of 915 dp, directly above the keyboard; on a 390 × 844 iPhone it sits the same 12 above the keyboard. At the largest text size the question is one page that scrolls, with no timer (ADR 0115), and the keyboard takes the bottom of the 915 dp screen: Android resizes the window for it, and the page scrolls to its end so the field and Check answer sit directly above the keyboard, with the end of the question above them. The player scrolls up to read the question again. The keyboard’s Done key checks the answer too. The keyboard is the platform’s and does not scale.',
      notes: {
        'Reading order': ['“Leave quiz”, button', '“Question 4 of 8. 2 correct, 1 incorrect.”, image', '“Timer, 21 seconds left”, timer', '“271 points”', '“Question 4 of 8. Arts. Who painted The Starry Night?”, heading; focus lands here', '“Your answer”, edit box, empty', '“Check answer”, button, dimmed', 'The system keyboard'],
        'Role, label, state': 'The field is the platform’s edit box, named by its visible label “Your answer”; it has no placeholder. Check answer is dimmed while the field is empty. The keyboard’s action key is Done and does what Check answer does. Autocorrect and suggestions are off, capitals are off, and the text is not stored by the keyboard: a suggestion bar would answer for the player.',
        'Focus and announcements': 'The caret is in the field. With a screen reader running, focus moves to the question heading first (A11Y-02) and the keyboard opens when the player moves to the field.',
        'Haptics and sound': 'Keys: the system’s own. Last 3 s: tick once a second, with the tick sound and the warning colour (A11Y-13).',
        'Motion': 'A new question: the card and the field fade and rise 8 dp (opacity and transform, base, gentle), inside 300 ms. The keyboard is the platform’s; the pinned button follows its frame.',
        'Reduce Motion': 'The question fades in over 150 ms and does not move. The timer shows its seconds as text (A11Y-04; board 16).',
        'Taps': 'The answer’s keys, then 1: Check answer or Done.',
        'Reach and targets': 'Check answer 380 × 56, 12 above the keyboard. The field 380 × 56. Leave quiz 48 × 48. At the largest text size Check answer is on two lines, the same 12 above the keyboard.',
        'Copy forms': '“21 seconds left” / “1 second left”; “271 points” / “1 point”; “2 correct” / “1 correct”. Through Intl plural rules (L10N-09).',
        'Tokens and components': 'Session header (9.4). QuestionView (8.3): question.card.bg, question.card.text, question.ground (Arts). Platform text field (ADR 0110; DS-05 board 8): surface.raised, border.strong, text.primary. Button L disabled (13.1): button.disabled.bg, button.disabled.text, border.strong. The keyboard is a stand-in and never ships.',
      } },
    { id: '11.2', title: 'Presenting: typing', variants: 'L D AX', screen: typed, machine: { state: 'presenting', type: 'type_answer' },
      desc: 'With text in the field, Check answer takes the primary colours. The answer is checked after normalization: case, accents, spaces, punctuation and a leading article do not matter (QT-03), so the player is never asked to format an answer. Nothing is checked while typing. At the largest text size the typed text is 32 dp in the field (the platform field’s text at 200%), and the field grows by a line when the text wraps.',
      notes: {
        'Reading order': ['Header, as 11.1', 'The question heading', '“Your answer”, edit box, “Vincent van G”', '“Check answer”, button', 'The system keyboard'],
        'Role, label, state': 'Check answer is enabled. Nothing is announced as it turns on; its state is read when focus reaches it.',
        'Focus and announcements': 'The caret stays in the field.',
        'Haptics and sound': 'Check answer and Done: tap. Keys: the system’s own.',
        'Motion': 'Check answer changes colour (opacity cross-fade, instant). Press: scale 0.98 (instant, snappy) and a 12% veil.',
        'Reduce Motion': 'Press: the veil alone.',
        'Taps': '1 to check.',
        'Reach and targets': AS,
        'Tokens and components': 'Button L primary (13.1): button.primary.bg, button.primary.text. The field, focused: a 2 dp text.primary edge.',
      } },
    { id: '11.3', title: 'Presenting: at the 256-character cap', variants: 'L D', screen: atCap, machine: { state: 'presenting', type: 'type_answer' },
      desc: 'An answer can hold 256 characters. The count appears under the field for the last 20 and says how many are left; at 0 further keys add nothing and the line also says why. It is supporting text, not an error: the answer can still be checked. The field is one line and scrolls to the caret; the frame shows the end of a long answer. Drawn with the clock in its last 5 s, the warning state, to show the two together.',
      notes: {
        'Reading order': ['Header, as 11.1, with “Timer, 4 seconds left”', 'The question heading', '“Your answer”, edit box, its text, then “0 characters left. An answer can be up to 256 characters.”', '“Check answer”, button', 'The system keyboard'],
        'Role, label, state': 'The count is the field’s supporting text, read after its value.',
        'Focus and announcements': 'Announced politely once when the count appears (“20 characters left”) and once at 0. Not on every key.',
        'Haptics and sound': 'None for the cap. tick in the last 3 s.',
        'Motion': 'The count fades in (opacity, fast). The timer ring and bar thicken and take the warning colour in the last 5 s.',
        'Reduce Motion': 'The count appears in a 150 ms fade.',
        'Taps': '1 to check.',
        'Reach and targets': AS,
        'Copy forms': '“20 characters left” / “1 character left” / “0 characters left”; “4 seconds left” / “1 second left”. Through Intl plural rules (L10N-09).',
        'Tokens and components': 'The field’s supporting text: text.secondary. TimerRing and TimerBar warning (9.1, 9.2): timer.warning, warning.fill, warning.onFill.',
      } },
    { id: '11.4', title: 'Locked', variants: 'L D', screen: locked, machine: { state: 'locked', type: 'type_answer' },
      desc: `The field is read-only on a sunken ground and keeps the text; the caret is gone. ${TWICE} The keyboard stays up through <code>locked</code> and the reveal, so nothing on the screen moves in those 650 to 850 ms; its keys do nothing. The clock stops at the tap.`,
      notes: {
        'Reading order': ['Header, as 11.1; the timer keeps its last value', 'The question heading', '“Your answer”, edit box, “Vincent van Gogh”, dimmed', '“Check answer”, button, dimmed'],
        'Role, label, state': 'The field and Check answer are not actionable. Leave quiz stays a button.',
        'Focus and announcements': 'Focus stays where it was. Nothing is announced until the reveal.',
        'Haptics and sound': 'None: tap fired with Check answer, the result fires at the reveal.',
        'Motion': 'The field’s ground changes (opacity cross-fade, instant).',
        'Reduce Motion': 'The same; nothing moves.',
        'Taps': '0: input is off.',
        'Reach and targets': AS,
        'Tokens and components': 'The field, disabled: surface.sunken, border.strong. Button L disabled (13.1).',
      } },
  ] });

board({ ...base, file: 'ds04-11-type-answer-2.dc.html', title: 'type_answer: revealing and explaining (part 2 of 2)',
  intro: 'At the reveal the field gives its place to the result tile: the AnswerButton’s result states, holding the text the player typed, with a word and a mark as well as the colour (A11Y-05). The tile is text, not a control. The keyboard and the dimmed Check answer stay for the 500 to 700 ms of the reveal so nothing moves; the keyboard closes as the explanation arrives and Next question takes the pinned place.',
  notDrawn: 'Presenting and locked: part 1. The last question (“See results”), auto-advance, the explanation for an incorrect answer, expanded and at the largest text size: board 8, the panel is the same. Empty, loading, offline: n/a, as part 1.',
  rows: [
    { id: '11.5', title: 'Revealing: correct', variants: 'L D HC AX', screen: correct, machine: { state: 'revealing', type: 'type_answer' },
      desc: 'The typed text is shown as typed, in the correct colours with the tick. The progress segment fills and the points count up (271 to 402). FE-04: 11.5d draws the keyboard still up while revealing; settle on device whether it closes on submit.',
      notes: {
        'Reading order': ['“Leave quiz”, button', '“Question 4 of 8. 3 correct, 1 incorrect.”', 'The timer, stopped', '“402 points”', 'The question heading', '“Correct. Vincent van Gogh.”, text', '“Check answer”, button, dimmed'],
        'Role, label, state': 'The result tile is one text item: the result word, then the answer. It is not a button.',
        'Focus and announcements': 'Announced once: “Correct. Vincent van Gogh.” Focus moves to the result heading when the explanation arrives.',
        'Haptics and sound': 'correct, with the correct sound; the word, the tick and the colour change with it (A11Y-13).',
        'Motion': 'The result tile fades in over the field (opacity, fast) and its mark scales from 0.6 to 1 (snappy). Points count up (opacity cross-fade per step, base).',
        'Reduce Motion': 'The tile fades in over 150 ms with no scale. The points change at once.',
        'Taps': '0: the reveal runs by itself for 500 to 700 ms.',
        'Reach and targets': 'No targets but Leave quiz, 48 × 48.',
        'Copy forms': '“402 points” / “1 point”; “3 correct” / “1 correct”.',
        'Tokens and components': 'AnswerButton result, correct (8.1): answer.correct.bg, answer.correct.text; headline; the word in footnote at 600. ProgressSegments correct (9.3). Button L disabled.',
      } },
    { id: '11.6', title: 'Revealing: correct by an accepted alias, or with a forgiven typo', screen: null, machine: { state: 'revealing', type: 'type_answer' },
      frames: [{ id: '11.6a', label: 'Light, alias', v: 'L', screen: accepted('van Gogh', 'The full answer is Vincent van Gogh.') }, { id: '11.6b', label: 'Dark, alias', v: 'D', screen: accepted('van Gogh', 'The full answer is Vincent van Gogh.') }, { id: '11.6c', label: 'Light, typo', v: 'L', screen: accepted(q.typo, 'Accepted with a typo. It’s spelled Vincent van Gogh.') }, { id: '11.6d', label: 'Dark, typo', v: 'D', screen: accepted(q.typo, 'Accepted with a typo. It’s spelled Vincent van Gogh.') }],
      desc: 'Both score as correct, in full. An alias the author accepted (“van Gogh”) is marked correct and one line under the tile gives the full answer. A typo is forgiven only where the question’s author switched tolerance on (QT-03); the line then says it was accepted and shows the spelling, so the player learns it without being marked down. A number is never forgiven a typo.',
      notes: {
        'Reading order': ['Header, as 11.5', 'The question heading', '“Correct. van Gogh. The full answer is Vincent van Gogh.”, text (or “Correct. Vincent van Goh. Accepted with a typo. It’s spelled Vincent van Gogh.”)', '“Check answer”, button, dimmed'],
        'Role, label, state': 'The tile and its line are one text item.',
        'Focus and announcements': 'Announced once: “Correct. The full answer is Vincent van Gogh.” or “Correct, with a typo. It’s spelled Vincent van Gogh.”',
        'Haptics and sound': ASR, 'Motion': 'As 11.5; the line fades in with the tile.', 'Reduce Motion': ASR, 'Taps': '0.', 'Reach and targets': ASR,
        'Tokens and components': 'As 11.5. The line: callout at 600, text.primary.',
      } },
    { id: '11.7', title: 'Revealing: incorrect', variants: 'L D HC', screen: incorrect, machine: { state: 'revealing', type: 'type_answer' },
      desc: 'The typed text takes the incorrect colours and the cross; the answer is shown under it at the same moment, with the outlined tick and “Correct answer” (§10.4). No points are added, and nothing blames the player.',
      notes: {
        'Reading order': ['Header: “Question 4 of 8. 2 correct, 2 incorrect.”', 'The question heading', '“Incorrect. Claude Monet.”, text', '“Correct answer. Vincent van Gogh.”, text', '“Check answer”, button, dimmed'],
        'Role, label, state': 'Two text items; neither is a control.',
        'Focus and announcements': 'Announced once: “Incorrect. The answer is Vincent van Gogh.”',
        'Haptics and sound': 'wrong, with the wrong sound.',
        'Motion': 'As 11.5, both tiles together.', 'Reduce Motion': ASR, 'Taps': '0.', 'Reach and targets': ASR,
        'Tokens and components': 'AnswerButton result, incorrect and revealed (8.1): answer.incorrect.bg, answer.incorrect.text, answer.revealed.bg, answer.revealed.border, answer.revealed.mark. ProgressSegments incorrect (9.3).',
      } },
    { id: '11.8', title: 'Revealing: timed out with text typed', variants: 'L D HC', screen: timedOut, machine: { state: 'revealing', type: 'type_answer' },
      desc: 'The clock reached 0 before Check answer. A timeout is no answer, even with text in the field: the device sends none, so the device and the server agree (owner ruling 2026-12-13, plan question 8; ADR 0084). The screen says so plainly: “Time’s up”, the typed text kept in the read-only field with “Not checked. Time ran out first.”, and the answer. It does not grade the text and it says nothing about speed.',
      notes: {
        'Reading order': ['Header: “Timer, time’s up”', 'The question heading', '“Time’s up”, status', '“Your answer”, edit box, “Vincent van G”, dimmed, “Not checked. Time ran out first.”', '“Correct answer. Vincent van Gogh.”, text', '“Check answer”, button, dimmed'],
        'Role, label, state': 'The field is read-only and its supporting text says the text was not checked.',
        'Focus and announcements': 'Announced once: “Time’s up. The answer is Vincent van Gogh.”',
        'Haptics and sound': 'wrong only: nothing was submitted.',
        'Motion': 'As 11.5. “Time’s up” fades in (opacity, fast).', 'Reduce Motion': ASR, 'Taps': '0.', 'Reach and targets': ASR,
        'Tokens and components': 'TimerRing and TimerBar at 0 (9.1, 9.2). The field, disabled. AnswerButton result, revealed. Status line: headline at 700, text.primary.',
      } },
    { id: '11.9', title: 'Explaining', variants: 'L D HC', screen: explaining, machine: { state: 'explaining', type: 'type_answer' },
      desc: 'The keyboard closes and the explanation takes the answer zone, at the bottom of the screen as on every type, with Next question pinned under it (§9.2). The answer line always shows the full answer, whatever the player typed. Drawn for a correct answer, the board quiz’s result for question 4. Next question cannot fire twice: it is off from the tap until the next question shows, within 300 ms.',
      notes: {
        'Reading order': ['Header, as 11.5', 'The question heading', '“Correct. Vincent van Gogh.”, heading; focus lands here', 'The explanation text', '“Source”, then the link “The Museum of Modern Art”', '“Report a problem”, button', '“Next question”, button'],
        'Role, label, state': 'The result word and the answer line are one heading. The source is a link that opens the in-app browser. Report a problem opens the report sheet (16.3; its flow is DS-07’s).',
        'Focus and announcements': 'Focus moves to the result heading and its label is read once.',
        'Haptics and sound': 'Next question: tap. Source and Report a problem: selection.',
        'Motion': 'The panel fades in and rises 8 dp (opacity and transform, base, gentle) as the keyboard closes. The next question arrives within 300 ms of the tap.',
        'Reduce Motion': 'The panel fades in over 150 ms and does not move.',
        'Taps': '1 to the next question.',
        'Reach and targets': 'Next question 380 × 56, pinned, its top at 823 of 915 dp. Report a problem and the source: 48 high, 8 apart.',
        'Tokens and components': 'ExplanationPanel (14.1): surface.raised, success, text.primary, text.secondary. Button L primary (13.1).',
      } },
  ] });
