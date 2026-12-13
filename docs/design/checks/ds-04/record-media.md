# DS-04 record fragment: boards 10 and 11 (group "media")

| Board | File(s) | Frames | States drawn | Requirement IDs |
|---|---|---|---|---|
| 10 `image_choice` | `ds04-10-image-choice-1.dc.html` (10.1 to 10.5), `ds04-10-image-choice-2.dc.html` (10.6 to 10.9) | 27 | `presenting` (four pictures L D HC AX; three pictures; pictures loading and slow; one picture failed), `locked`, `revealing` (correct L D HC AX; incorrect L D HC; timed out L D HC), `explaining` (L D HC) | §7.4, §9.2, §10.2 to §10.4, QT-01, QT-05, A11Y-01, -02, -03, -05, -07, -10 |
| 11 `type_answer` | `ds04-11-type-answer-1.dc.html` (11.1 to 11.4), `ds04-11-type-answer-2.dc.html` (11.5 to 11.9) | 27 | `presenting` (empty L D HC AX; typing; at the 256 cap, with the timer warning), `locked`, `revealing` (correct L D HC AX; alias; forgiven typo; incorrect L D HC; timed out with text typed L D HC), `explaining` (L D HC) | §7.4, QT-03, QT-05, §9.2, §10.2 to §10.4, ADR 0084, ADR 0110, A11Y-01, -02, -03, -05, -07 |

Both boards are split in two files because a board with two largest-text rows passes the canvas's 8000 px limit. Every row that draws a machine state carries `machine: { state, type }`.

## Decisions

1. **Neutral labels on picture options.** Question 3 asks for a flag, so a label that names the country gives the answer away. The tiles read "Flag 1" to "Flag 4"; the alt text describes each picture without naming it (A11Y-10), so a screen-reader user answers from the same information. The country names of `QUIZ[2].options` are the key's names and appear only in the explanation.
2. **The right picture stays in `explaining` for `image_choice`** (10.9). The pictures leave with the grid, and "The answer is Flag 1" alone would not say which flag it was. A 96 × 72 picture sits beside the answer line above the ExplanationPanel. It is a layout of a picture and a text line, not a component.
3. **Result captions are one or two words**: "Correct", "Incorrect" (on the tile the player chose) and "Correct answer" (on the right tile otherwise). DS-03 8.1's longer forms ("Correct, your answer") stay as the screen-reader labels. The long form wrapped to two lines in a 184 dp tile and made one tile taller than its neighbour.
4. **Tiles the reveal does not name take the disabled look** (dashed edge), as DS-03 8.1's "dimmed".
5. **`type_answer`: the keyboard stays up through `locked` and the reveal**, with Check answer dimmed in place, so nothing moves for those 650 to 850 ms. It closes as the explanation arrives.
6. **A typed answer's result is the AnswerButton's result tile** (correct, incorrect, revealed) holding the typed text, read as text, not as a control. No new component.
7. **Alias and forgiven typo each get one line under the tile**: "The full answer is Vincent van Gogh." and "Accepted with a typo. It's spelled Vincent van Gogh." Both score in full.
8. **Timeout with text typed (owner ruling 2026-12-13, q8)**: "Time's up", the text kept in the read-only field with "Not checked. Time ran out first.", and the answer. The text is not graded.
9. **The 256 cap**: a count under the field for the last 20 characters; at 0 the line also says the limit. Supporting text, not an error.
10. **The keyboard for `type_answer`**: autocorrect, suggestions and auto-capitals off; the action key is Done and submits. With a screen reader on, the field is not focused by itself, so focus can go to the question first (A11Y-02).
11. **Image tiles are 12 dp apart** (DS-03 8.2). lib's text `answers` uses 8.

## Open points

1. Editorial rule wanted (content, not design): an `image_choice` whose labels would give the answer away needs neutral labels and alt text that describes without naming. Proposed for `docs/content/editorial-guidelines.md`.
2. Whether "units" in the 256 cap means characters, UTF-16 units or grapheme clusters is ENG's (FE-04 and the response schema). The copy says "characters"; the count must use the same unit the schema enforces.
3. The explaining frame for `image_choice` after a correct answer and for `type_answer` after an incorrect one are described in the row text, not drawn; board 8 draws both verdicts of the panel.
4. lib `answerButton` has no visible result word unless `sub` is passed, and its markup is a radio button; board 11 strips the role for the typed result. If board 8 shows no caption on text tiles, the captions here should be matched to it at the merge.
5. lib `questionCard` at the largest size sets the counter and category label very large beside a small icon (lib's, seen on 10.1d and 11.1d). Not changed here.

## Edge cases (plan §7)

- **Error:** a picture that fails, 10.4 (alt text in its place, "Reload pictures", the tile still a target).
- **Slow:** 10.3 (placeholders, then "Still loading"; the timer waits in its paused state up to 5 s, PM ruling q7), then 10.4 past the ceiling.
- **Offline:** n/a on both boards; pictures and questions are preloaded with the session (§10.7), and typing needs no network. Written in each board's "States not drawn".
- **Duplicate and retry:** a second tap during `locked` does nothing (10.5 and the board 10 intro); Check answer and Done cannot fire twice (11.4 and the board 11 intro); Next question is off from the tap (10.9, 11.9); "Reload pictures" is busy while it works (10.4).
- **Largest text:** 10.1d, 10.6d (tiles stack, one to a row), 11.1d, 11.5d (the field stays above the pinned button; the question scrolls).
- **Screen reader:** reading order and announcements on every row; the announcement forms are in `copy-media.tsv` under `a11y.*`.
- **Reduce Motion:** written on every row.
- **Timeout (q8):** 10.8 and 11.8.

## Handoff notes

- **FE-04 (renderers):** `image_choice` is a 2-column grid, 1 column at accessibility sizes; 3 options leave the fourth cell empty. Each tile reserves a 4:3 box before the picture loads. `type_answer` uses the platform outlined field (ADR 0110), `autoCorrect` off, `autoCapitalize` none, no suggestions, `returnKeyType` done, `maxLength` 256; Done and Check answer send the same `SUBMIT`.
- **FE-03 (session machine):** the timer holds in its paused state while question media loads, up to 5 s, then starts and shows the failed state (q7). On `TIMEOUT` the device sends `answer: null` whatever is in the field (q8, ADR 0084).
- **FE-06 (feedback):** the keyboard stays open through `locked` and `revealing` and closes on `explaining`; the pinned button tracks the keyboard frame (`react-native-keyboard-controller`, per the Expo keyboard recipe). Announcements fire once at the reveal.
- **FE-12 (accessibility):** tile label order is caption, label, alt text; the field takes its name from the visible label; the count is announced at 20 and 0 only.
- **FE-16 and FE-18:** nothing specific from these two boards.
