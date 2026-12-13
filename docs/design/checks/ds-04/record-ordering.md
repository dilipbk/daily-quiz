# DS-04 record fragment: group "ordering" (boards 12 and 13)

## Index

| Board | File(s) | Frames | States drawn | Requirement IDs |
|---|---|---|---|---|
| 12 `ordering` | `ds04-12-ordering-1.dc.html` (presenting, 12.1 to 12.5), `-2` (locked and revealing, 12.6 to 12.9), `-3` (time ran out and explaining, 12.10 to 12.12) | 35 (12 + 13 + 10) | `presenting`: starting order (L D HC AX), a row picked up, tap-then-place, the Move up and Move down actions, the last 5 s (L D each). `locked` (L D). `revealing`: correct (L D HC AX), incorrect step 1 (L D HC AX), incorrect step 2 (L D HC), time ran out (L D HC). `explaining`: incorrect (L D AX), correct and time ran out (L D each) | §10.2, §7.4 QT `ordering`, §9.2, §10.3, §10.4, A11Y-01, -02, -03, -05, -07, -09 |
| 13 `OrderingRow` sheet | `ds04-13-ordering-row-1.dc.html` (states, 13.1 to 13.4), `-2` (lists, long text, Reduce Motion, 13.5 to 13.8) | 26 (12 + 14) | The 7 states while rows can move and the 4 after "Check answer", each in L D HC at the default and the largest text size; 3 rows, 6 rows and long text (L D HC AX); Reduce Motion pressed and picked up (L D) | §12.9 (new), design standards 5, A11Y-01, -03, -05, -07, -09, -11 |

Each frame of 13.1 to 13.4 is a panel that stacks the states, so 11 states × 3 themes × 2 sizes are covered by 12 frames.

## `OrderingRow` (new component; for §12.9 and DS-11)

One row of an `ordering` question (3 to 6 rows, spec §7.4). Used in the session (board 12) and in Review answers (board 18).

**Anatomy.** A tile on the category tint: the place number in a 28 dp outlined box, the row's text (`headline`, wraps, never cut), and at the end a grip, or a result mark after "Check answer". Radius `lg` (16), number box `sm` (8). Padding 8 vertical, 12 start, 16 end; gap 12. Minimum height 64 dp; rows 8 dp apart; full width.

**States and tokens.**

| State | Look | Tokens |
|---|---|---|
| idle | white tile, grip | `answer.idle.bg`, `answer.idle.text`, `answer.idle.mark`; a 2 dp `border` edge in high contrast |
| pressed | idle plus a 12% veil of its ink, scale 0.98 | no fill token (as AnswerButton) |
| keyboard focus | idle plus a 3 dp ring, 3 dp outside | `focus.ring` |
| picked up (drag) | 3 dp ink edge, scale 1.02, turn −1°, the float shadow | `answer.selected.bg`, `answer.selected.border` |
| selected to place (tap) | 3 dp ink edge, "Tap a place" under the text, no grip | `answer.selected.*` |
| drop target | not a row: a dashed outline in the place the picked-up row would take | `border.strong`, `text.secondary` |
| disabled | dashed edge, dimmed | `answer.disabled.*`, `border.strong` |
| locked | solid ink, no grip | `answer.locked.*` |
| correct | success fill, tick | `answer.correct.*` |
| incorrect | error fill, cross | `answer.incorrect.*` |
| revealed | outline, tick: a row moved to its right place | `answer.revealed.*` |

No new token.

**Largest text.** The text scales uncapped and wraps; the number box caps at 1.6×; the grip is dropped (as buttons drop icons, DS-03 13.2); result marks stay. Words break only when one word is wider than the row.

**Accessibility.** A list ("Your order") of list items. Label "{item}, {place} of {count}", plus the state ("Picked up", "Selected to move", "Correct place", "Incorrect place, belongs at {place}", "Correct order"). The number, grip and marks are hidden. A11Y-09 is met three ways: drag; tap a row then tap its new place; the accessibility actions "Move up" and "Move down" (the first row has only "Move down", the last only "Move up"). After a move one line is announced ("Tokyo, moved up. Now 1 of 4."). With a hardware keyboard: Space picks, arrows move, Space places, Enter checks. After "Check answer" rows are dimmed and the actions are removed. Target: the whole row, at least 380 × 64.

**Motion.** Press: scale 0.98 and veil (`instant`, `snappy`). Pick up: scale, turn, shadow (`instant`, `snappy`); the row follows the finger. Rows giving way slide (`fast`). Drop settles (`fast`, `snappy`). Results fade in (`fast`), marks scale 0.6 to 1 (`snappy`); a row moving to its right place slides (`base`, `gentle`). Reduce Motion: veil only; ink edge only; rows change place at once under one 150 ms fade.

**Haptics.** `selection` on pick up, select, each place passed (at most one per 100 ms) and each action. `correct` or `wrong` come from the screen, once.

## Decisions made here

1. **"Check answer" is live from the start.** Checking an untouched order is a wrong answer, not an error; there is no disabled first state to explain.
2. **Graded as a whole.** Spec §7.4 names no part score for `ordering`; the reveal still marks each row, so the player sees which places were right.
3. **The incorrect reveal has two steps inside the 500 to 700 ms of §10.4:** each row marked in the player's order (about 300 ms), then the misplaced rows slide to the right order and take the `revealed` outline.
4. **A word stands above the list during `revealing`** ("Correct", "Incorrect", "Time's up"), because rows carry marks, not words (A11Y-05). It is not a live region: the result is spoken once, when focus lands on the ExplanationPanel's heading (DS-03 14.1).
5. **Timeout** (owner ruling 2026-12-13, question 8): the right order in the `revealed` state, "Time's up" in ink, the player's rows not marked; the progress segment is incorrect.
6. **`locked` keeps the button's look** for its 150 ms and ignores taps; the rows turn to ink. In `revealing` the pinned bar is empty but keeps its height.
7. **A row lifts on movement, with no long press.** Tap and drag are told apart by movement, so tap-then-place and drag share the row.
8. **The session screen sits on the category tint** (DS-03 8.1: "a white tile on the category tint"; §9.2 category theming). Check that board 8 does the same.
9. **Largest-text frames in dark and high contrast** exist on board 13 only (design standards 5.3); lib's `AX` variant is light.

## Wrappers over `lib.mjs` (lib is frozen; in `g-ordering.mjs`)

`orow` wraps `orderingRow`: "Tap a place" goes under the text, not at the end of the row (it squeezed the text to one letter per line at the largest size); `overflow-wrap: anywhere` becomes `break-word` with hyphens; the grip is dropped at the largest size. Board 18 should import `orow` and `olist` from `g-ordering.mjs`, or lib should take the three fixes.

## Open points

- Whether `ordering` should ever give part credit is ENG's and the spec's; drawn as all-or-nothing.
- A CMS rule that keeps a row under about 60 characters is proposed for DS-08 (13.7).
- The TalkBack and VoiceOver actions menu on 12.4 is a stand-in for system UI. How React Native exposes the two actions (`accessibilityActions` with `onAccessibilityAction`) was written from knowledge, not checked against the docs in this session: FE-04 verifies it on a device with TalkBack.
- The hint line is one more string at the largest size (five lines); it stays because a first-time player has no other cue for tap-then-place.

## Edge cases

- Duplicate and retry: written on 12.1, 12.6 and 12.11. "Check answer" and "Next question" fire once; nothing moves in `locked`.
- A row held at the deadline drops back, then the timeout reveal runs (12.10).
- Six rows or large text: the question and list scroll together above the pinned button; a dragged row scrolls the list near an edge (13.6).
- Screen reader: a drag is not offered; the hint changes to name the actions (12.1).
- Reduce Motion: 13.8, and beside every animation on board 12.

## Handoff notes

- **FE-03 / FE-04 (session, question types):** the list is one gesture area; movement over a few dp starts a drag, a tap selects. Order changes are local state until `SUBMIT`; a `TIMEOUT` sends `answer: null` whatever the rows show (ADR 0084). Row slides run on the UI thread (transform only). Give each row `accessibilityActions` for the two moves and announce the result of each.
- **FE-06 (review):** uses the row in `correct`, `incorrect` and `revealed`, not movable.
- **DS-11:** add `OrderingRow` to the component list with the table above; copy keys are in `copy-ordering.tsv`.
