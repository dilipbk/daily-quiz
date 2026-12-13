# DS-04: design critique, round 2

Independent critique of the DS-04 artboards at branch head `10e91c6`, canvas version `1797172942-3e15`.
The critic did not read round 1's findings, the designer's answers, the handover, the plan's answers or any report.

## 1. The brief (verbatim)

> THE BRIEF
> - Ticket: roadmap row DS-04 in `docs/roadmap.md` (§6, Phase 1): "Core loop screens: Today with its four daily-card states; the session for each of the 5 question types in every machine state; pause, exit, results sequence, review, share card | UI | L | DS-02, DS-03 | §9.1–9.3, §10, DLY-04, DLY-05, RES-01 | Each state of spec §10.2 has an artboard".
> - Spec sections it cites, in `docs/spec.md`: §9.1 to §9.3, §10 (10.2 state table, 10.3, 10.4, 10.6), DLY-01 to DLY-05, RES-01 to RES-05, and what they touch: §5 principles, §7.4 question types, §12 design system, §13 accessibility (A11Y-01 to A11Y-14), L10N-09, Appendix D.
> - Owner decisions that bind the designs: `docs/adr/0115-the-core-loop-at-accessibility-text-sizes-and-the-phone-answer-zone.md` (largest text: one scrolling question page, Relaxed by default, no timer; "Your turn" collapses to a title row; the answer zone ruling). Owner rulings outrank the standards; judge whether the boards carry them out, not whether they are right.
> - The standards: `docs/design-standards.md` (whole). Use its §6 checklist and its severity terms.
> - The experience map: `docs/design/ds-02-experience-map.md` (maps 2, 3, 4 and 8).
> - The design system the screens must be built from: `docs/design/ds-03-design-system.md` and `docs/design/tokens.json`.
> - The artboards: the design canvas https://claude.ai/artifact/SEaVL7SF6RDY9AsFAEK8F6 (slug `cc59c603-b2df-402a-a1de-7ba1e824dbed`), page "Core loop (DS-04)", canvas version `1797172942-3e15`, 34 files `ds04-*`. Their exact sources are on the branch in `docs/design/checks/ds-04/out/*.dc.html` (ignore `_probe-*`). Each board has rows (states) of Android phone frames 412 × 915 dp (light, dark, high contrast, largest text) with an annotation column; `figure[data-frame]` carries the frame id and `data-v` the variant (L, D, HC, AX). Render them yourself in headless Chrome (`/Applications/Google Chrome.app`; strip the canvas runtime script line so they open in plain Chrome) into your scratchpad, and crop frames with python3 PIL before reading the images. Do NOT call list_files on the canvas or read the artifact type's SKILL.md: you need neither.
> END OF BRIEF

## 2. The critic

Claude Fable 5.2 (`claude-fable-5-2`), a fresh subagent in worktree `agent-a954e17acf9b4089b`, with
`impeccable:impeccable` (critique) and `expo:expo-native-ui` loaded, as the brief asked. Standards §6 names
`design:design-critique` and `design:accessibility-review`; they were not loaded.

## 3. Method

- All 34 files were rendered at 1× in headless Chrome with the runtime line stripped: 471 frames, 139 rows.
- **Measured on every frame (DOM probe):** text contrast against the nearest solid background (A11Y-06
  thresholds), targets under 48 × 48 dp on `button` and role elements, gaps under 8 dp between targets,
  clipped or ellipsized text, text leaving the phone, font sizes. Every hex in a phone was compared with
  `tokens.json`. Every row's notes were checked for the ten headings of rule 1.4, 1.5, 1.8 and 1.9.
- **Looked at, largest text:** all 41 AX frames, whole, at 50% (text there is 2× to 3×, so it reads as
  default text at 1×). Zooms at 66% to 100%: 17.10d, 11.1d.
- **Looked at, high contrast:** all 74 HC phone frames of boards 7 to 12 and 14 to 16, at 40%. Board 13's
  HC frames were measured, not looked at, except 13.2 and 13.4 through their AX frames.
- **Looked at, light and dark sample, at 40%:** 1.1a, 1.1b, 1.2a, 2.2a, 2.4a, 3.1a, 3.1b, 3.2a, 3.4a, 3.5a,
  4.1a, 4.2a, 5.1a, 5.2c, 5.3a, 5.4a, 5.5a, 7.7c, 8.1a, 8.1b, 8.10a, 8.10b, 8.13a, 8.16a, 10.7b, 12.8b,
  17.1a, 17.1b, 17.2a, 17.7a, 17.13a, 17.15a, 17.16a, 17.18a, 17.19a, 17.20a (zoomed at 80%), 18.1a, 18.2b,
  18.5a, 19.1a, 19.1b, 19.3c, 19.5a, 19.6a; tablet 16.5a at 75%.
- **Limits.** At 40% small text is judged for layout and colour, not letter by letter. Notes were checked
  for presence on every row and read in full only for rows 6.1, 7.5, 8.1 and 11.1. Tap counts were not
  compared with the experience map row by row. Gradients and pictures are outside the contrast probe.
  Dark frames outside the sample, and the HC frames of boards 1 to 6 and 17 to 19, were measured only.

## 4. Verdicts by rule

All boards pass a rule unless a finding is named. "Sampled" means the limit in §3 applies.

| Rule | Verdict | Notes |
|---|---|---|
| 1.1 States | Pass | Every §10.2 state is drawn (7.1 to 7.9, 14, and `presenting` to `explaining` per type on 8 to 12); DLY-04's four states on 1 to 4; loading, slow, error, offline on 5, 7, 10, 17.18, 19.3, 19.5; n/a states carry a reason in each board header. |
| 1.2 Themes | Pass | Every row has light, dark and high contrast. Dark uses tonal surfaces. |
| 1.3 Largest text | **Fail** on board 11 (finding 1). Pass elsewhere | No clipping or overlap found in 41 AX frames; long question steps 22 to 20 (8.5a) and 56 to 55 (8.5d); primaries pinned under the dashed line on Today, results, review, share, pause, exit, error. Findings 4, 6, 7 are quality notes inside a pass. |
| 1.4 Screen reader | Pass (presence on 139 rows; sampled for content) | |
| 1.5 Reduce Motion | Pass (presence on 139 rows; sampled) | |
| 1.6 Touch and reach | Pass | No target under 48 dp. The 4 dp between the streak and avatar bar items, the tab bar and the menu rows are native (1.10). |
| 1.7 One primary | Pass | |
| 1.8 Feedback | Pass (sampled: press and haptic named on 8.1) | |
| 1.9 Flow | Pass (taps written on 139 rows; not compared with the map row by row) | |
| 1.10 Native chrome | Pass | Header, tab bar, dialogs, menu, share sheet are drawn as platform parts. |
| 1.11 Tokens, components | Pass | The only hexes outside `tokens.json` are board furniture (`#C2410C`) and flag pictures. `OrderingRow` is drawn in states × themes × sizes on board 13 (5.3 of §5). |
| 1.12 Real copy | **Fail** on the AX session frames (finding 2). Pass elsewhere | No placeholder text seen. |
| 1.13 Accessibility targets | See §2 rows below | |
| 1.14 Indexed | n/a until DS-09 | `docs/design/screens.md` does not exist; the record's §2 stands in. For the PM. **Answer:** n/a for DS-04 (PM ruling): DS-09 makes the screen index. |
| A11Y-01, -02 | Pass (sampled) | "Correct. …" / "Incorrect. …" announcements are written on the reveal rows. |
| A11Y-03 | As 1.3 | |
| A11Y-04 | Pass | 16.3, 7.6, 17.6, 17.12; seconds stay text. |
| A11Y-05 | Pass | Correct and incorrect carry ✓ / ✕ and a word in all three themes; category carries icon and label. |
| A11Y-06 | Pass on the artboards | 0 pairs under the line across 471 frames (solid colours only). |
| A11Y-07 | Pass | Answer rows ≥ 56 dp. |
| A11Y-08 | Pass | 8.3, 8.4, 14.4. Timed-only events are outside DS-04. |
| A11Y-09 | Pass | 12.2 drag, 12.3 tap then place, 12.4 Move up / Move down. |
| A11Y-10 | Pass (sampled) | Alt text is annotated on picture rows; 10.4 shows the alt text when a picture fails. |
| A11Y-11 | Pass | 16.5, 16.6: key hints 1 to 4, focus ring, "Press 1 to 4 to choose, Enter to answer, Esc to leave." |
| A11Y-12 | Pass | 16.1, 16.2 and the HC frames. |
| A11Y-13 | Pass (sampled) | |
| A11Y-14 | n/a | Not proven in design. |
| 3.1 to 3.7 Motion | Pass (sampled) | 17.7 cites 3.4 for the full celebration; Next quiz stays tappable (3.5). |
| 4.1 Verbs | Pass | Every branded label names its action; "Cancel" is the native dialog's. |
| 4.2, 4.3 | Pass | Midnight, sync and error copy state facts and a next step. |
| 4.4 | Pass (sampled) | |
| 4.5 | Pass (sampled) | Copy forms on the 70 rows that hold a count or a date. |
| 4.6 | Not judged | The boards state the 40% rule; no frame draws a lengthened string. |
| 4.7 | n/a | Handoff (DS-11). |
| 4.8 | Not judged | DS-01's voice document was outside the brief. |
| 5 New token or component | Pass | `OrderingRow` only; see 1.11. |
| ADR 0115 carried out | Pass, with findings 1, 2, 5 | AX question frames are one scrolling page with no timer; "Your turn" closes to a title row (1.1d, 2.2d), opens in place (1.4a) and stays open where it holds the one primary (4.1d); no letters on answers; native Today header. |

## 5. The checklist

| Line | Verdict |
|---|---|
| Within five seconds the artboard shows what the screen is for and what to do next | Pass |
| The primary is the most prominent element and nothing competes with it | Pass |
| The screen matches its siblings | **Fail**: results with the save-progress card (finding 3) |
| Each persona, the accessibility-reliant one included, can complete the task from these artboards alone | **Fail**: `type_answer` at the largest text (finding 1) |
| The session stays within three minutes; no added wait or tap | Pass (sampled; 16 taps for the daily, as 8.1 states) |
| No state is designed only for the happy path | Pass |

## 6. Findings

Severity follows standards §6: **blocker** fails a numbered rule or a requirement; **major** fails a
checklist line (the brief's "should-fix"); **minor** is the critic's opinion with its principle cited.

| # | Frames | Rule | What fails | Severity | What would pass | Designer's answer |
|---|---|---|---|---|---|---|
| 1 | 11.1d, 11.5d | 1.3, A11Y-03; checklist line 4 | The keyboard is drawn below the 915 dp line, outside the screen. On a phone it covers the bottom ~245 dp of the screen, so at the largest text the player sees the top bar, the question and part of the field, and **Check answer** is under the keyboard. The frame does not show what the player sees or how they submit; the notes for 11.1 place Check answer "12 above the keyboard", which holds only at the default size. No largest-text frame shows typed text in the field, so the size of the player's own answer text is not drawn either. ADR 0115 un-pins the answer zone; it does not say the primary may sit under the keyboard. | Blocker | A largest-text frame with the keyboard at the bottom of the 915 dp screen and the page scrolled as it would be with the caret in the field; typed text at its size; and the submit path stated: the page scrolls Check answer above the keyboard, or the keyboard's action key checks the answer (annotated with its label). | **Fixed.** 11.1d and 11.5d are now one 915 dp screen with the keyboard inside it, and 11.2d is new: the same screen with “Vincent van G” typed, at 32 dp. The page is drawn scrolled to its end, as Android leaves it when the window resizes for the keyboard: the field and Check answer sit directly above the keyboard (Check answer 12 dp above it, on two lines), with the end of the question above them. The submit path is stated on 11.1: Check answer, or the keyboard’s Done key. ADR 0115’s one scrolling page covers it; no ADR change (PM ruling). |
| 2 | 8.9d, 8.12d, 9.1d, 9.3d, 10.1d, 10.6d, 11.1d, 11.5d, 12.1d, 12.7d, 12.8d, 12.11d, 14.4d, 15.1d | 1.12; ADR 0115 (Relaxed: no speed bonus) | The largest-text frames are Relaxed by the ADR, yet they carry the same running points as the Standard frames of the same quiz (135, 265, 280, 410, 415, 430, 565; 8.9a and 8.9d both show 135). A Relaxed player earns no speed bonus, so the same answers cannot give the same points. The ADR's own consequence, that this player scores lower, is not visible anywhere. | Blocker | The AX frames show points without the speed bonus, or a note on each says the frame is a player who chose Standard (and then the clock is drawn). | **Fixed, in the sample data.** The header no longer takes a points value per board. It derives the score from the progress marks with one table (base, combo and speed bonus, spec §10.5), and a largest-text frame leaves the speed bonus out. The fourteen frames now show 100, 200, 300, 320 and 420 where the Standard frames show 135, 271, 402, 415 and 548; 11.2d and 15.4d follow the same rule. The same change removed a disagreement between boards in the Standard values (265 and 271 for the same moment): every board now agrees with board 7’s 905. Results frames show no points; XP is the same in Relaxed (XP-01), so 17.10d and 17.20d did not change. Every board’s legend says the largest-text points carry no speed bonus. |
| 3 | 17.20a, 17.20b, 17.20c | Checklist line 3; RES-02 | With the save-progress card, Review answers, Share result and Challenge a friend fall under the pinned bar: only a 1 dp edge of two buttons shows above "Up next". On every other results frame they sit in view above Next quiz. A signed-out player who has just finished a daily gets no visible Share. | Major | The three actions stay in view at the default size (the card goes below them, or the summary rows tighten), or the frame shows a clear cut-off row that reads as "more below". | **Fixed with scrolled frames.** 17.20e (light) and 17.20f (dark) draw the page scrolled to its end: Review answers, Share result and Challenge a friend sit above the pinned Next quiz. 17.20a to 17.20c now draw the platform’s scroll indicator, which shows on arrival, and the row says one short scroll brings the three actions into view. The card stays between the summary and the actions: that order is map decision D1, and the card’s layout is DS-05’s (10.1). Rule 1.3 holds for the primary: Next quiz is pinned on every 17.20 frame, 17.20d included. |
| 4 | 7.5f | ADR 0115; §10.2 `intro` (timed modes) | The one largest-text intro frame shows the 3-2-1 countdown. The row's own text says Relaxed play has no intro, and a largest-text quiz is Relaxed by default, so this frame draws a state the default player never reaches, unlabelled. | Major | Label 7.5f "player chose Standard", or replace it with what the Relaxed player sees between loading and the first question. | **Fixed by labelling and drawing it as Standard.** 7.5f is now “Largest text, Standard chosen” and draws that player’s clock in the header. The row says a largest-text quiz is Relaxed by default and has no intro: loading (7.1) gives way to the first question (8.1d). |
| 5 | 5.4, 5.5, 7.4, 7.7c | 1.3 (densest state) | The offline banner ("You're offline. …") has no largest-text frame on Today or in the session; it is the one piece of text on these screens not shown at that size. | Minor (spec §5 principle 4) | One AX frame of 5.4 with the banner. | **Fixed.** 5.4d is new: Today offline at the largest text. The banner there reads “Offline”, as DS-03 specifies for accessibility sizes (`offline.banner` in `copy.tsv`). |
| 6 | 13.7d | A11Y-03 in spirit | In the revealed rows the long text breaks inside words: "Declaratio / n", "Bonapart / e". Nothing clips, but the breaks are hard to read for the low-vision player the frame is for. | Minor (principle 4; the accessibility-reliant persona) | Break at word boundaries first; break a word only when the word alone is wider than the row. | **Fixed.** At the largest text the result mark of an OrderingRow sits under the number, so the text keeps the row’s width: 13.7d now breaks between words only (“Declaration”, “Bonaparte” whole). A word is broken only when it alone is wider than the row. Boards 12 and 13 show the same row (12.7d, 12.8d). |
| 7 | 18.2d | A11Y-10 in spirit | In the review at the largest text the flag thumbnails stay about 56 × 40 dp while the text triples. The picture is the answer here. | Minor (principle 4) | The thumbnail scales with the text, or opens larger on tap (annotated). | **Fixed.** The review thumbnail at the largest text is 168 × 112 on its own line (it was 84 × 56; 60 × 40 at the default size), a 2.8× step that matches the text. |
| 8 | 8.1 and every choice frame | §10.4; spec §5 principle 2 | The trailing radio circle on answers suggests "select, then confirm", but a tap submits at once. | Minor (principle 2) | A question for the prototype sessions (ADR 0078): do players hesitate or look for a confirm button? | **Answered, not changed.** A question for DS-10’s prototype sessions (ADR 0078): do players hesitate at the trailing circle or look for a confirm button? It joins the record’s §7 item 13. The circle is DS-03 8.1’s AnswerButton. |

**Count:** 2 blockers, 2 major (should-fix), 4 minor.

## 7. After the answers

Fixed in the round-2 fix commit and published as canvas version `1797174317-679a`: 34 files, 475 frames, 0 probe issues.
Open blockers: 0. Findings 1 to 7 are fixed; finding 8 is answered and goes to DS-10.
The critic has not looked at the fixed frames; the designer looked at each one (the record’s §6).
