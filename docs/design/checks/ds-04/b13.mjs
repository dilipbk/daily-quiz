import { board } from './lib.mjs';
import { panel, themed, olist, orow as orderingRow } from './g-ordering.mjs';

const row = (ctx, state, o = {}) => orderingRow(ctx, o.label ?? 'Tokyo', o.pos ?? 2, state, { of: 4, ...o });
const moving = (ctx) => panel(ctx, [
  ['idle', row(ctx, 'idle')], ['pressed: 12% veil of its own ink, scale 0.98', row(ctx, 'pressed')], ['keyboard focus: 3 dp focus.ring, 3 dp outside', row(ctx, 'focus')],
  ['picked up (drag): lifted, 3 dp ink edge', `<div style="padding: 4px 4px 12px">${row(ctx, 'picked')}</div>`], ['selected to place (tap): 3 dp ink edge, “Tap a place” under the text', row(ctx, 'selected')],
  ['drop target: the place the picked-up row would take', orderingRow(ctx, 'Place 2', 2, 'target')], ['disabled: dashed edge, as a disabled Button', row(ctx, 'disabled')]]);
const results = (ctx) => panel(ctx, [
  ['locked: solid ink while grading, at least 150 ms', row(ctx, 'locked')], ['correct: in the right place', row(ctx, 'correct')],
  ['incorrect: in the wrong place', row(ctx, 'incorrect', { right: 3 })], ['revealed: moved to its right place', row(ctx, 'revealed', { pos: 3 })]]);
const list = (items, after) => (ctx) => panel(ctx, [['presenting', olist(ctx, items.map((l) => [l, 'idle']))], ...(after ? [['after the reveal', olist(ctx, after)]] : [])], { gap: 24 });

const AGES = ['Iron Age', 'Stone Age', 'Bronze Age'];
const PLANETS = ['Mars', 'Venus', 'Saturn', 'Mercury', 'Jupiter', 'Earth'];
const LONG = ['The Declaration of the Rights of Man and of the Citizen is adopted', 'The Bastille falls', 'Napoleon Bonaparte takes power in the coup of 18 Brumaire', 'Louis XVI is tried and executed'];
const LONG_AFTER = [['The Bastille falls', 'correct'], ['Louis XVI is tried and executed', 'incorrect', { right: 3 }], ['The Declaration of the Rights of Man and of the Citizen is adopted', 'incorrect', { right: 2 }], ['Napoleon Bonaparte takes power in the coup of 18 Brumaire', 'correct']];

const SAME = { 'Focus and announcements': 'As 13.1.', 'Haptics and sound': 'As 13.1.', 'Motion': 'As 13.1.', 'Reduce Motion': 'As 13.1; drawn on 13.8.', 'Taps': 'As 13.1.' };

const B = { n: 13, short: 'OrderingRow', reqs: 'QT (ordering, §7.4), §12.9 (new component), A11Y-01, A11Y-03, A11Y-05, A11Y-07, A11Y-09, A11Y-11, design standards 5',
  intro: 'A new component, approved by the PM: one row of an <code>ordering</code> question (3 to 6 rows, spec §7.4). §12.9 had no part for it (DS-03 open point 12): an AnswerButton is a choice, a row is a position. It is used on two screens, the session (board 12) and Review answers (board 18), and takes no new token: it reuses the answer tokens, border.strong and focus.ring. A row is a white tile on the category tint with its place number at the start and a grip at the end. Three ways to move it, so no player needs a drag (A11Y-09): drag, tap a row then tap its new place, and the “Move up” and “Move down” accessibility actions. Listed for DS-11.',
  notDrawn: 'Loading, empty, error, offline and slow: n/a, a row has no content of its own to load; the question’s states are on boards 7 and 8. Hover: n/a on phones; a pointer on a tablet shows the pressed veil at 8%. The row in the session: board 12. The row in Review answers: board 18.',
};
const rows = [
    { id: '13.1', title: 'States while the player can move rows', frames: themed('13.1', moving),
      desc: 'Seven states. Idle, pressed and keyboard focus share the idle tile. Picked up and selected to place share the 3 dp ink edge of AnswerButton’s selected state (answer.selected.*): the first is under a finger and lifts, the second waits for a second tap and says so in words. The drop target is not a row: it is the dashed outline of the place a picked-up row would take. Disabled is the dashed edge of a disabled Button (DS-03 13.1), so it reads apart from idle in high contrast too.',
      notes: {
        'Reading order': ['One item per row: the text, then “2 of 4”, then its state: “Tokyo, 2 of 4”', 'The place number, the grip and “Tap a place” are hidden: the label carries them', 'The drop target is hidden: a drag is not offered to a screen reader'],
        'Role, label, state': 'List item inside a list named “Your order”. Label: “Tokyo, 2 of 4”. States added to the label: “Picked up”, “Selected to move”. Disabled: dimmed, and the actions are removed. Accessibility actions on every movable row: “Move up” and “Move down” (the first row has only “Move down”, the last only “Move up”). With a hardware keyboard: Tab or arrow keys move focus, Space selects the row, arrow up and down move it, Space places it (A11Y-11).',
        'Focus and announcements': 'Focus stays on the row as it moves. After a move, announced once: “Tokyo, moved up. Now 1 of 4.” After a tap-to-place: “Tokyo, now 3 of 4.” Nothing is announced during a drag.',
        'Haptics and sound': 'Pick up, select and each “Move up” or “Move down”: selection. Each place a dragged row passes: selection, at most one per 100 ms (rule 3.7). No sound.',
        'Motion': 'Press: scale 0.98 and the 12% veil (instant, snappy). Pick up: scale 1.02, turn −1°, the float shadow (transform and opacity, instant, snappy); the row follows the finger. Rows that give way slide one place (transform, fast). Drop: the row settles into its place (transform, fast, snappy).',
        'Reduce Motion': 'Press: the veil alone. Pick up: the 3 dp ink edge alone; no scale, turn or shadow. Rows that give way change place at once; a 150 ms fade marks the row that moved (13.8).',
        'Taps': 'Drag: 1 gesture per move. Tap to place: 2 taps per move. Actions: 1 per step.',
        'Reach and targets': 'Full width (380 dp in the session), at least 64 dp high; the whole row is the target and the drag handle. Rows are 8 dp apart. The grip is a 24 dp drawing, not a separate target.',
        'Copy forms': '“Tokyo, 2 of 4” / “1 of 3”: place and count through Intl number formatting; no plural form is needed.',
        'Tokens and components': 'answer.idle.bg, answer.idle.text, answer.idle.mark (grip), answer.selected.bg, answer.selected.border, answer.disabled.bg, answer.disabled.text, border.strong (target and disabled edge), focus.ring. Text headline; place number footnote 700, tabular; “Tap a place” caption 700. Padding 8 and 12 to 16; gap 12. Radius lg (16); number box radius sm (8). Shadow: the one float level, picked up only.',
      } },
    { id: '13.2', title: 'The same states at the largest text size', frames: themed('13.2', moving, true),
      desc: 'AX5 or 200%, whichever is bigger. The text wraps inside the row and the row grows; nothing truncates. The place number is chrome and caps at 1.6×. The grip is dropped, as buttons drop their icons at these sizes (DS-03 13.2): the whole row is still the handle. “Tap a place” is content and scales uncapped, on its own line under the text.',
      notes: { 'Reading order': 'As 13.1.', 'Role, label, state': 'As 13.1.', ...SAME, 'Reach and targets': 'Rows grow with their text: 80 dp and more. Still 8 dp apart.', 'Tokens and components': 'As 13.1. Type scales per token (DS-03 decision 7).' } },
    { id: '13.3', title: 'States after “Check answer”', frames: themed('13.3', results),
      desc: 'Locked is the solid ink of AnswerButton’s locked state: the order is being graded and nothing moves. After grading, each row says whether it sat in the right place: correct is the success fill with a tick, incorrect the error fill with a cross. A row that then moves to its right place is revealed: an outline with a tick, as AnswerButton marks the right option the player did not pick. Every result is a shape, a word in the label and a colour (A11Y-05).',
      notes: {
        'Reading order': ['One item per row: “Tokyo, 2 of 4, Incorrect place, belongs at 3”', 'The marks are hidden: the label carries the result'],
        'Role, label, state': 'List item, dimmed (not actionable); the move actions are removed. Labels: locked “Tokyo, 2 of 4”; correct “…, Correct place”; incorrect “…, Incorrect place, belongs at 3”; revealed “Tokyo, 3 of 4, Correct order”.',
        'Focus and announcements': 'The result is announced once, by the screen (board 12): “Incorrect. The order is London, Rio de Janeiro, Tokyo, Paris.” Rows do not announce on their own.',
        'Haptics and sound': 'None from the row. The screen plays correct or wrong once at the reveal.',
        'Motion': 'The result fill fades in (opacity, fast) and the mark scales from 0.6 to 1 (snappy). A row moving to its right place slides (transform, base, gentle).',
        'Reduce Motion': 'The result fades in over 150 ms; no scale. Rows change place at once under one 150 ms fade.',
        'Taps': 'None: the rows are not controls after “Check answer”.',
        'Reach and targets': 'Not targets. Same size as 13.1 so nothing jumps between states.',
        'Tokens and components': 'answer.locked.bg, answer.locked.text; answer.correct.bg, answer.correct.text; answer.incorrect.bg, answer.incorrect.text; answer.revealed.bg, answer.revealed.border, answer.revealed.mark, answer.revealed.text.',
      } },
    { id: '13.4', title: 'After “Check answer”, at the largest text size', frames: themed('13.4', results, true),
      desc: 'The mark stays at the end of the row and caps at 1.6×; the text wraps beside it.',
      notes: { 'Reading order': 'As 13.3.', 'Role, label, state': 'As 13.3.', 'Focus and announcements': 'As 13.3.', 'Haptics and sound': 'As 13.3.', 'Motion': 'As 13.3.', 'Reduce Motion': 'As 13.3.', 'Taps': 'None.', 'Reach and targets': 'As 13.2.', 'Tokens and components': 'As 13.3.' } },
    { id: '13.5', title: 'Three rows: the shortest list', variants: 'L D HC AX', screen: list(AGES),
      desc: 'Spec §7.4 allows 3 to 6 rows. Three rows keep the 64 dp minimum; they do not stretch to fill the answer zone, so a row is the same part at every count.',
      notes: { 'Reading order': ['“Your order”, list, 3 items', '“Iron Age, 1 of 3”', '“Stone Age, 2 of 3”', '“Bronze Age, 3 of 3”'], 'Role, label, state': 'As 13.1. The first row offers “Move down” only, the last “Move up” only.', ...SAME, 'Reach and targets': '3 rows and 2 gaps: 208 dp at the default size.', 'Copy forms': '“1 of 3”.', 'Tokens and components': 'As 13.1.' } },
    { id: '13.6', title: 'Six rows: the longest list', variants: 'L D HC AX', screen: list(PLANETS),
      desc: 'Six rows and five gaps are 424 dp: with a two-line question they fit a 915 dp screen above the pinned “Check answer”. When they do not, at larger text sizes or with a long question, the question and the list scroll together above the pinned button, and a dragged row scrolls the list as it nears an edge.',
      notes: { 'Reading order': ['“Your order”, list, 6 items', 'Each row in turn: “Mars, 1 of 6” to “Earth, 6 of 6”'], 'Role, label, state': 'As 13.1.', ...SAME, 'Motion': 'As 13.1. Near the top or bottom edge a dragged row scrolls the list at a steady speed; under Reduce Motion the same, since it follows the finger.', 'Reach and targets': '6 rows and 5 gaps: 424 dp at the default size.', 'Copy forms': '“1 of 6”.', 'Tokens and components': 'As 13.1.' } },
    { id: '13.7', title: 'Long text', variants: 'L D HC AX', screen: list(LONG, LONG_AFTER),
      desc: 'A row’s text wraps to as many lines as it needs and is never cut (A11Y-03); the number and the mark stay centred on the row. At the largest text size the mark sits under the number, so the text keeps the row’s width and a line breaks between words; a word is broken only when it alone is wider than the row. Authors are asked to keep a row under about 60 characters (a CMS rule for DS-08; proposed).',
      notes: { 'Reading order': ['“Your order”, list, 4 items', 'Each row in turn, the whole text, then its place', 'After the reveal: “Louis XVI is tried and executed, 2 of 4, Incorrect place, belongs at 3”'], 'Role, label, state': 'As 13.1 and 13.3.', ...SAME, 'Reach and targets': 'Rows grow in 24 dp line steps from 64 dp.', 'Tokens and components': 'As 13.1 and 13.3.' } },
    { id: '13.8', title: 'Reduce Motion: pressed and picked up', variants: 'L D', screen: (ctx) => panel(ctx, [['pressed: the veil alone', row(ctx, 'pressed', { rm: true })], ['picked up: the 3 dp ink edge alone, over its drop target', `${orderingRow(ctx, 'Place 2', 2, 'target')}<div style="margin-top: -40px; margin-left: 12px">${row(ctx, 'picked', { rm: true })}</div>`]]),
      desc: 'With Reduce Motion on, nothing scales, turns or gains a shadow. The picked-up row still follows the finger: that is the player’s own movement, not an animation.',
      notes: { 'Reading order': 'As 13.1.', 'Role, label, state': 'As 13.1.', 'Focus and announcements': 'As 13.1.', 'Haptics and sound': 'As 13.1: haptics do not depend on Reduce Motion.', 'Motion': 'None beyond the row following the finger.', 'Reduce Motion': 'This row. Rows that give way change place at once; the dropped row fades in over 150 ms.', 'Taps': 'As 13.1.', 'Reach and targets': 'As 13.1.', 'Tokens and components': 'As 13.1, without the float shadow.' } },
  ];
// Two parts: one board may not pass the canvas's 8000 px.
board({ ...B, file: 'ds04-13-ordering-row-1.dc.html', title: 'OrderingRow: states (part 1 of 2)', rows: rows.slice(0, 4) });
board({ ...B, file: 'ds04-13-ordering-row-2.dc.html', title: 'OrderingRow: lists, long text, Reduce Motion (part 2 of 2)', rows: rows.slice(4) });
