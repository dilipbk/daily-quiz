import { board, appBar, button, line, ann, ty, RESULT } from './lib.mjs';
import { scrollPhone, item, summary } from './g-review.mjs';

const head = (ctx, n) => appBar(ctx, 'Review answers', { back: true, backLabel: 'Navigate up', sub: 'Today’s quiz · Sunday, December 13', an: n });
const HARD = ['c', 'c', 'i', 'c', 'i', 'c', 't', 'c'];
const ALL = Array(8).fill('c');
const PICK = { 2: { pick: 'Bangladesh' }, 3: { pick: 'van Gogh', answerLine: 'Full answer: Vincent van Gogh' }, 6: { pick: 'Buzz Aldrin' } };
const it = (ctx, i, res = RESULT[i], o = {}) => item(ctx, i, res, { ...PICK[i], ...o });
const again = (ctx, n) => `<div style="display: flex; flex-direction: column; gap: 8px; padding-top: 8px">${ann(ctx, n, button(ctx, 'Play again for practice', { variant: 'secondary', icon: 'reload' }))}${line(ctx, 'footnote', 'Practice earns no XP and doesn’t change today’s score or streak.', { color: ctx.c('text.secondary'), style: 'text-align: center;' })}</div>`;
// A frame shows the list from one item on; the largest-text frame shows fewer items, the list goes on below it.
const list = (o) => (ctx) => { const s = { top: head(ctx, o.an ? 1 : 0), body: o.body(ctx).join('') }; return ctx.ax ? s : scrollPhone(ctx, s); };

const SAME = { 'Haptics and sound': 'As 18.1.', 'Motion': 'As 18.1.', 'Reduce Motion': 'As 18.1.', 'Taps': 'As 18.1.' };

const top = { id: '18.1', title: 'Default: the top of the list', variants: 'L D HC AX',
  screen: list({ an: true, body: (ctx) => [ann(ctx, 2, summary(ctx, RESULT, 'Questions 3 and 7 were incorrect.')), it(ctx, 0, 'c', { an: [3, 4, 5] }), ...(ctx.ax ? [] : [it(ctx, 1)])] }),
  desc: 'Opened by “Review answers” on the results (board 17) or on Today’s completed card (board 3). One list, in the quiz’s order: every question with the player’s answer, the correct answer where it differs, the explanation, its source and Report a problem (RES-03). Nothing is collapsed: the review is for reading. The screen has no primary action; “Play again for practice” closes the list (18.5). The list scrolls; the largest-text frame shows the first item, and the rest follow in the same pattern.',
  notes: {
    'Reading order': ['“Navigate up”, button', '“Review answers”, heading; then “Today’s quiz, Sunday, December 13”', '“6 of 8 correct. Questions 3 and 7 were incorrect.”, one item; the grid is hidden', '“Question 1 of 8, Science. Correct. Which planet has the most known moons?”, heading (level 3)', '“Your answer: Saturn. Correct.”, one item', 'The explanation; “Source: NASA Solar System Exploration”, link; “Report a problem”, button', 'The next question’s heading, and so on to question 8'],
    'Role, label, state': 'Each question is a heading, so a screen-reader user moves question to question with the headings rotor or TalkBack’s heading navigation. The heading’s label carries the result (“Correct”, “Incorrect”, “No answer”); the panel’s own result line is then hidden from the reader, so the result is said once. Answer rows are text, not buttons: AnswerButton’s result states, with “Your answer” or “Correct answer” read first. Category and result icons are hidden; the word carries the result (A11Y-05).',
    'Focus and announcements': 'On arrival focus goes to the heading “Review answers”. Back from the in-app browser or the report sheet, focus returns to the link or button that opened it. Nothing changes in place, so nothing is announced.',
    'Haptics and sound': 'Source link and Report a problem: selection. Navigate up: the platform’s own. No sound.',
    'Motion': 'The screen arrives by the platform’s push. The list does not animate in. Press: scale 0.98 (instant, snappy) plus a 12% veil of the control’s own ink.',
    'Reduce Motion': 'The platform’s own cross-fade; press shows the veil alone.',
    'Taps': '1 from the results; 2 from Today (the completed card’s “Review answers”). 1 to a source, 1 to the report sheet (DS-03 16.3; its flow is DS-07’s).',
    'Reach and targets': 'Navigate up 48 × 48. Source link row and Report a problem: 48 high, start-aligned, at least 8 dp apart. Answer rows are 64 high but are not targets.',
    'Copy forms': '“6 of 8 correct” / “1 of 1 correct”; “Questions 3 and 7 were incorrect.” / “Question 3 was incorrect.” / “Questions 2, 3 and 7 were incorrect.” (Intl.ListFormat); “Question 1 of 8”. The date by Intl.DateTimeFormat (weekday, month, day).',
    'Tokens and components': 'Native top app bar with the up arrow (16.2); QuestionView compact: category.<id>.fill and onFill, radius cutPaperM, type footnote and headline; AnswerButton in correct, incorrect, revealed and disabled (8.1), 64 high; ExplanationPanel expanded (14.1); Button tertiary (13.1); result cells as on the daily card (10.1). Space: sm between an item’s parts, md between items.',
  } };
const picture = { id: '18.2', title: 'An incorrect answer with pictures, and an accepted spelling', variants: 'L D HC AX',
  screen: list({ an: true, body: (ctx) => [it(ctx, 2, 'i', { an: [2, 3, 4] }), ...(ctx.ax ? [] : [it(ctx, 3, 'c', { an: [5, 6] })])] }),
  desc: 'The list scrolled to question 3. An incorrect <code>image_choice</code> item shows the player’s picture and the correct one, each with its name: once the answer is known the pictures’ alt text names them (A11Y-10). Question 4 is <code>type_answer</code>: the row shows what the player typed, and “Full answer” gives the canonical answer when an alias or a forgiven typo was accepted. This is the densest item, so it carries the largest-text frame.',
  notes: {
    'Reading order': ['“Navigate up”; “Review answers”, heading', '“Question 3 of 8, Geography. Incorrect. Which of these is the flag of Japan?”, heading', '“Your answer: Bangladesh, flag of Bangladesh. Incorrect.” then “Correct answer: Japan, flag of Japan.”', 'The explanation; “Source: CIA World Factbook”, link; “Report a problem”, button', '“Question 4 of 8, Arts. Correct. Who painted The Starry Night?”, heading', '“Your answer: van Gogh. Correct. Full answer: Vincent van Gogh.”; the explanation; the source; “Report a problem”'],
    'Role, label, state': 'Incorrect is an outline-free red row with a cross and the word; the correct answer is the revealed row with a ringed tick: shape and words, not colour alone (A11Y-05). Each picture is an image labelled “Flag of Japan”; in the session, before the answer, the same picture has a label that does not give the answer away.',
    'Focus and announcements': 'As 18.1.',
    ...SAME,
    'Reach and targets': 'As 18.1. Picture rows are 64 high at the default size; the picture is 60 × 40 and takes its own line at 168 × 112 at the largest text, so it grows with the words (2.8×).',
    'Tokens and components': 'As 18.1, with AnswerButton image (8.2) in its incorrect and revealed states at list size: answer.incorrect.*, answer.revealed.*.',
  } };
const order = { id: '18.3', title: 'An ordering answer', variants: 'L D HC',
  screen: list({ an: true, body: (ctx) => [it(ctx, 4, 'c', { an: [2, 3, 4] }), it(ctx, 5)] }),
  desc: 'The list scrolled to question 5. An <code>ordering</code> answer is the player’s order as OrderingRow in its result states, numbered. With every row in place there is no second list.',
  notes: {
    'Reading order': ['“Navigate up”; “Review answers”, heading', '“Question 5 of 8, Sports. Correct. Put these Summer Olympics in order, earliest first.”, heading', '“Your order”, then a list of 4: “London, 1 of 4, correct place” to “Paris, 4 of 4, correct place”', 'The explanation; “Source: International Olympic Committee”, link; “Report a problem”, button', 'Question 6, as 18.1'],
    'Role, label, state': 'The rows are a list of four items, not movable: no grip, no actions. Each row reads its text, its place and its result.',
    'Focus and announcements': 'As 18.1.',
    ...SAME,
    'Reach and targets': 'As 18.1. Rows are 64 high, 8 dp apart; not targets.',
    'Tokens and components': 'As 18.1, with OrderingRow correct (new in DS-04, board 13): answer.correct.*.',
  } };
const hard = { id: '18.4', title: 'An ordering answer out of place, and a question that ran out of time', variants: 'L D HC',
  frames: ['L', 'D', 'HC'].flatMap((v, k) => [
    { id: `18.4${'ace'[k]}`, label: `${{ L: 'Light', D: 'Dark', HC: 'High contrast' }[v]} · question 5`, v, screen: list({ an: v === 'L', body: (ctx) => [it(ctx, 4, 'i', { order: ['London', 'Tokyo', 'Rio de Janeiro', 'Paris'], an: [2, 3, 4] })] }) },
    { id: `18.4${'bdf'[k]}`, label: `${{ L: 'Light', D: 'Dark', HC: 'High contrast' }[v]} · question 7`, v, screen: list({ body: (ctx) => [it(ctx, 6, 't'), it(ctx, 7)] }) }]),
  desc: 'Another day’s result: 5 of 8, with question 5 out of order and question 7 unanswered. A row out of place carries a cross and “Belongs at 3”, so the player’s order and the correct order are one list. A question that ran out of time shows “No answer” as an empty dashed row and the correct answer under it; the panel says “Time’s up”, with no blame (owner ruling 2026-12-13, plan question 8). The summary for this result reads “5 of 8 correct. Question 5 was incorrect. Question 7 had no answer.”',
  notes: {
    'Reading order': ['“Navigate up”; “Review answers”, heading', '“Question 5 of 8, Sports. Incorrect. Put these Summer Olympics in order, earliest first.”, heading', '“Your order”, a list of 4: “London, 1 of 4, correct place”; “Tokyo, 2 of 4, incorrect place, belongs at 3”; “Rio de Janeiro, 3 of 4, incorrect place, belongs at 2”; “Paris, 4 of 4, correct place”', 'The explanation; the source; “Report a problem”', 'Second frame: “Question 7 of 8, History. No answer. Who was the first person to walk on the Moon?”, heading; “Your answer: no answer.”; “Correct answer: Neil Armstrong.”; “Time’s up.” is hidden (the heading has said it); the explanation; the source; “Report a problem”'],
    'Role, label, state': 'Out of place: the incorrect row (cross, the words “Belongs at 3”). No answer: the disabled row’s dashed outline with the words “No answer”; it is text, never a control. Neither depends on colour.',
    'Focus and announcements': 'As 18.1.',
    ...SAME,
    'Reach and targets': 'As 18.1.',
    'Copy forms': '“Belongs at 3” takes the place as a number (1 to 6). “Question 7 had no answer.” / “Questions 6 and 7 had no answer.”',
    'Tokens and components': 'As 18.3, with OrderingRow incorrect (answer.incorrect.*) and AnswerButton disabled (answer.disabled.*, border.strong) for “No answer”.',
  } };
const end = { id: '18.5', title: 'The end of the list: play again for practice', variants: 'L D',
  screen: list({ an: true, body: (ctx) => [it(ctx, 7, 'c', { an: [2] }), again(ctx, 3)] }),
  desc: 'After question 8 the list closes with the one action the review offers: replaying today’s quiz in Practice (DLY-03, PLAY-02). It is a secondary button: the scored attempt is done, and a replay earns no XP and changes neither the score nor the streak, which the line under it says before the tap. It starts the session at <code>loading</code> (board 7) in Practice; leaving that session uses the Practice wording of the exit alert (board 15).',
  notes: {
    'Reading order': ['“Navigate up”; “Review answers”, heading', '“Question 8 of 8, Geography. Correct. Which is the longest river in Africa?”, heading; the answer; the explanation; the source; “Report a problem”', '“Play again for practice”, button; then “Practice earns no XP and doesn’t change today’s score or streak.”'],
    'Role, label, state': 'The button’s hint is the line under it, so the player hears the terms with the action. Offline the button still works when the quiz is on the phone (a played daily always is).',
    'Focus and announcements': 'As 18.1.',
    'Haptics and sound': 'Play again for practice: tap. No sound.',
    'Motion': 'As 18.1.', 'Reduce Motion': 'As 18.1.',
    'Taps': '1 to the first question of the practice replay (after the intro, board 7).',
    'Reach and targets': 'Play again for practice: 380 × 56, at least 8 dp under Report a problem.',
    'Tokens and components': 'Button secondary L (13.1): button.secondary.*; type footnote, text.secondary.',
  } };
const perfect = { id: '18.6', title: 'Every answer correct', variants: 'L D',
  screen: list({ an: true, body: (ctx) => [ann(ctx, 2, summary(ctx, ALL, 'Every answer was correct.')), it(ctx, 0, 'c'), it(ctx, 1, 'c')] }),
  desc: 'A perfect result. The summary says so in one plain line; the list is the same, because the explanations are still worth reading. There is no empty state: a review exists only for a finished session, which always has questions.',
  notes: {
    'Reading order': ['“Navigate up”; “Review answers”, heading', '“8 of 8 correct. Every answer was correct.”, one item', 'Question 1, as 18.1, and so on'],
    'Role, label, state': 'As 18.1.', 'Focus and announcements': 'As 18.1.',
    ...SAME,
    'Reach and targets': 'As 18.1.',
    'Copy forms': '“8 of 8 correct” / “1 of 1 correct”.',
    'Tokens and components': 'As 18.1.',
  } };

const common = { n: 18, short: 'Review', reqs: 'RES-03, RES-02, DLY-03, PLAY-02, PLAY-05, A11Y-01, A11Y-03, A11Y-05, A11Y-10',
  notDrawn: 'Loading: n/a, the session’s questions, answers and explanations are on the phone. Empty: n/a, a review exists only for a finished session. Error and offline: n/a for the list (nothing is fetched); a source link that cannot open offline is the in-app browser’s own error page. Slow: n/a. The report sheet is DS-03 16.3 and its flow is DS-07’s. The practice session is boards 7 to 16.' };
const intro = 'Review answers (RES-03): every question of the finished quiz with the player’s answer, the correct answer, the explanation, its source and Report a problem. It is a pushed screen with the native header; the up arrow and Android back return to where it was opened (the results, or Today). Items reuse the session’s parts in their result states, so a row here looks like the row the player saw at the reveal.';
board({ ...common, file: 'ds04-18-review-1.dc.html', title: 'Review answers (part 1 of 2)', intro, rows: [top, picture] });
board({ ...common, file: 'ds04-18-review-2.dc.html', title: 'Review answers (part 2 of 2)', intro: 'The other item types, a harder day, the end of the list and a perfect result. Part 1 holds the default and the largest-text frames.', rows: [order, hard, end, perfect] });
