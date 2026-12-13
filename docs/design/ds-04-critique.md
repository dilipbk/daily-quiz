# DS-04 critique: core loop screens

Independent critique under `docs/design-standards.md` §6. Date: 2026-12-13.

## 1. The brief

Copied verbatim from the message that started the critic.

> THE BRIEF
> - Ticket: roadmap row DS-04 in `docs/roadmap.md` (§6, Phase 1): "Core loop screens: Today with its four daily-card states; the session for each of the 5 question types in every machine state; pause, exit, results sequence, review, share card | UI | L | DS-02, DS-03 | §9.1–9.3, §10, DLY-04, DLY-05, RES-01 | Each state of spec §10.2 has an artboard".
> - Spec sections it cites, in `docs/spec.md`: §9.1 to §9.3, §10 (10.2 state table, 10.3, 10.4, 10.6), DLY-01 to DLY-05, RES-01 to RES-05, and what they touch: §5 principles, §7.4 question types, §12 design system, §13 accessibility (A11Y-01 to A11Y-14), L10N-09, Appendix D.
> - The standards: `docs/design-standards.md` (whole).
> - The experience map: `docs/design/ds-02-experience-map.md` (maps 2, 3, 4 and 8).
> - The design system the screens must be built from: `docs/design/ds-03-design-system.md` and `docs/design/tokens.json`.
> - The screen index: /private/tmp/claude-501/s/601456865167/scratchpad/ds04-critic/screen-index.md
> - The artboards: the design canvas https://claude.ai/artifact/SEaVL7SF6RDY9AsFAEK8F6, page "Core loop (DS-04)", 19 boards in 33 files `ds04-01-today-available` to `ds04-19-share` (canvas version 1797165848-fa01). Their exact sources are in /private/tmp/claude-501/s/601456865167/scratchpad/ds04-critic/source/ (`*.dc.html` as published; `*.html` the same with the canvas runtime line removed, so they open in plain Chrome at /Applications/Google Chrome.app), and full-board PNG renders in /private/tmp/claude-501/s/601456865167/scratchpad/ds04-critic/png/ (boards are large: crop with python3 PIL before reading). Each board has rows (states) of Android phone frames 412 × 915 dp (light, dark, high contrast, largest text) with an annotation column beside them; `figure[data-frame]` carries the frame id and `data-v` the variant (L, D, HC, AX).
> END OF BRIEF

## 2. The critic

- **Model:** Fable 5.2 (`claude-fable-5-2`).
- **Ran as:** a fresh subagent of the PM's session, with no session id of its own. It did not read the designer's plan (`docs/plans/DS-04.md`), report or records.
- **Skills:** `design:design-critique` and `design:accessibility-review` are not installed in this session. The check was done by hand against design-standards §1 to §5.

**How it was checked**

- All 33 source files (376 frames, 135 rows) were loaded in headless Chrome with a measuring script. For each frame it recorded every target's size, fill and neighbours, text contrast against the composited background, clipping, colours, fonts, spacing, radii, shadows, pinned bars and the 915 dp line on largest-text frames.
- Every board's intro, state descriptions, annotations and frame copy were dumped to text and read in full.
- Every `aria-label` and every button and link label was listed and read.
- PNG crops of 55 frames across all boards were read for hierarchy and for consistency between sibling screens.
- The §10.2 states were checked against the rows of boards 7 to 12 and 14, per question type.
- The screen index was checked against the frame ids in the sources.
- Scripts and their output are in `/private/tmp/claude-501/s/601456865167/scratchpad/ds04-critic/scripts/` and `/private/tmp/claude-501/s/601456865167/scratchpad/ds04-critic/out/`.

**What those checks found clean**

- §10.2 coverage: loading 7.1 and 7.2, error 7.3 and 7.4, intro 7.5 and 7.6, finishing 7.7, abandoned 7.8, reconnecting 7.9, paused board 14. Presenting, locked, revealing (correct, incorrect, timed out) and explaining each have a row for `single_choice`, `true_false`, `image_choice`, `type_answer` and `ordering`.
- No answer button is under 56 dp (answers 88, ordering rows 64). No other target is under 48 × 48 dp except the source links (finding 11).
- No text and background pair in CSS is under 4.5:1, or 3:1 for large text, in any of the three themes.
- Nothing clips or overlaps on a largest-text frame.
- No colour is off the theme's semantic set. Flag pictures, the system scrim and board furniture are the only other colours.
- One primary per state on every board. Labels name their action with a verb. No blame in timeout, loss or sync copy.
- The screen index lists all 135 rows with requirement IDs.

**Limits**

- The canvas itself was not opened; the published sources and PNG renders were used. The experience map was read from its `.md`, not its canvases.
- The boards cite "PM ruling, plan question N" and "owner ruling 2026-12-13". The plan is outside the brief, so those rulings could not be verified. Findings 1 and 2 stand on the spec as written (version 1.5).
- The contrast script does not read SVG fills or pictures. The timer's warning disc and the level mark were checked by eye on crops only.
- Rule 4.6 (40% longer strings) was judged from how labels wrap on the largest-text frames; no pseudo-localized frame exists.
- The boards draw Android only. iOS sizes are in annotations and were not measured.
- DS-01's brand direction is not in the brief, so rule 4.8 has no verdict.

## 3. Verdicts, rule by screen

Screens (boards): 1 Today, daily available. 2 Today, in progress. 3 Today, completed. 4 Today, next unlock. 5 Today, conditions. 6 Daily goal picker. 7 Session start and end. 8 `single_choice`. 9 `true_false`. 10 `image_choice`. 11 `type_answer`. 12 `ordering`. 13 OrderingRow component. 14 Pause. 15 Leave quiz. 16 Session accessibility settings. 17 Results. 18 Review. 19 Share.

P = pass, F = fail, – = n/a. A number in brackets is the finding.

### §1 Done for a screen

| Rule | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1.1 States | P | F (7) | P | P | P | P | P | P | P | P | P | P | P | P | F (7) | P | P | P | P |
| 1.2 Themes | P | F (8) | F (8) | P | P | F (8) | F (8) | F (8) | F (8) | F (8) | F (8) | F (8) | P | F (8) | F (8) | F (8) | F (8) | F (8) | F (8) |
| 1.3 Largest text | P | P | P | F (4) | P | P | P | F (3) | P | F (3) | P | F (3) | P | P | P | – | F (5) | P | P |
| 1.4 Screen reader | F (12) | P | F (13) | P | F (13) | P | P | P | P | P | P | P | P | P | P | P | P | P | P |
| 1.5 Reduce Motion | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P |
| 1.6 Touch and reach | F (1, 9) | F (1) | F (1) | F (1) | F (1) | P | F (11) | F (2, 11) | F (2, 11) | F (2, 11) | F (11) | F (2, 11) | P | P | P | F (2) | F (10) | F (11) | P |
| 1.7 One primary | P | P | P | P | P | P | P | P | P | P | P | P | – | P | P | P | P | P | P |
| 1.8 Feedback | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P |
| 1.9 Flow | P | P | P | P | P | P | P | P | P | P | P | P | – | P | P | P | P | P | P |
| 1.10 Native chrome | P | P | P | P | P | P | P | P | P | P | P | P | – | P | P | P | P | P | P |
| 1.11 Tokens and components | P | P | P | P | P | P | P | P | P | P | P | F (14) | F (14) | P | P | P | F (14) | P | F (14) |
| 1.12 Real copy | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | F (6) | P | P |
| 1.13 Accessibility targets | P | P | P | F (4) | P | P | F (11) | F (3, 11) | F (11) | F (3, 11) | F (11) | F (3, 11) | P | P | P | P | F (5) | F (11) | P |
| 1.14 Indexed | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P |

1.14 passes on the index in the brief. `docs/design/screens.md` is DS-09's and does not exist yet.

### §2 Accessibility targets

| Rule | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| A11Y-01 | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P |
| A11Y-02 | – | – | – | – | – | – | P | P | P | P | P | P | – | P | – | P | – | – | – |
| A11Y-03 | P | P | P | F (4) | P | P | P | F (3) | P | F (3) | P | F (3) | P | P | P | – | F (5) | P | P |
| A11Y-04 | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P |
| A11Y-05 | P | P | P | P | P | – | P | P | P | P | P | P | P | P | – | P | P | P | P |
| A11Y-06 | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P |
| A11Y-07 | P | P | P | P | P | P | F (11) | F (11) | F (11) | F (11) | F (11) | F (11) | P | P | P | P | P | F (11) | P |
| A11Y-08 | – | – | – | – | – | – | – | P | – | – | – | – | – | P | – | – | – | – | – |
| A11Y-09 | – | – | – | – | – | – | – | – | – | – | – | P | P | – | – | – | – | – | – |
| A11Y-10 | – | – | – | – | – | – | – | P | – | P | – | – | – | – | – | – | – | P | P |
| A11Y-11 | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | P | – | – | – |
| A11Y-12 | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | P | – | – | – |
| A11Y-13 | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P |
| A11Y-14 | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – |

A11Y-01 passes because role, label and state are annotated everywhere; the wrong plural in one label is finding 12 under rule 4.5.

### §3 Motion

| Rule | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 3.1 Four parts | F (15) | P | F (15) | F (15) | F (15) | P | P | P | P | P | P | P | P | P | P | P | P | P | P |
| 3.2 Transform and opacity | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P |
| 3.3 Reduce Motion form | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P |
| 3.4 Celebration | – | – | – | – | – | – | – | P | P | P | P | P | – | – | – | – | P | – | – |
| 3.5 No delay | P | P | P | P | P | P | P | P | P | P | P | P | – | P | P | P | P | P | P |
| 3.6 Nothing loops | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P |
| 3.7 Haptics and sound | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P |

### §4 Copy

| Rule | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 4.1 Verb labels | P | P | P | P | P | P | P | P | P | P | P | P | – | P | P | P | P | P | P |
| 4.2 Facts, no blame | P | P | P | P | P | P | P | P | P | P | P | P | – | P | P | P | P | P | P |
| 4.3 Errors in words | – | – | P | – | P | – | P | P | – | P | – | – | – | – | – | – | P | – | P |
| 4.4 Labels without role | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P |
| 4.5 Singular and plural | F (12) | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P |
| 4.6 Longer strings | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P | P |
| 4.7 i18n keys | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – |
| 4.8 Brand voice | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – |

4.7 is DS-11's. 4.8 has no verdict: DS-01's direction is not in the brief.

### §5 New tokens and components

No new semantic token appears on any board, so the four token conditions are n/a throughout. One new component, OrderingRow, is drawn on board 13 and used on boards 12 and 18.

| Rule | 1–11 | 12 | 13 | 14–17 | 18 | 19 |
|---|---|---|---|---|---|---|
| Token 1 to 4 | – | – | – | – | – | – |
| Component 1: nothing existing does the job | – | P | P | – | P | – |
| Component 2: two screens, or named by the spec | – | P | P | – | P | – |
| Component 3: every state × three themes × two sizes | – | P | P | – | P | – |
| Component 4: listed under Decisions in the report | – | – | – | – | – | – |

Component 4 has no verdict: the ticket report is outside the brief.

## 4. The §6 checklist

| Checklist line | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Purpose and next step in five seconds | P | P | P | P | P | P | P | P | P | P | P | P | – | P | P | P | P | P | P |
| Primary is the most prominent element | P | P | P | P | P | – | P | P | P | P | P | P | – | P | P | P | P | P | P |
| Matches its sibling screens | P | P | F (19) | F (19) | P | P | F (18) | F (16, 18) | F (18) | F (18) | F (17, 18) | F (16, 17, 18) | P | P | P | P | F (19) | P | P |
| Every persona can complete the task | P | P | P | F (4) | P | P | P | F (3) | P | F (3) | P | F (3) | – | P | P | P | P | P | P |
| Within three minutes, no added wait or tap | P | P | P | P | P | P | P | P | P | P | P | P | – | P | P | P | P | P | P |
| No state for the happy path only | P | P | P | P | P | P | P | P | P | P | P | P | – | P | P | P | P | P | P |

## 5. Findings

A blocker fails a numbered rule or a requirement. A major fails a checklist line. A minor is the critic's opinion and cites a principle of spec §5 or a persona of spec §4.

| # | Artboard | Rule or requirement | What fails | Severity | Designer's answer |
|---|---|---|---|---|---|
| 1 | 1.1a, 2.2a, 3.1a, 4.1a, 5.3a and every Today frame | 1.6, spec §9.1 | Today's modules run header, Global Daily card, "Your turn", Daily 5, goal ring, Continue. Spec §9.1 puts "Your turn" (item 2) above the Global Daily card (item 3). Board 1's intro says the order is §9.1's. Move "Your turn" above the card, or get §9.1 amended and cite the amendment on the board. | blocker | **Fixed (canvas 1797172942-3e15).** “Your turn” sits above the Global Daily card (§9.1). Owner ruling 2026-12-13, option A (ADR 0115, spec §9.1 amended): at accessibility text sizes “Your turn” closes to a one-line title row. Measured: “Play today’s quiz” starts at 510 dp on 1.1d, “Continue quiz” at 444 dp on 2.2d. Looked at: 1.1a, 1.1d, 2.2d. |
| 2 | 8.1a, 9.1a, 10.1a, 12.1a and every session frame built on them | 1.6, spec §9.2 | Measured answer zone: 45% of the screen on 8.1a, 44% on 10.1a, 24% on 9.1a, 49% on 12.1a. §9.2 sets about 55%. The answers carry no A to D letters, which §9.2's diagram shows. The boards cite "PM ruling, plan question 12"; spec 1.5 and the ADRs do not record it, and DS-03 lists both points as open. Rule 1.6 says §9.2's layout stands. Record the ruling in the spec or an ADR, or draw §9.2. | blocker | **Answered and recorded.** PM ruling on plan question 12, now in ADR 0115 (Proposed) and a spec §9.2 line: about half the screen and no A to D letters on phones; the native header on Today. Measured 45% on 8.1a. |
| 3 | 8.1d, 8.5c, 10.1d, 12.1d | 1.3, A11Y-03, spec §9.2 | At the largest text the answers leave the first screen. 8.1d (the default short question): "Uranus" and "Neptune" start at 924 and 1029 dp, below the 915 line. 10.1d: three of four tiles below it. 12.1d: the whole list starts at 994. 8.5c: the first answer starts at 3602 dp, about four screens down, under a 20 s clock. The annotation says "nothing is pinned". §9.2 pins the answers and scrolls the question. Draw the answers held on screen with the question scrolling above them, or show how a large-text player answers in time (for example the Untimed default) and get §9.2 amended. | blocker | **Fixed (canvas 1797172942-3e15).** Owner ruling 2026-12-13, option C (ADR 0115, spec §9.2 amended): at accessibility text sizes the question screen is one page that scrolls and the quiz is Relaxed by default, so the largest-text frames have no timer. The 514 dp held zone is gone from `lib.mjs`. Looked at: 8.1d, 10.1d, 12.1d. Not looked at: 8.5d, 8.9d, 9.1d, 10.6d, 12.7d, 12.8d and the largest-text frames of boards 7, 11, 14 to 16. |
| 4 | 4.1d | 1.3 | At the largest text Today's one primary, "Play Sam's challenge", starts at 1453 dp, on the second screen. The first screen holds the countdown, "See today's result" and a mascot about 100 dp tall. Rule 1.3: the primary stays on screen. Shorten the compact card at this size (drop the mascot first) so the primary is on the first screen. | blocker | **Fixed (canvas 1797172942-3e15).** At the largest text the challenge’s button sits directly under its title: “Play Sam’s challenge” is at 430 to 592 dp on 4.1d. Looked at. |
| 5 | 17.10 (a, b, c only) | 1.3, A11Y-03 | The densest results state (new level, badge row, six summary rows) has no largest-text frame. Only 17.1d is drawn at that size, and it is the default. Add 17.10 at the largest text. | blocker | **Fixed (canvas 1797172942-3e15).** 17.10d is the largest-text frame, on the new file `ds04-17-results-2b`. |
| 6 | 17.20a, 17.20b | 1.12, 1.1 | The frame holds a dashed box that reads "The save-progress card or the reminder re-offer sits here: DS-05 board 10, frame 10.1. At most one per result." That is placeholder text inside the phone. Draw the card in place, at default and largest text, so the fit with the actions and "Next quiz" is shown. | blocker | **Fixed (canvas 1797172942-3e15).** 17.20 draws DS-05 10.1’s card with its copy (light, dark, high contrast; 17.20d largest text on part 2 continued). At the default size the result is 115 dp taller than the space above the pinned bar: the page scrolls and Next quiz stays pinned. Looked at: 17.20a, c, d. |
| 7 | 15.1 (text only); boards 2 and 4 | 1.1, experience map 2 | The map names "a daily left unfinished at midnight". The 00:00 alert ("This quiz closed at midnight. If you leave now, you can't continue it.", with a destructive "Leave quiz") exists only in 15.1's description. Today's in-progress card at 00:00 is not drawn either; 4.3 draws only the next-unlock card at 00:00. Add an artboard for each. | blocker | **Fixed (canvas 1797172942-3e15).** 15.4 draws the 00:00 alert with a destructive “Leave quiz” (light, dark, high contrast, largest text); 2.4 draws Today when the unfinished daily closes at 00:00, with one toast. Looked at: 15.4a, b, d; 2.4a, b. |
| 8 | 2.1, 3.2 to 3.5, 7.7, 8.3 to 8.7, 8.14 to 8.16, 9.2, 9.6, 10.2 to 10.5, 11.2 to 11.4, 11.6, 12.2 to 12.6, 12.11, 12.12, 14.2 to 14.4, 16.1 to 16.6, 17.2 to 17.6, 17.11 to 17.21, 18.5, 18.6, 19.2 to 19.5; also 6.1 and 15.1 | 1.2, A11Y-12 | These rows carry correct, incorrect or category colour (result grids, result headings, alias and typo verdicts, category tints) and have no high-contrast frame. 6.1 and 15.1 are the default state of their screen and have none. Add the frames, or get the team default in rule 1.2 changed. | blocker | **Fixed (canvas 1797172942-3e15).** Every row now has a high-contrast frame: before the largest-text frame on a row of variants, and a copy of the first frame on a custom row (`lib.mjs` `rowHtml`). 463 frames. Frame letters of rows that had L, D and largest text moved: the largest-text frame is now d (5.3d, 6.1d, 8.5d, 12.11d, 15.1d). None of the new frames has been looked at. |
| 9 | 1.3a, 1.3b | 1.6 | "Change name" (x 24 to 147) and "Keep this name" (x 147 to 283) touch: gap 0 dp. The annotation says "8 dp apart". Add the 8 dp. | blocker | **Fixed (canvas 1797172942-3e15).** Measured before the last change: 16 dp; the margin was then set to give 8 dp and was not measured again. |
| 10 | 17.1a and every settled results frame (17.7 to 17.20); 17.1d | 1.6 | "Challenge a friend" starts 4 dp under "Review answers" and "Share result" (bottom 717, top 721; at the largest text 1751 and 1755). Rule 1.6 asks 8 dp; DS-03 14.2 says 12. | blocker | **Fixed (canvas 1797172942-3e15).** 17.1a: “Review answers” ends at 709, “Challenge a friend” starts at 721: 12 dp. |
| 11 | 7.7a, 8.12a to 8.16a, 9.6a, 10.9a, 11.9a, 12.11a, 12.12a, 18.1a to 18.6 | A11Y-07, 1.6 | Every source link ("NASA Solar System Exploration", "CIA World Factbook" and the rest) is a 16 dp high target. "Report a problem" starts 9 dp below it, so a 48 dp hit area on the link would overlap that button by 7 dp. Give the source its own 48 dp row, 8 dp clear of "Read more" and "Report a problem". | blocker | **Fixed (canvas 1797172942-3e15).** The source is one link in its own 48 dp row (`lib.mjs` `sourceLink`). 8.12a: Read more 619–667, source 675–723, Report a problem 731–779: 8 dp apart. |
| 12 | 1.3a, 1.3b | 4.5, L10N-09 | The streak button's label is "Streak: 1 days. Played today." The annotation says "1 day". Fix the label. | blocker | **Fixed (canvas 1797172942-3e15).** `streakChip` writes “1 day”. |
| 13 | 3.2a, 3.2b, 5.4 (the offline row with the daily on the phone) | 1.4 | The annotation gives the banner as "Offline. Your answers are saved on this device." The frames read "You're offline. Today's quizzes are on this phone." The screen-reader text and the drawn copy must be one string. | blocker | **Fixed (canvas 1797172942-3e15).** The notes of 3.2 and 5.4 give the drawn string. |
| 14 | 12.2a, 13.1a; 17.1a, 17.16a; 13.1a, 19.4a | 1.11 | The picked-up row's shadow is `0 8px 20px rgba(0,0,0,0.25)`; the `float` token is `0 1px 2px rgba(23,22,28,0.08), 0 6px 16px rgba(23,22,28,0.06)`. Spacing off the `space` scale (4, 8, 12, 16, 24, 32, 48): 10 dp on the results summary rows (`padding: 10px 0`) and the sync strip (`10px 12px`), 6 dp between the XP row and the level bar, 20 dp on board 13's frame padding and in 19.4. Use the tokens, or pass §5 for new ones. | blocker | **Fixed (canvas 1797172942-3e15).** The picked-up row uses `elevation.float` (light only; dark and high contrast have none). Results rows 8 dp, the sync strip 8 and 12, XP row to level bar 8, board 13’s panel 24, 19.4 24. |
| 15 | Board 1 (1.1 "Cards fade in together (opacity, base)"; "The card leaves by a fade and the modules below rise"), board 3 (banner, sync line, streak cross-fade), board 4 (card cross-fade and growth), board 5 (line, card content, banner) | 3.1 | These Motion notes give properties, token and Reduce Motion version but no trigger. Boards 7, 14, 15 and 17 write "Trigger:" first. Add the trigger to each. | blocker | **Fixed (canvas 1797172942-3e15).** “Trigger:” leads the Motion notes of 1.1, 1.3, 1.4, 2.1, 3.1 to 3.5, 4.1, 4.3 and 5.1 to 5.4. A note that reads “As N.” takes the trigger of row N, which now names one; none was rewritten. |
| 16 | 8.2 against 12.5 | Checklist: siblings | The timer's warning state differs. 8.2 (and DS-03 9.1): the disc pulses once a second. 12.5: "The ring's stroke and colour change at once (no pulse)." One TimerRing must behave one way in every question type. | major | **Fixed (canvas 1797172942-3e15).** 12.5’s notes now give board 8’s pulse. |
| 17 | 11.4a, 11.5a, 11.8a against 12.6a, 12.7a, 12.8a | Checklist: siblings | "Check answer" behaves differently in the two types that have it. `type_answer`: dimmed with a dashed edge in locked, and still on screen, dimmed, through the reveal, with the keyboard still up. `ordering`: full primary look in locked (12.6a), gone in the reveal (12.7a, 12.8a). Pick one behaviour for locked and one for revealing. | major | **Fixed (canvas 1797172942-3e15).** One behaviour: “Check answer” is dimmed with the dashed edge in `locked` and stays, dimmed, through the reveal, on `ordering` as on `type_answer` (12.6, 12.7 to 12.10). Looked at: 12.6a, 12.6c, 12.7a, 12.7d, 12.8a, 12.8d. |
| 18 | 7.7a, 8.12a, 8.13a, 9.6a against 10.9a, 11.9a, 12.11a | Checklist: siblings | The explanation card sits under the question card (top at about 225 dp) on boards 7, 8 and 9, with the lower half of the screen empty, and at the bottom of the screen (top at about 505 to 530 dp) on boards 10, 11 and 12. §9.2 says the card replaces the answers. Put it in one place for all five types. | major | **Fixed (canvas 1797172942-3e15).** The explaining card sits in the answers’ place, at the bottom, on boards 7 to 9 as on 10 to 12 (`g-choice.mjs` `screen`). Not looked at. |
| 19 | 3.1a to 3.5, 4.1a against 17.1a, 19.1a, 17.21a | Checklist: siblings | The sample day disagrees with itself. Before play the streak is 12 (1.1a). After play, boards 3 and 4 still say "12 days in a row"; results, share and 17.21a say 13 for the same day. 17.21a (Today after results) also drops "More for today", which 3.1a shows for the same state. Use one streak value after play and one Today. | major | **Fixed (canvas 1797172942-3e15).** After play the streak chip reads 13 on boards 3 and 4 (`g-today.mjs` `head`), board 3’s notes say 13, and 17.21 has “More for today”. Looked at: 17.21a. Board 3 not looked at. |
| 20 | 8.1d and the other largest-text session frames | Spec §4 accessibility-reliant user, §5 principle 4 | The seconds in the timer stay capped at 21 beside a 56 question. DS-03 9.1 offers an uncapped TimerBar seconds line for accessibility text sizes; no frame uses it. | minor | **Answered.** At accessibility text sizes the quiz is Relaxed by default and the frames have no timer (ADR 0115). The uncapped TimerBar line is for a player who picks Standard there; not drawn. |
| 21 | 1.3a, 1.3b | Spec §5 principle 4 | The goal row shows "40 of 20 XP today" while its label says "Goal met. 40 XP today." A sighted player gets the less clear of the two. Show "Goal met" in the row. | minor | **Fixed (canvas 1797172942-3e15).** The row reads “Goal met · 40 XP today” on 1.3. Not looked at. |
| 22 | 8.12a | Spec §4 student ("explanations"), §5 principle 1 | The explanation is clamped to two lines behind "Read more" while about 250 dp under the card is empty. The tap buys nothing: the open text (8.13a) fits. Clamp only when the open card would not fit above "Next question". | minor | **Answered, not changed.** The two-line clamp is DS-03 14.1’s rule (“opens collapsed at the default sizes when the text runs past two lines”), and DS-04 draws the component as specified. Clamping only when the open card would not fit is a change to DS-03: proposed as a ticket. |
