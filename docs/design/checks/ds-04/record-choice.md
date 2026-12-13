# Record fragment: group "choice" (boards 8 and 9)

## Index

| board | file(s) | frames | states drawn | requirement IDs |
|---|---|---|---|---|
| 8 Session: `single_choice` | `ds04-08-single-choice-1.dc.html` to `-5.dc.html` (generator `b08.mjs`) | 47 | `presenting` (8.1 running, 8.2 last 5 s, 8.3 Untimed, 8.4 Extended ×1.5, 8.5 long question, 8.6 picture, 8.7 picture slow and failed); `locked` (8.8, with the pressed frame); `revealing` (8.9 correct, 8.10 incorrect, 8.11 timed out); `explaining` (8.12 correct and collapsed, 8.13 incorrect and open, 8.14 timed out, 8.15 last question, 8.16 auto-advance on) | §9.2, §10.2, §10.3, §10.4, §10.5, A11Y-01, -02, -03, -04, -05, -07, -08, -10, -13 |
| 9 Session: `true_false` | `ds04-09-true-false.dc.html` (generator `b09.mjs`) | 18 | `presenting` (9.1); `locked` (9.2); `revealing` (9.3 correct, 9.4 incorrect, 9.5 timed out); `explaining` (9.6) | §9.2, §10.2, §10.3, §10.4, A11Y-01, -02, -03, -05, -07 |

Parts of board 8: 1 `presenting` (8.1 to 8.4, 11 frames); 2 long text and pictures (8.5 to 8.7, 9 frames); 3 `locked` and `revealing` (8.8 to 8.11, 14 frames); 4 `explaining` (8.12, 8.13, 7 frames); 5 `explaining` at the end and with auto-advance (8.14 to 8.16, 6 frames). Largest text: 8.1d, 8.5c, 8.9d, 8.12d, 9.1d, 9.3d. High contrast: every row that carries the warning, correct or incorrect colour (8.1, 8.2, 8.8 to 8.13; 9.1, 9.3 to 9.5). All boards build with 0 layout issues.

## Measured

- Answers' zone on `single_choice` (frame 8.1a): top of the first answer at 503 of 915 dp, so 412 dp, 45% of the screen. Written on board 8 (plan question 12).
- Answers' zone on `true_false` (9.1a): 220 dp, 24%. The lower tile sits where the fourth tile of board 8 sits.
- Answer tiles 380 × 88 dp. Next question and See results 380 × 56 dp, pinned, top at 823 of 915 dp.

## Decisions

1. **A tap on a choice submits at once** (PM ruling, plan question 13). `selected` is n/a on touch and is listed so in each board's "States not drawn"; it belongs to the hardware-keyboard frame of board 16.
2. **The clock stops at the tap** and the ring holds its seconds through `locked`, `revealing` and `explaining`. It does not switch to the paused mark, which is kept for a paused session and the media wait.
3. **Timeout** (owner ruling 2026-12-13, plan question 8): "Time's up" as a status line above the answers in `revealing` and as the result heading in `explaining`, in the text colour with a clock, not the error colour. The progress segment takes the incorrect mark, because the result grid has two marks.
4. **Slow media** (PM ruling, plan question 7): the question and answers show at once; "Still loading" after 2 s; the clock waits in its paused state for up to 5 s; then alt text and "Reload picture". The answers are tappable throughout. The wait is logged as pause time.
5. **Auto-advance** (8.16): one line of text, no on-screen countdown (design standards 3.6); Next question stays. It waits for the tap after an incorrect answer or a timeout (§10.4 says "on a correct answer"), and also while a screen reader runs or Read more is open. The last two conditions are this board's addition: see open point 1.
6. **Points at the reveal** follow §10.5 with a difficulty multiplier of 1.0: 135 after question 1 (100 + 35 speed), 280 after question 2 (+100 + 35 + 10 combo). The combo is not announced or drawn apart from the number.
7. **Two answers are not stretched** on `true_false`: same tile, same height, same place as the lower two of four.
8. **Largest text in `presenting`**: the question and the answers scroll as one column; nothing is pinned, because the state has no button besides the answers. In `explaining`, Next question is pinned (shown under the fold line, as the legend says).

## Open points

1. Auto-advance pausing for a screen reader and for an open Read more is not in §10.4. Proposed for the spec at the fold-in, or drop the two conditions.
2. `lib.mjs` differs from DS-03 in four places; the boards draw what lib draws, and the notes give DS-03's wording. For the PM or a lib fix before publishing: (a) answers are 8 dp apart, DS-03 8.1 says 12; (b) the explanation clamps at three lines, DS-03 14.1 says two; (c) the screen-reader text on a revealed tile is "Correct" / "Incorrect" / "Correct answer" as a description, DS-03 words the label "Correct, your answer. Saturn."; tiles carry role radio in lib, button in DS-03; (d) at the largest text the points in the session header scale uncapped (2×) beside a capped ring, and the result mark stays at the tile's end instead of moving above the text.
3. `explanation()` in lib has no "Show less"; `g-choice.mjs` inserts it (function `explain`, with a check that fails the build if lib's markup changes).
4. A short question leaves the middle of the screen empty (8.1). The paper keeps its text's height, as DS-03 8.3 draws it; whether it should grow into the space is a taste question for the critique or DS-10.
5. The picture stand-in (a ringed planet) is drawn with category fills on `surface.sunken`; real question art is content, not a token.

## Edge cases (plan §7)

| Case | Where |
|---|---|
| Error | A picture that fails: 8.7c, 8.7d (alt text shown, Reload picture, answers stay live) |
| Slow | Slow question media and the timer: 8.7a, 8.7b and the row's description |
| Duplicate and retry | Second tap during `locked` does nothing: 8.8 and 9.2 descriptions, and each board's intro. Next question and See results busy from the first tap: 8.12, 8.15, 9.6. Reload picture busy while it reloads: 8.7 |
| Largest text | 8.1d, 8.5c, 8.9d, 8.12d, 9.1d, 9.3d; the header splits into two rows; the long question steps to title3 |
| Screen reader | Reading order on every row; focus to the question on change (8.1, 9.1); result announced once (8.9 to 8.11, 9.3 to 9.5); focus to the result heading (8.12); timer spoken at three moments only (8.1, 8.2) |
| Reduce Motion | Written on every row; the timer steps once a second and keeps its seconds as text (8.1, 8.2); the drawn Reduce Motion timer frame is board 16's |
| Time zone, offline, concurrent, empty | n/a on these boards: a loaded session plays from the device; see boards 5, 7 and 2 |

## Handoff notes

- **FE-03 / FE-04 (session screen, question types):** the screen takes `question.ground` for the question's domain; header, question paper, answer zone bottom-aligned, the one primary pinned only in `explaining`. `true_false` reuses the `single_choice` answer zone with two tiles. The long question scrolls in its own area above fixed answers at default sizes; at accessibility sizes the whole column scrolls.
- **FE-04:** tiles after the reveal are disabled and carry their result in the label; the announcement is made once, from the reveal, in the three forms of `a11y.session.reveal.*`; focus then goes to the result heading.
- **FE-06 (timer):** warning at 5 s, tick at 3, 2, 1; the ring freezes at submit; the media wait uses the paused state for up to 5 s and is logged as pause time; Untimed renders no timer element at all.
- **FE-12 (accessibility):** role timer spoken only at three moments; Reduce Motion steps the ring and bar once a second.
- **FE-16 / FE-18:** `session.next` becomes `session.seeResults` on the last question and leads to `finishing`; both buttons are busy from the first tap.
- Copy keys: `copy-choice.tsv` (38 keys; it also keys the strings lib's session parts draw).
