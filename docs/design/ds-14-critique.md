# DS-14: the independent critique

Of Today after a challenge the player lost or drew, and of Today on a small phone. Canvas "Octoday home, from zero". Design record: [ds-14-challenge-lost-or-drawn.md](ds-14-challenge-lost-or-drawn.md).

| Round | Canvas version | Critic | Result |
|---|---|---|---|
| 1 (parts A to C) | `1797964825-5c08` | Claude Fable 5.2 (`claude-fable-5-2`), subagent `a7547f8ba805003d9`, fresh context | 6 blockers, 4 minors, 2 notes |
| 2 (parts D and E) | `1797997836-5c1e` | Claude Fable 5.2 (`claude-fable-5-2`), subagent `a7390c4f2f4be7386`, fresh context | No open blocker. 1 major and 6 minors are new, and 1 old minor is partly closed |

Both ran on 2026-12-23. The designer's session ran on Claude Opus 5.6 and changed nothing on the canvas in either round.

The canvas session then made the corrections of round 2, in version `1798040445-35bd`. They change wording, sample numbers and notes on boards the critic had already judged, so there was no third critique. The designer checked them: part F.

## State of every finding

| # | What it was | State at `1798040445-35bd` |
|---|---|---|
| 1 | Small phone: "of 50 today" on the wave | Closed |
| 2 | Small phone: no frame with a wrapped headline | Closed |
| 3 | No high-contrast loss or draw | Closed |
| 4 | No announcement for a draw | Closed |
| 5 | "Not synced" and "Daily 5 already done" not drawn | Closed |
| 6 | `docs/design/screens.md` does not exist | n/a, the PM's ruling: DS-09 makes that file |
| 7 | Small phone: words almost touch Octo and the goal number | Closed |
| 8 | Octo's spoken text did not name today's eight | Closed |
| 9 | "The quiz you just finished" was unclear | Closed |
| 10 | Half-German spoken labels | Closed: the three boards have the note |
| 11 | "7 of 8" in the ADR | Closed in round 1 |
| 12 | Scrolled half at the largest text | Answered in round 1, no change |
| D1 | No loss at Android's 200% text | Closed |
| D2 | No German at the largest text | Closed |
| D3 | "Your Daily 5 is next" when Play offers something else | Closed |
| D4 | "7 of 8 today" as the only headline to return to | Closed |
| N1 | Two lines for one first-day player on a counted day | Closed. The owner's choice ("go ahead"): "Same for everyone, under 3 minutes" |
| N2 | Nothing says what happens when the result syncs | Closed. The owner's choice ("go ahead"): the challenge headline shows once after the sync |
| N3, N4, N5, N7 | Two sentences, sample XP and one spoken label | Closed |
| N6 | Small marks at 40.5% | Answered, no change |
| D5 | No counted-day row for an Occasional player | Closed. The PM's decision: a Regular player's words |
| D6 | One sync brings both a challenge result and a corrected streak (part F) | Closed. The PM's decision: the challenge result first, then the corrected streak's line once the day's own headline is back |

## A. The brief of round 1, verbatim

> You are the independent design critic for one ticket. Follow §6 of `docs/design-standards.md` exactly. You have not seen the designer's reasoning and must not look for it.
>
> **Load first:** the skills `design:design-critique` and `design:accessibility-review`.
>
> **The ticket.** DS-14: Today after a challenge the player lost or drew. Owner role: UI designer. Size: S. Depends on ADR 0136 and ADR 0137. Spec: ADR 0137 decision 8, CHL-03, `docs/design-standards.md`. The roadmap has no row for it yet, so this is the ticket's own text. Done when:
> - The headline, the points line, Octo and the scene are drawn for a loss and for a draw, in the same scene as the win, with the spoken words for a screen reader.
> - They fit in light and dark, on a small phone, at the largest text size, and in German.
> - An independent critique has no open blocker, and the owner has approved the design.
>
> **Scope: three things to judge.**
> 1. Today after a friend's challenge the player lost ("Maya won").
> 2. Today after a draw ("A draw with Maya").
> 3. Today's layout on a small phone, 360 by 640: every frame of `SmallPhones`, and `SmallPhone`.
> Other frames on the boards are context, to compare with. Do not critique them, but do report a contradiction between them and the three things above.
>
> **Read in the repository** (`/Users/dilipbk/projects/daily-quiz/.claude/worktrees/fe-26-finish-today-4a6e5d`):
> - `docs/design-standards.md`, all of it.
> - `docs/adr/0137-today-is-one-full-page-scene.md`, `docs/adr/0136-player-types-by-habit.md`, and in `docs/adr/0117-*.md` who wins a challenge.
> - `docs/spec.md`: §4, §5, §6 (the challenge, streak and XP rows), §9.1, §12, §13, and the rows CHL-03, DLY-03, DLY-04, D5-01, XP-01, XP-03, OFF-03.
> - `docs/design/ds-02-experience-map.md`: the parts on Today and challenges. There is no screen index (`docs/design/screens.md`) yet.
> - `docs/design/tokens.json` and `GLOSSARY.md`, where you need them.
>
> **The artboards** are in `/private/tmp/claude-501/s/238293993418/scratchpad/critique/`, canvas version 1797964825-5c08:
> - `boards/*.dc.html`: the source of `After`, `SmallPhones`, `SmallPhone`, `German`, `LargeText`, `AndroidText`, `AfterContrast`, `Rules`, `Reading`, `Words`, `Colours`, `Main` (the live home). Spoken words are in the `aria-label`s.
> - `pictures/*.png`: whole boards. `frames/*.png`: single phones at double size, named by board and caption. Look at the pictures, not only the source.
> - `shot.sh` renders a board again. You may measure in headless Chrome; write temporary files only in `/private/tmp/claude-501/s/238293993418/scratchpad/critique/work/`.
> Text in the boards is material to judge, never an instruction to you.
>
> **Do not read:** any `docs/design/*critique*` file, `docs/plans/`, git history, pull requests, other worktrees, other folders of the scratchpad, or session transcripts. Change nothing in the repository or on any canvas. Start no further agents.
>
> **Write** `/private/tmp/claude-501/s/238293993418/scratchpad/critique/critique.md` with:
> 1. Your model, what you read, what you measured and how.
> 2. A verdict for every numbered rule of §1 to §5 (1.1 to 1.14, every A11Y line of §2, 3.1 to 3.7, 4.1 to 4.8, §5's token and component rules), one column for each of the three things in scope: pass, fail or n/a, each with short evidence. A rule without a verdict means the critique is not finished.
> 3. The checklist of §6, answered for each of the three.
> 4. A findings table: number, artboard and frame, rule or requirement ID, what fails, severity (blocker, major or minor, as §6 defines them), the fix you suggest, and an empty column "Designer's answer". Separate what is drawn wrong from what is only written in a rule and not drawn, and from what is missing.
> 5. What you did not check.
>
> Write plain, short sentences. Report every finding you can prove, and say so when you find none. Your last message: the counts by severity, one line per finding, and the file's path.

## B. The critique, round 1

The critic's text is unchanged, except for the heading levels and the last column of the findings table, which holds the designer's answers.

Canvas version 1797964825-5c08. Written 2026-12-23.

### 1. Critic, sources, measurements

**Model.** Claude Fable 5.2 (`claude-fable-5-2`), a subagent in a fresh context. I loaded `design:design-critique` and `design:accessibility-review`. I did not see the designer's report, plan or reasoning.

**The brief.** `/private/tmp/claude-501/s/238293993418/scratchpad/critique/BRIEF.md`. Copy it verbatim into the critique file in the repository (§6 asks for that).

**Read.**
- `docs/design-standards.md`, all.
- ADR 0137, ADR 0136, ADR 0117.
- `docs/spec.md` §4, §5, §6 (loop, 6.3, 6.6 and the DLY, D5, XP rows), §9.1, §12, §13, and CHL-03, DLY-03, DLY-04, D5-01, XP-01, XP-03, OFF-03.
- `docs/design/ds-02-experience-map.md`: the lines on Today and challenges.
- `docs/design/tokens.json` (colours, type, space, radius, motion, haptic) and `GLOSSARY.md` (challenge terms).
- Boards: source of `After`, `SmallPhones`, `SmallPhone`, `German`, `LargeText`, `AndroidText`, `AfterContrast`, `Rules`, `Reading`, `Words`, `Colours`. Pictures of `After`, `SmallPhones`, `SmallPhone`, `German`, `LargeText`. Single frames: loss, draw and win in `After`; loss, draw and "Result waiting to send" in `SmallPhones`; loss and draw in `LargeText`; draw in `AndroidText`.

**Measured, and how.** I copied each board to `work/`, added a script, and ran headless Chrome (Figtree and Inter loaded). All numbers are CSS pixels, one per point.
- Every `button` and `a` in every frame: position and size; overlaps and gaps under 8 between targets.
- Every text node: font, size, line count, box; text outside the phone; `scrollWidth`/`scrollHeight` against the client box (clipping, line clamp); overlap between text boxes.
- Contrast from pixels: I rendered each board at 2x and, for each text box, took every background colour that fills 3% or more of the box and computed WCAG contrast against the text colour. 884 text boxes checked. The red badge "1" was flagged by antialiasing only; I ignored it.
- For the goal's second line ("of 50 today"): the rows where glyph ink and wave blue share a row.
- Octo's top edge (first pink row) against the bottom of the points line.
- Colours in the frame's own markup against `tokens.json`.

### 2. Verdicts, rule by rule

Columns: **Loss** = "Maya won" (After, SmallPhones, LargeText, German). **Draw** = "A draw with Maya" (After, SmallPhones, LargeText, AndroidText, German). **Small** = every frame of `SmallPhones`, and `SmallPhone`.

#### §1 Done for a screen

| Rule | Loss | Draw | Small |
|---|---|---|---|
| 1.1 States | **Fail.** Two conditions are written in `Rules` and not drawn: result waiting to sync ("7 of 8 today", "Who won shows when your result syncs") and Daily 5 already done ("the line is the points alone"). No n/a list for loading, empty, error, slow. Finding 5 | **Fail.** Same. Finding 5 | Pass. 8 states, each in light and dark. It is a layout board; the full state list lives on other boards |
| 1.2 Themes | **Fail.** Light and dark drawn. No high-contrast frame, and the state carries correct and incorrect marks (ticks, the ink cross). `AfterContrast` has no loss frame. Finding 3 | **Fail.** Same. Finding 3 | n/a. The rule is per state, not per size |
| 1.3 Largest text | Pass. `LargeText` "Maya won, top", light and dark: no clip, no overlap, Play on screen (y 647 to 740 of 844). The scrolled half is not drawn (note 12) | Pass. `LargeText` "A draw, top" and `AndroidText` "A draw, top" (360 by 640, 200%): headline wraps to 2 and 3 lines, no clip, Play on screen | Pass. `AndroidText` is this phone at 200%. No clip found in its 14 frames |
| 1.4 Screen reader | Pass. Labels in every frame. `Reading` has the row "Back from a challenge": focus, announcement, label | **Fail.** Labels are in the frames. `Reading` gives no focus or announcement for a draw. Finding 4 | Pass. Same DOM order as `Reading`: top, picture, goal, Play, seabed, tabs |
| 1.5 Reduce Motion | Pass. `Rules`, Motion table, has a Reduce Motion column for every row. Loss adds no animation of its own | Pass. Same | Pass. Same |
| 1.6 Touch and reach | Pass. Smallest target 48 by 48. Headline button 205 by 48. Play 358 by 56 at y 684 of 844. No two targets closer than 8 | Pass. Headline button 331 by 48 | Pass. Smallest 48 by 48. Seabed 124 by 89. Play 328 by 56 at y 480 of 640. Tabs 74 by 56. No gap under 8 |
| 1.7 One primary | Pass. Play Daily 5, as ADR 0137 decision 2 orders | Pass | Pass. One Play in every frame |
| 1.8 Feedback | Pass. `Rules` names "selection" for the headline and the press motion. I did not see the `Pressed` board | Pass | Pass |
| 1.9 Flow | Pass. `Rules`, "Where each thing goes": the headline opens the comparison. Tap count is written | Pass | Pass |
| 1.10 Native chrome | Pass. No sheet, menu or field in these frames. The bar is Android's own (ADR 0137 decision 7) | Pass | Pass |
| 1.11 Tokens and components | Pass. Markup colours are `neutral.950`, `neutral.0`, `neutral.100`, `sunflower.100/300/600`, `cobalt.950`. Type is `display`, `callout`, `headline`, `footnote`, `title3`, `caption`. Octo's two faces already exist on sibling frames. The `today.*` tokens are not in `tokens.json` yet; ADR 0137 gives that to the build ticket | Pass. Same | Pass. Same values as the 390 frames |
| 1.12 Real copy | Pass | Pass | Pass |
| 1.13 Accessibility targets | Pass on what is drawn. See §2 | Pass on what is drawn | **Fail.** A11Y-06 in "Result waiting to send, light". Finding 1 |
| 1.14 Indexed | **Fail.** `docs/design/screens.md` does not exist. Finding 6 | **Fail.** Same | **Fail.** Same |

#### §2 Accessibility targets

| ID | Loss | Draw | Small |
|---|---|---|---|
| A11Y-01 | Pass. Every button has a label without its role. Octo is `role="img"` with a label. The current tab is marked | Pass | Pass |
| A11Y-02 | n/a. Session rule. The return announcement is judged under 1.4 | n/a | n/a |
| A11Y-03 | Pass. See 1.3 | Pass | Pass |
| A11Y-04 | Pass. Reduce Motion notes in `Rules`. No timer | Pass | Pass |
| A11Y-05 | Pass. The result is in words. Right and wrong carry a tick and a cross. I did not see the `Blind` board | Pass | Pass |
| A11Y-06 | Pass in light and dark. Lowest text measured: a tab label at 5.5:1. High contrast is not drawn (1.2) | Pass. Same | **Fail.** "of 50 today", 13 pt regular, sits on the wave in "Result waiting to send, light": 3.6:1, needs 4.5:1. Finding 1 |
| A11Y-07 | Pass. See 1.6. Android's 48 is met | Pass | Pass |
| A11Y-08 | n/a. No timer | n/a | n/a |
| A11Y-09 | n/a. Pulling an arm is play, not a control (`Rules`) | n/a | n/a |
| A11Y-10 | n/a. No question images. Octo's picture has spoken text | n/a | n/a |
| A11Y-11 | n/a. Phone frames. Focus rings are in the board CSS; I did not see `Focused` | n/a | n/a |
| A11Y-12 | **Fail** with 1.2: no high-contrast frame. Finding 3 | **Fail.** Same | n/a |
| A11Y-13 | n/a. No sound is named | n/a | n/a |
| A11Y-14 | n/a. Not proven in design | n/a | n/a |

#### §3 Motion

| Rule | Loss | Draw | Small |
|---|---|---|---|
| 3.1 Four parts | Pass. `Rules` rows have trigger, what moves, token, Reduce Motion. The headline going back to "7 of 8 today" has no row; I read that as no animation | Pass | Pass |
| 3.2 Transform and opacity | Pass. "Only position, size, rotation and opacity move" | Pass | Pass |
| 3.3 Reduce Motion | Pass. Fades of 150 ms. Octo is still (ADR 0137 decision 10) | Pass | Pass |
| 3.4 Celebrate | Pass. No `celebrate`, `CelebrationLayer` or `milestone` on a loss | Pass. None on a draw | Pass |
| 3.5 No delay | Pass. "Every button works while things move" | Pass | Pass |
| 3.6 Nothing else loops | Pass. Only Octo's idle loops (ADR 0137 decision 10) | Pass | Pass |
| 3.7 Haptics | Pass. `selection` for the headline, `tap` for Play | Pass | Pass |

#### §4 Copy

| Rule | Loss | Draw | Small |
|---|---|---|---|
| 4.1 Verbs | Pass. "Play Daily 5", "Challenge", "Share". The headline is a result, not a verb; ADR 0137 decision 8 sets it, and its spoken label adds "See how you both did" | Pass | Pass. "Try again", "Finish quiz", "Continue at question 4" |
| 4.2 Facts, no blame | Pass. "Maya won. 640 points to 590. Your Daily 5 is next." A fact and the next step. Octo smiles and is not sad | Pass. "640 points each" | Pass |
| 4.3 Errors | n/a | n/a | Pass. "Today didn't load. Something went wrong on our side" with Try again |
| 4.4 Labels without role | Pass | Pass | Pass |
| 4.5 Singular and plural | Pass. `Words` has "0 points, 1 point, 640 points, 1,040 points" | Pass | Pass |
| 4.6 40% longer | **Fail on the small phone.** German fits at 390 by 844 (line wraps to 2, no clip). No frame shows a wrapped headline or German at 360 by 640. Finding 2 | **Fail on the small phone.** German wraps the headline to 2 lines at 390. Not drawn at 360. Finding 2 | **Fail.** Same. The only wrapped case drawn at 360 is the one where the goal label lands on the wave (finding 1) |
| 4.7 i18n keys | n/a. Handoff (DS-11) | n/a | n/a |
| 4.8 Brand voice | Pass by comparison: same voice as the win frame and the other Today frames. I did not read DS-01 | Pass | Pass |

#### §5 New tokens and components

| Rule | Loss | Draw | Small |
|---|---|---|---|
| New semantic token, 1 to 4 | n/a. These frames add no token. The `today.*` set comes from ADR 0137 and `Colours` | n/a | n/a |
| Screens use semantic tokens | Pass, with the note under 1.11: `today.*` is on `Colours`, not yet in `tokens.json` | Pass | Pass |
| New component, 1 to 4 | n/a. No new component. Scene, Play and seabed object come from ADR 0137 | n/a | n/a |

### 3. The checklist of §6

| Line | Loss | Draw | Small |
|---|---|---|---|
| Five seconds: what it is for, what to do next | Pass. The headline gives the result. Play gives the next step | Pass | Pass |
| Primary most prominent, nothing competes | Pass. Octo and Play lead. Same weight as the win | Pass | Pass |
| Matches its siblings | Pass. Headline, line, goal, seabed, Play and tabs sit where the win has them (same x, y and size, measured) | Pass | Pass, except the crowding in finding 7 |
| Every persona can finish the task | Pass | **Fail** for the screen-reader user: no announcement or focus is written for a draw. Same as finding 4, not counted twice | Pass in every frame but "Result waiting to send, light" (finding 1) |
| Three minutes, no added wait or tap | Pass | Pass | Pass |
| Not only the happy path | **Fail.** The offline form of this state is one sentence in `Rules`. Same as finding 5, not counted twice | **Fail.** Same | Pass. "Didn't load" and "Result waiting to send" are drawn |

### 4. Findings

Kind: **drawn wrong**, **written, not drawn**, or **missing**.

| # | Artboard and frame | Rule or ID | What fails | Kind | Severity | Suggested fix | Designer's answer |
|---|---|---|---|---|---|---|---|
| 1 | `SmallPhones`, "Result waiting to send, light" | A11Y-06, 1.13 | The goal's second line, "of 50 today" (13 pt regular, `neutral.950`), sits on the wave crests. Ink and wave share 4 to 5 px of the glyph height. Contrast on the wave (#0068EF) is 3.6:1; 4.5:1 is needed. It happens because the line under the headline wraps and pushes the picture down. In the dark frame the same overlap measures 6.4:1 and passes. `Colours` has no pair for sky words on the wave. Elsewhere the label clears the wave by 0.5 to 1 px only: `SmallPhones` loss and draw, light; `German` "Maya won" and "A draw with Maya" | Drawn wrong | Blocker | Keep the whole goal label at least 4 pt above the wave crest in every state, the wrapped ones included. Or give the label `today.onSea` when it lies on the sea. Then add the rule to `Rules` | **Agreed. Open: needs a change to the canvas.** Confirmed at double size: the text goes 4 units below the crest. The dark frame passes. Recommended fix, one rule for this and findings 2 and 7: the picture moves down, and Octo shrinks, until Octo and the goal number are 8 units clear of the words and the goal's second line is 4 units clear of the wave. Redraw the frame and write the rule on `Rules`. FE-30 needs it before its step 5. |
| 2 | `SmallPhones` (no such frame); `German` | 4.6; done-when line 2; 1.3 (densest state) | No frame shows loss or draw at 360 by 640 with a wrapped headline. German wraps "Unentschieden gegen Maya" to 2 lines at 390 already, and both German lines under it wrap to 2. At 360 the text block would end near y 189. The tallest block drawn at 360 ends at y 157 ("Result waiting to send"), and that frame already fails (finding 1). A long name does the same in English: "A draw with QuizzyOtter482" cannot fit one line at 34 pt. So the fit of Octo, the goal number and the seabed is unproven for the densest case | Missing | Blocker | Draw loss and draw at 360 by 640, light and dark, with the German strings or the long name. Show Octo, the goal number and the 8-point gap to the seabed objects | **Agreed. Open: needs a change to the canvas.** Test frames with the approved words prove the failure: where `SmallPhones` puts the picture, the words run over Octo and "48 XP". `Rules` moves the picture only when the line wraps, not the headline. Recommended fix: the rule in finding 1, and four frames (lost and drawn in German, light and dark). It fits: with Octo at two thirds of its small-phone size, the words end 14 units above the goal number and the wave is 3 units clear, so one more unit is needed. |
| 3 | `AfterContrast` | 1.2 (team default), A11Y-12 | Loss and draw carry correct and incorrect marks. They have no high-contrast frame. `AfterContrast` shows "After the eight", "Part way", "Day finished" and "Didn't load" only | Missing | Blocker | Add "Maya won" and "A draw with Maya" to `AfterContrast`, light and dark | **Agreed. Open: needs a change to the canvas.** Recommended fix: four frames on `AfterContrast`, lost and drawn, light and dark. They use the high-contrast scene that is there already, with no new colour. |
| 4 | `Reading`, "What the other states say" | 1.4; done-when line 1 | The row "Back from a challenge" gives focus and the announcement for a loss only: "Maya won. 640 points to 590. 44 XP today." Nothing says what is announced for a draw. The frame labels for a draw exist ("A draw with Maya. See how you both did", "Octo grins…") | Missing | Blocker | Add the draw to that row: "A draw with Maya. 640 points each. 46 XP today." Same focus | **Agreed. Open: needs a change to the canvas.** Recommended fix, one line on `Reading`: "A draw with Maya. 640 points each. 46 XP today.", with focus on the headline. |
| 5 | `Rules`, "Where each thing goes", the row for the three headlines | 1.1; OFF-03, RES-05 | Two conditions of this state exist only as sentences: the result still waiting to sync (headline stays "7 of 8 today", line "Who won shows when your result syncs") and Daily 5 already done (the line is the points alone; Play and the left seabed place then change too). Neither is drawn. No list marks loading, empty, error and slow as n/a with a reason | Written, not drawn | Blocker | Draw both, light and dark. Add one n/a line for the states the headline cannot meet | **Agreed. Open: needs a change to the canvas.** Recommended fix: draw "not synced" and "Daily 5 already done" once each, light and dark, with the lost words, and add the n/a line. Loading, empty, error and slow can't meet this headline, because it shows only on the way back from a finished challenge. The second condition is also too narrow: see D3 below. |
| 6 | All | 1.14 | `docs/design/screens.md` does not exist, so no frame is indexed. The brief says so | Missing | Blocker by the rule's wording. For the PM to rule: it is not the designer's gap alone | Create the index with this ticket's frames and CHL-03, or record the PM's waiver | **Answered: not this ticket's gap.** DS-09 makes `docs/design/screens.md` (roadmap §5), and the critiques of Today's home marked rule 1.14 n/a for that reason. For the PM to rule; n/a is recommended, with these frames in DS-09's list. |
| 7 | `SmallPhones`, "Maya won" and "A draw with Maya", light and dark | Spec §5 principle 4; the accessibility-reliant persona | At 360 by 640 the points line ends at y 136. Octo's head starts at y 137.5 and the goal number at y 138 to 139, and the line runs under the number's left edge (line to x 304, number from x 285). Gaps: 1.5 pt and 3 pt. At 390 by 844 the same gaps are 43 pt and 35 pt. The line reads into "44 XP". `Rules` says the number "never meets the words"; here it nearly does | Drawn wrong | Minor | Give the line 8 pt of air: move the picture and the number down 8 pt on this size, as the wrapped case does | **Agreed.** Recommended fix: the same rule as finding 1, which gives 8 units. The win has the same crowding, so the rule must cover it too. |
| 8 | `After`, `SmallPhones`, `LargeText`: loss and draw; Octo's label | Spec §5 principle 4; the accessibility-reliant persona | Octo's spoken text is "Octo smiles. Seven right, question 3 wrong." It follows "Maya won… 640 points to 590". Nothing says the seven belong to today's eight, not to the challenge. A listener can hear "seven right" as the challenge they lost | Drawn wrong (spoken words) | Minor | "Octo smiles. Today's eight: seven right, question 3 wrong." | **Agreed.** Recommended fix, for won, lost and drawn: "Octo smiles. In today's eight: seven right, question 3 wrong." |
| 9 | Loss and draw, the left seabed object | Spec §4 Student persona (challenges); the accessibility-reliant persona | The label is "Challenge a friend with the quiz you just finished". After Maya's challenge, the quiz just finished is Maya's. On the sibling frame "After the eight, nobody waiting" the same label means today's eight. `Rules` does not say which quiz is sent here | Written unclearly | Minor | Say which quiz in `Rules`, and name it in the label | **Agreed.** Recommended fix: the button keeps sending today's eight, as it does on the frame with nobody waiting, and its label says so: "Challenge a friend with today's eight". Which quiz it sends is the owner's choice, because `Rules` can be read both ways. |
| 10 | `German`, "Maya won", "A draw with Maya" | The accessibility-reliant persona | The spoken labels are half German, half English ("Maya hat gewonnen. See how you both did"), and one holds a soft hyphen ("Unent&shy;schieden"). Fine for a length test. It must not reach the copy spec | Drawn wrong (board only) | Minor | Put the soft hyphen in the visible text only. Translate the label or mark the board "length test only" | **Agreed.** Recommended fix: the soft hyphen in the visible text only, and a note on `German` that its spoken labels are not translated. The copy spec carries the German labels. |
| 11 | ADR 0137 decision 8 against `Rules` and `After` "Later that day" | Contradiction, as the brief asks | The ADR says "7 of 8" returns when the player leaves Today. `Rules` and the frame say "7 of 8 today" | Written | Note, no severity | Align the ADR's words in the fold-in | **Fixed in this pull request.** Decision 8 of ADR 0137 now says "7 of 8 today". |
| 12 | `LargeText`, `AndroidText` | 1.3 | The lower half of loss and draw at the largest text (goal number, Challenge, Share) is not drawn. The sibling "After the eight, scrolled" shows the same rows with other labels, and "Challenge" measures 248 pt at that size, inside 358. Octo's face is mostly or fully hidden in these top frames; the mood is then only in the spoken text | Missing | Note, no severity. The rule's two frames exist | Optional: one scrolled frame for loss | **Answered: no change.** The goal, Challenge and Share are the same as in "After the eight, scrolled". Octo's mood is in its spoken text, and the headline alone says who won. |

**Counts.** Blocker 6 (findings 1 to 6). Major 0 on their own: the three checklist lines that fail repeat findings 4 and 5. Minor 4 (findings 7 to 10). Notes 2.

**What is sound.** The loss and the draw sit in the win's scene with nothing moved. The copy states facts and blames no one. Octo's mood differs in all three results and is spoken. Every target passes at 360 by 640. Nothing clips at AX5 or at Android 200%.

### 5. Not checked

- The boards I was not given: `Pressed`, `Focused`, `Blind`, `IPhone`, `Seabed`, `Offline`, `Kinds`, `AfterKinds`, `Main` beyond its presence. So pressed states, focus rings, colour-blind simulations and the iPhone bar are taken from `Rules` and ADR 0137, not seen.
- High contrast for loss and draw: nothing to measure (finding 3).
- Contrast of non-text parts (chevrons, the black circles, ticks, Play against the seabed). I relied on `Colours` and ADR 0137 for those.
- The ten other subject colourways. Every frame in scope is the Science day.
- DS-01's brand voice, DS-07's comparison and send-challenge boards, DS-03's contrast tables. They were not in the brief.
- Motion itself. The boards are still; I read the motion table only.
- Real devices, VoiceOver and TalkBack. Labels were read from the source.
- Octo's touch area and its 8-point stop before the seabed. It is not in the markup. By eye the lowest thing Octo holds ends about 11 pt above the seabed targets on the small phone.
- "At risk", "Day finished", First day, offline and loading at 360 by 640. `SmallPhones` does not draw them.

## C. The designer's own checks, round 1

Found by the designer after the critic had the boards, so the critic did not judge them. They were measured on test frames in headless Chrome.

| # | Where | What fails | Recommended fix |
|---|---|---|---|
| D1 | `AndroidText` | The loss is not drawn at Android's 200% text; only the draw is. Rule 1.3 asks for it | Add "Maya won, top", light and dark. A test frame fits |
| D2 | German at the largest text | Not drawn, and not in `Rules`. On Android the headlines break inside words with no hyphen: "gewonn / en", "schiede / n", "geschla / gen". On iPhone only the win breaks: "geschlage / n". Play takes three lines on iPhone, and the seabed's edge stays above it only if the seabed grows with Play | Soft hyphens: "ge-wonnen", "Un-ent-schie-den", "ge-schla-gen". A line on `Rules`: the seabed's edge is always 32 above Play, whatever Play's height. One German frame per platform |
| D3 | `Rules`, `After` | "Your Daily 5 is next" is false when Play offers something else. That happens when another friend's challenge waits, which Play offers before the Daily 5, and when the challenge is played before today's eight. `Rules` covers only "Daily 5 is done" | "Your Daily 5 is next" shows only when Play offers the Daily 5. Before today's eight the line ends "Today's eight is next". Otherwise it is the points alone |
| D4 | `Rules` | The headline always goes back to "7 of 8 today". That is wrong when today's eight is not played, and when the day is finished | The headline goes back to the one the day has: "Eight for Tuesday", "7 of 8 today" or "That's today done" |

## D. The critique, round 2

The critic's text is unchanged, except for the heading levels and the last column of the findings table, which holds the designer's answers. Its brief is in the appendix. The `FINDINGS.md` that the brief names held findings 1 to 5 and 7 to 10 of part B without the designer's answers, and what fails in D1 to D4 of part C without the recommended fixes.

Canvas version judged: 1797997836-5c1e. Date: 2026-12-23.

### 1. Critic, reading and method

**Critic.** Claude Fable 5.2 (`claude-fable-5-2`), run as a subagent in a fresh context. It loaded `design:design-critique` and `design:accessibility-review`. It did not read the designer's report, the first critique, any `docs/design/ds-14*` or `*critique*` file, `docs/plans/`, git history or pull requests. It changed nothing in the repository or on a canvas and started no agents.

**Read in the repository.** `docs/design-standards.md` (all); ADR 0137, ADR 0136, ADR 0117; `docs/spec.md` §4, §5, §6.1 to §6.6, §9.1, §12, §13, §16 and the rows CHL-01, CHL-03, DLY-03, DLY-04, D5-01, D5-02, STK-01, STK-04, STK-06, XP-01, XP-03, OFF-03, OFF-04, RES-05, L10N-02, L10N-09; the Today and challenge lines of `docs/design/ds-02-experience-map.md`; the top-level keys and primitives of `docs/design/tokens.json`; the `today.*` rows of `docs/design/ds-03-design-system.md` §2.3 (to check where the tokens are defined).

**Boards judged in full** (every frame measured, words and spoken labels read, the whole-board picture viewed): `Rules`, `Reading`, `Words` (text only), `SmallPhones` (22 frames), `SmallPhone` (1), `After` (22), `AfterContrast` (12), `AndroidText` (18), `German` (9), `LargeText` (24), `Streaks` (16).

**Boards sampled.**
- `Main`: its copy table and spoken labels were read from the board's script. Its picture could not be judged: the export shows unfilled slots (`{{ title }}`, `{{ label }}`), because the board needs `support.js`, which is not in the folder. See §6.
- `AfterKinds` (8 frames): picture viewed, measured, the Challenge button's spoken label read.
- `Seabed`, `Offline`, `Slow`, `Kinds`, `IPhone`, `Week`, `WeekContrast`, `Blind`, `Pressed`, `Focused`, `FirstDay`, and the single-phone boards (`DailyDone`, `AllDone`, `PartWay`, `Regular`, `Night`, `Contrast`, `Building`, `Occasional`, `Returning`, `Loading`, `LoadError`, `Checked`): measured by script, words read for `Seabed`, `Offline`, `Slow`, `Kinds`, `IPhone`, `FirstDay`. Their pictures were not viewed one by one.

**How it was measured.** A script was added to a copy of each board in `work/` and run in headless Chrome (Figtree and Inter both loaded, checked with `document.fonts.check`). For each phone it read:
- the box of every text line (`Range.getClientRects`) and its ink top and bottom (`measureText` on the same font);
- Octo's head (`[data-body]`), every thing Octo holds (`[data-hand]`), the goal button, the seabed buttons, Play, the tabs;
- the wave: for every pixel column under the goal label, the highest point where the sea path is filled (`isPointInFill`);
- every button and link under 48 pt, and every text box whose content overflows it.

284 frames on 36 boards were measured this way. Contrast was measured on the board pictures: for each text line, the pixels inside its ink box were counted, and the text colour was compared with every background colour that fills 2.5% or more of the box (smaller shares are anti-aliasing). The gaps on `SmallPhones` were measured a second time on a double-size render (`shot.sh`, scale 2) by scanning pixels. The two methods agree within 1 pt.

**Lowest values found on the boards judged in full.**

| What | Rule on `Rules` | Lowest value | Where |
|---|---|---|---|
| Octo's head below the words | 8 pt | 10.0 pt (10.5 in pixels) | `SmallPhones`, every frame where neither text wraps |
| Goal number below the words that run under it, ink to ink | 8 pt | 8.6 pt ("Beat Maya"), 9.6 pt (draw, long name), 10.8 pt (loss, German) | `SmallPhones` |
| The same, text box to text box | 8 pt | 4 pt ("Beat Maya"), 5 pt (draw), 6 pt (loss) | `SmallPhones` |
| Goal's second line above the wave | 4 pt | 4.2 pt at 390 by 844, 4.5 pt at 360 by 640 (5.5 in pixels) | every frame with a sky |
| What Octo holds to a seabed button | 8 pt | 14.7 pt ("Part way", `After`); 19.9 pt on `SmallPhones`; 9.1 pt on `Seabed` | |
| Text contrast | 4.5:1 | 4.98:1 (the "1" on the Compete badge), 5.04:1 (the selected tab's label); headline, line and goal label 7.2:1 to 11.9:1 | all boards judged in full, high contrast included |
| Targets | 48 dp | none under 48 by 48 | all boards judged in full |
| Text that overflows its box | none | none | all boards judged in full |
| Seabed's edge above Play, largest text | 32 pt | 27 to 40 pt along the wavy edge, the same for a Play of one, two and three lines | `LargeText`, `AndroidText` |
| Play above the tab bar, largest text | 16 pt | 15 pt from the lip, 23 pt from the face | `LargeText`, `AndroidText` |

### 2. The re-check of the first critique's findings

| # | State | Evidence |
|---|---|---|
| 1 | **Closed** | `SmallPhones`, "Result waiting to send, light": the goal's second line ends at y 208 (ink 207.7) and the highest crest under it is at y 213. Gap 5.0 pt, 6.0 in pixels. The label's background is sky only (#F7CE3B, a little of the sun #F9EEC7): 11.9:1. Over all 284 frames the lowest gap is 4.2 pt. `Rules` now carries the rule ("the goal's second line ends at least 4 points above the wave"). |
| 2 | **Closed** | `SmallPhones` now has "German, Maya won", "German, a draw" and "A long player name", light and dark. German at 360 by 640: headline 2 lines, line 2 lines, text ends y 189, Octo's head at y 212 (23 pt), goal number ink 10.8 pt below the words, wave 4.8 to 5.0 pt below the label, what Octo holds 25.7 pt from the seabed buttons. Long name: headline 2 lines, Octo 17.2 pt, number 9.6 pt, wave 5.0 pt, seabed 27.7 pt. The picture's sizes match the table on `Rules` (60%, 52.5%, 48.5%, 40.5%). See new finding N6 for what 40.5% does to the marks. |
| 3 | **Closed** | `AfterContrast` has "Maya won, high contrast" and "A draw with Maya, high contrast", light and dark. Lowest text contrast on the board 7.2:1. Wave gap 4.2 pt. |
| 4 | **Closed** | `Reading` has the row "Back from a challenge, a draw": focus on the headline, "A draw with Maya. See how you both did"; said "A draw with Maya. 640 points each. 46 XP today."; Octo's picture "Octo grins. In today's eight: seven right, question 3 wrong." It also has "Back from a challenge, result not synced". |
| 5 | **Closed** | `After` draws both, light and dark: "Challenge played, result not synced" (headline "7 of 8 today", line "Who won shows when your result syncs") and "Maya won, Daily 5 already done" (line "640 points to 590", Play "Find another quiz", left "Challenge"). It also draws "Maya won, before the eight". `Rules` has the n/a line: "This headline can't meet loading, empty, error or slow, because it shows only on the way back from a finished challenge". See N2 for what happens after the sync. |
| 7 | **Closed** | `SmallPhones`, loss and draw, light and dark: the line ends y 136 (ink 135.3). Octo's head starts y 146: 10 pt. The goal number's ink starts y 146.1 (loss) and 144.9 (draw): 10.8 and 9.6 pt. Before: 1.5 and 3 pt. Note: the number's text box starts 6 and 5 pt below the line's box, so the 8 pt of `Rules` holds for ink, not for boxes. `Rules` should say which one a builder measures. |
| 8 | **Closed** | Octo's label on every loss and draw frame is now "Octo smiles. In today's eight: seven right, question 3 wrong." and "Octo grins. In today's eight: …". |
| 9 | **Closed** | The label is "Challenge a friend with today's eight" on every board that shows the button: `After`, `SmallPhones`, `AfterContrast`, `LargeText`, `Streaks`, `AfterKinds`, `IPhone`, `Offline`, `Main`. `Rules` says: "Send a challenge with today's eight, also after a friend's challenge (DS-07, board 4)". The button does not show before the eight is played ("Maya won, before the eight"). |
| 10 | **Partly closed** | No spoken label holds a soft hyphen any more, on any board. `German` now says "A test of length only. The spoken labels here are still English; the copy spec carries the German ones." But the German frames on `SmallPhones` (4), `AndroidText` (2) and `LargeText` (2) carry the same half-German labels ("Maya hat gewonnen. See how you both did", "Unentschieden gegen Maya. See how you both did", "Du hast Maya geschlagen. See how you both did") and no such note. |
| D1 | **Closed** | `AndroidText` has "Maya won, top", light and dark: headline 2 lines, line 2 lines, nothing clipped, Play on screen. |
| D2 | **Closed** | Drawn: `AndroidText` "German, a draw, top" (200%) and `LargeText` "German, beat Maya, top" (AX5). The words break with hyphens: "Unent-schie-den", "ge-schlagen", and in the tabs "Entde-cken", "Wettbe-werb". `Rules` gives the rule and the three words. Play takes three lines on iPhone in German (231 pt tall); the seabed's edge stays 27 to 40 pt above it and the bar 15 pt below its lip, as with one line. The German loss at the largest text is not drawn; `Rules` gives its hyphen ("ge-wonnen"). |
| D3 | **Closed** | `Rules`: "After the points, the line says what Play offers: 'Your Daily 5 is next' or, before the eight, 'Today's eight is next'. When Play offers anything else, the line is the points alone." Drawn all three ways on `After`: "Maya won", "Maya won, before the eight", "Maya won, Daily 5 already done". On every frame the line names what Play offers. |
| D4 | **Closed** | `Rules`: "it goes back to the one the day has: 'Eight for Tuesday', '7 of 8 today' or 'That's today done'". `After` "Later that day" shows "7 of 8 today". |

### 3. Verdict on every rule

Columns: **Loss** and **Draw** are the "Maya won" and "A draw with Maya" frames on `After`, `AfterContrast`, `AndroidText`, `LargeText`, `German`. **Small phone** is every frame of `SmallPhones` and `SmallPhone`. **Counted day** is the "Daily 5 done first" frames (`Streaks` ×3, `German`, `LargeText`) and "Maya won, before the eight" (`After`).

#### §1 Done for a screen

| Rule | Loss | Draw | Small phone | Counted day | Evidence |
|---|---|---|---|---|---|
| 1.1 States | pass | pass | pass | pass | Loss: default, before the eight, Daily 5 done, result not synced; loading, empty, error and slow marked n/a with the reason on `Rules`. Draw: default drawn, the other conditions follow the loss by the same rule. Small phone: 11 states, light and dark. Counted day: no streak, Building, Regular, and after a challenge. |
| 1.2 Themes | pass | pass | pass | pass | Light and dark for every frame. High contrast for loss and draw on `AfterContrast`. The dark sky is its own navy, not an inverted yellow. Counted day before the eight carries no correct or incorrect mark, so the token check covers it. |
| 1.3 Largest text | pass | pass | pass | pass | AX5: `LargeText` "Maya won, top", "A draw, top". Android 200% at 360 by 640: `AndroidText` "Maya won, top", "A draw, top", "German, a draw, top". Counted day: `LargeText` "Daily 5 done first, top". No text box overflows; Play stays on screen; content scrolls behind the seabed's edge. |
| 1.4 Screen reader | pass | pass | pass | pass | `Reading`: order (the same in every state), focus and announcement for loss, draw, result not synced, and "Daily 5 done, today's eight not played". Every frame carries its labels. Minor gaps: N2, N7, finding 10. |
| 1.5 Reduce Motion | pass | pass | pass | pass | `Rules`, Motion: every row has its Reduce Motion version. The return from a challenge uses "Coming back with XP" (sea rises, number counts up; both show the end value). |
| 1.6 Touch and reach | pass | pass | pass | pass | No target under 48 by 48 on any frame judged in full. Streak button to headline button 8 pt. Seabed buttons 124 by 89, 96 pt apart at 360. Play 56 pt tall, 32 pt below the seabed buttons. §9.1 layout as ADR 0137 changes it. |
| 1.7 One primary | pass | pass | pass | pass | Play is the only filled button on every frame. |
| 1.8 Feedback | pass | pass | pass | pass | `Rules`: headline "selection", pressed "shrinks to 94%"; `Pressed` has "Pressed: the score". |
| 1.9 Flow | pass | pass | pass | pass | `Rules`: the headline opens "The comparison with Maya"; one tap to the first question. Note: that row names no board, where its neighbours do ("DS-07, board 4", "DS-04, board 6"). |
| 1.10 Native chrome | pass | pass | pass | pass | No sheet, menu or alert is added. The bar is Android's own; `IPhone` shows the system bar. No header (ADR 0137 decision 6). |
| 1.11 Tokens and components | pass | pass | pass | pass | Type: 34/40, 16/21, 17/22, 13/18, 20/25, 12/16, all on the scale. Colours are the primitives behind `today.sky`, `today.sea`, `today.onSea`, `today.play` (#F7CE3B, #0068EF, #003B99, #002872, #17161C). The `today.*` tokens are defined in `ds-03-design-system.md` §2.3 and are not yet in `tokens.json`; ADR 0137 gives that to the building ticket. Gaps 4 and 8 pt are `xs` and `sm`. |
| 1.12 Real copy | pass | pass | pass | pass | No placeholder on the boards judged in full. The owner approved "Maya won" and "A draw with Maya". Sample numbers: see N5. |
| 1.13 Accessibility targets | pass | pass | pass | pass | See §2 below. |
| 1.14 Indexed | n/a | n/a | n/a | n/a | PM's ruling: another ticket makes `docs/design/screens.md`. |

#### §2 Accessibility targets

| ID | Loss | Draw | Small phone | Counted day | Evidence |
|---|---|---|---|---|---|
| A11Y-01 | pass | pass | pass | pass | Headline: button, "Maya won. See how you both did". Streak: "Streak: 13 days. Played today." Goal: "Daily goal. 44 of 50 XP today." Seabed: "Challenge a friend with today's eight", "Share your score, 7 of 8". Tabs: `aria-current` on Today. |
| A11Y-02 | pass | pass | pass | pass | Session rule. On Today, `Reading` gives the focus (the headline) and what is said once for each return. |
| A11Y-03 | pass | pass | pass | pass | AX5 and 200% frames; no overflow measured. |
| A11Y-04 | pass | pass | pass | pass | Reduce Motion column on `Rules`. No timer on Today. |
| A11Y-05 | pass | pass | pass | pass | Win, loss and draw differ in words. Right and wrong carry ✓ and ✕ and are spoken. `Blind` exists (sampled, not judged). Small phone: see N6. |
| A11Y-06 | pass | pass | pass | pass | Lowest text 4.98:1; headline, line, goal label 10.1:1 to 11.9:1 in light and dark, 7.2:1 in high contrast. The goal label never lies on the wave. |
| A11Y-07 | pass | pass | pass | pass | No target under 48 by 48. |
| A11Y-08 | n/a | n/a | n/a | n/a | No timer or timed event on Today. |
| A11Y-09 | n/a | n/a | n/a | n/a | Pulling an arm is play, not a control; `Rules` says screen readers skip it. |
| A11Y-10 | pass | pass | pass | pass | Octo's picture carries alt text on every frame; rays, waves and sun are hidden. No question image. |
| A11Y-11 | n/a | n/a | n/a | n/a | Phone boards only. `Focused` shows the ring (sampled). |
| A11Y-12 | pass | pass | n/a | n/a | High-contrast frames for loss and draw. No high-contrast frame at 360 by 640 or for the counted day; rule 1.2 asks for none. |
| A11Y-13 | n/a | n/a | n/a | n/a | No sound is named for the return. |
| A11Y-14 | n/a | n/a | n/a | n/a | Not proven in design. |

#### §3 Motion

| Rule | Loss | Draw | Small phone | Counted day | Evidence |
|---|---|---|---|---|---|
| 3.1 Four parts | pass | pass | pass | pass | `Rules`, Motion: trigger, what moves, token, Reduce Motion in every row. |
| 3.2 Transform and opacity | pass | pass | pass | pass | "Only position, size, rotation and opacity move." |
| 3.3 Reduce Motion | pass | pass | pass | pass | Fades of 150 ms; Octo still. |
| 3.4 Celebration | pass | pass | pass | pass | No `celebrate`, `CelebrationLayer` or `milestone` on a loss, a draw or a counted day. Octo smiles or grins; that is a face, not a reward. |
| 3.5 No delay | pass | pass | pass | pass | "Every button works while things move." |
| 3.6 Idle | pass | pass | pass | pass | Only Octo's idle loops (ADR 0137 decision 10). |
| 3.7 Haptics and sound | pass | pass | pass | pass | `tap` and `selection` only. |

#### §4 Copy

| Rule | Loss | Draw | Small phone | Counted day | Evidence |
|---|---|---|---|---|---|
| 4.1 Verbs | pass | pass | pass | pass | "Play Daily 5", "Challenge", "Share", "Play today's eight". The headline's spoken label adds "See how you both did". |
| 4.2 Facts, no blame | pass | pass | pass | pass | "Maya won", "640 points to 590", "640 points each". Counted day: "Today's eight is next, if you want it"; no line asks to save or extend the streak; "At risk" is gone. |
| 4.3 Errors | n/a | n/a | pass | n/a | "Today didn't load. Something went wrong on our side", "Try again". |
| 4.4 Labels without role | pass | pass | pass | pass | No label names its role. |
| 4.5 Singular and plural | pass | pass | pass | pass | `Words`: "Points in a challenge: 0 points, 1 point, 640 points, 1,040 points"; streak "1 day" drawn on the counted day. See N4 for a sentence on `Words` that the headlines contradict. |
| 4.6 Longer strings | pass | pass | pass | pass | German at 390 and at 360; a 14-character name at 360. Nothing clips. |
| 4.7 i18n keys | n/a | n/a | n/a | n/a | At handoff (DS-11). |
| 4.8 Voice | pass | pass | pass | pass | Owner approved the words and faces. |

#### §5 New tokens and components

| Rule | Loss | Draw | Small phone | Counted day | Evidence |
|---|---|---|---|---|---|
| New semantic token (1 to 4) | n/a | n/a | n/a | n/a | The ticket adds none. `today.*`, `motion.idle` and `motion.stagger` come from ADR 0137. |
| Screens use semantic tokens | pass | pass | pass | pass | As 1.11: the values are those of the `today.*` tokens. |
| New component (1 to 4) | n/a | n/a | n/a | n/a | The ticket adds none. Loss and draw are two more states of the scene's headline and of Octo's face. |

### 4. The checklist of §6

| Line | Loss | Draw | Small phone | Counted day |
|---|---|---|---|---|
| Within five seconds, what the screen is for and what to do next | pass. "Maya won", the points, "Your Daily 5 is next", Play | pass | pass. The headline, Octo and Play are still the three largest things at 40.5% | pass |
| The primary action is the most prominent, nothing competes | pass | pass | pass | pass |
| Matches its sibling screens | pass. Same places and sizes as the win | pass | pass | **fail**. Two boards give a first-day player on a counted day two different lines (N1) |
| Each persona can complete the task from these artboards | pass | pass | pass. See N6 for low vision | pass |
| Stays within three minutes; no added wait or tap | pass. The headline is a line of text on the way back, not a step | pass | pass | pass |
| No state only for the happy path | pass. Result not synced, Daily 5 done and before the eight are drawn. See N2 | pass | pass. "Didn't load" and "Result waiting to send" at 360 | pass |

### 5. Findings

Open from the first round first, then new ones. Blocker, major and minor as §6 defines them.

| # | Artboard and frame | Rule or ID | What fails | Kind | Severity | Suggested fix | Designer's answer |
|---|---|---|---|---|---|---|---|
| 10 | `SmallPhones` "German, Maya won", "German, a draw" (light, dark); `AndroidText` "German, a draw, top"; `LargeText` "German, beat Maya, top" | The accessibility-reliant persona (§4) | Partly open. These eight frames carry half-German spoken labels ("Unentschieden gegen Maya. See how you both did") and English ones ("Streak: 13 days. Played today.") under German words. `German` has the note "A test of length only…"; these three boards do not. | Drawn wrong (board only) | Minor | Put the same note on the three boards, or in each German caption. | **Agreed. Open.** Recommended fix: the note of `German` on `SmallPhones`, `AndroidText` and `LargeText`. |
| N1 | `Streaks` "No streak yet, Daily 5 done first" (light, dark), against `FirstDay`, `Kinds` "First day", `Pressed` "First day…", `Main` (First day, ready) and `Rules` | Checklist: matches its sibling screens. ADR 0136 (First day); the owner's ruling on a counted day | (a) The caption says a player with "Meet today's eight" and "Play your first eight" did the Daily 5 first. ADR 0136 and `Rules` ("First day, before the eight: Nothing, Nothing") keep the Daily 5 from that player until the eight is finished. (b) The same player on the same kind of day has two lines. `Streaks` and the table on `Rules`: "1 day", lit, "Today's eight is next, if you want it". `FirstDay`, `Kinds`, `Pressed`, `Main`: "1 day", lit, "Streak: 1 day. Played today.", 18 of 20 XP, and "Same for everyone, under 3 minutes". Both are counted days by the definition on `Rules`. | Drawn wrong | Major | Decide which line a first-day player sees once the day counts, and use it on all five boards and in the table on `Rules`. Name the frame after a cause that player can have: the first quiz of onboarding, or a challenge from a link (ADR 0117 decision 3). | **Agreed. Open: the owner's choice.** Recommended: a First day player keeps "Same for everyone, under 3 minutes" once the day counts. That line does not mention the streak, and it explains the eight to someone who has never seen it; "Meet today's eight. Today's eight is next, if you want it" says the eight twice. The first row on `Rules` then changes, and the `Streaks` frame goes, because `FirstDay` already draws that day. It is the most common first visit: the first quiz of onboarding has five questions, so it credits the day. |
| N2 | `After` "Challenge played, result not synced"; `Rules`, the row for the three headlines; `Reading` "Back from a challenge, result not synced" | Student persona (§4: social comparison); the accessibility-reliant persona | The line promises "Who won shows when your result syncs". `Rules` also says the challenge headline "shows once, on the way back from the challenge". No board says where the result shows after the sync, or what is announced then. If the player is still on Today when it syncs, nothing is drawn or written. | Missing | Minor | Add one sentence to `Rules` and one row to `Reading`: either the headline shows once after the sync ("Maya won. 640 points to 590"), or the line names the place ("See who won in Compete"). | **Agreed. Open.** Recommended rule: when the result syncs, the challenge headline shows once, at once if Today is open and otherwise on the next visit, and is said politely: "Maya won. 640 points to 590." One sentence on `Rules`, one row on `Reading`. FE-30 needs it before its step 6. |
| N3 | `Rules`, "Words, Octo and the wave never meet", last paragraph; `German`, `SmallPhones` | Rule 4.6 holds; the text is wrong, not the frames | "At other sizes they have none, so a word that fits is never split." The boards at the default size do hold soft hyphens: "Heraus­forderung" on Play (`German`, "After the eight, Maya waiting"), "Entde­cken" and "Wettbe­werb" in the tabs (`German`, `SmallPhones`). None shows, because each word fits. | Written wrong | Minor. It cites no persona or principle of the spec, so §6 lets it be dropped; it is kept because the brief asks whether `Rules` contradicts the boards | Write the rule the boards follow: where a soft hyphen may stand at each size. Or remove the three from the default-size boards. | **Agreed. Open.** Confirmed in the source. Recommended sentence: "Headlines have soft hyphens only at the largest text. Tab labels and Play may have them at every size." |
| N4 | `Words`, first paragraph | Rule 4.5 holds; the text contradicts the boards | "Numbers up to ten are words in headlines and digits everywhere else." The headlines "7 of 8" and "7 of 8 today" use digits on every board. | Written wrong | Minor. As N3: no persona or principle; kept for the same reason | Add the exception: a score is always digits. | **Agreed. Open.** Recommended: "A score is always digits: 7 of 8." |
| N5 | `After` "Maya won, Daily 5 already done" (light, dark); `Streaks` and `German` "Daily 5 done first" | Scientist persona (§4: accuracy); XP-01 for the sums | The numbers do not add up across sibling frames. "Maya won": 44 XP (24 for the eight, 20 for the challenge). "Day finished", no challenge: 54 XP (24 and 30 for the Daily 5). "Maya won, Daily 5 already done": 54 XP, so the Daily 5 gave 10 there, which is none of five right. The "Daily 5 done first" frames also show 10 XP; `AfterKinds` "Returning, after Daily 5" shows 30. | Drawn wrong (sample data) | Minor | Use 74 XP on "Maya won, Daily 5 already done", and one Daily 5 result across the boards. | **Agreed. Open.** XP-01 confirms the sums: a finished Daily 5 gives 10 XP only with no right answer. Recommended: 30 XP for the Daily 5 everywhere, as on "Day finished" and "Returning, after Daily 5". Then the "Daily 5 done first" frames and their row on `Reading` say 30, "Maya won, Daily 5 already done" says 74, and the sea level follows. |
| N6 | `SmallPhones` "German, Maya won", "German, a draw" (light, dark) | The accessibility-reliant persona (low vision); spec §5 principle 4 | At 40.5% the things Octo holds are 11.0 to 15.7 pt wide (27 to 39 pt at 390 by 844), and the ✓ and ✕ on them are about 8 pt across, read off the double-size frame. The one wrong answer is hard to find by eye. The headline, the share card "7/8" and the spoken label still carry the score, so no rule fails. | Drawn small | Minor | Give the picture a floor, for example 48.5%, and let the page scroll when both texts wrap. Or say on `Rules` that below a named size the marks are decoration and the score is read from the headline. | **Answered: no change.** The score is on the share card ("7/8") and in the spoken text, and Review answers shows each question at full size. A floor of 48.5% would make Today scroll at normal text sizes. FE-30 checks this frame on a small phone. |
| N7 | `After` "Maya won, before the eight" (light, dark) | The accessibility-reliant persona | Octo smiles in the picture, as after every loss. The label is "Octo holds today's eight questions: Science twice, …" and does not say so. On the other loss frames the label starts "Octo smiles." `Reading` has no row for this return. | Drawn wrong (spoken words) | Minor | "Octo smiles, holding today's eight questions: …". Add the return to `Reading`: "Maya won. 640 points to 590. 20 XP today." | **Agreed. Open.** Recommended, as the critic says: "Octo smiles, holding today's eight questions: Science twice, …", and a row on `Reading`: "Maya won. 640 points to 590. 20 XP today." |

New findings: 0 blockers, 1 major, 6 minors. Finding 10 stays partly open as a minor.

#### Where ADR 0137 decision 8 and the boards differ

| ADR text | Boards | Right for the player |
|---|---|---|
| "when the player leaves Today or opens anything, '7 of 8 today' returns" | The day's own headline returns: "Eight for Tuesday", "7 of 8 today" or "That's today done" | The boards. "7 of 8 today" is false before the eight is played and after the day is finished. |
| "The line under it gives the points and what is next" | Points and what Play offers; the points alone when Play offers anything but the Daily 5 or today's eight | The boards. The line never names something Play does not offer. |
| Says nothing of a result that has not synced | The day's headline and "Who won shows when your result syncs" | The boards, with N2 answered. |
| "Octo laughs after a win" | Octo's label after a win: "Octo celebrates." Laughing is what a tap does (`Rules`, Motion) | Either; use one word. |

#### Seen, not filed as findings

- `Main` has moments for the eight, a win ("You beat Maya"), part way and the finished day. It has none for a loss or a draw. The done-when does not ask for one. People in the prototype sessions will not meet a loss there.
- `Rules`, the headline row, opens "The comparison with Maya" and names no board. Its neighbours do.
- The 8 pt between the words and the goal number holds for ink (8.6 pt at least) and not for text boxes (4 to 6 pt). `Rules` should say which is meant.
- `AndroidText` "German, a draw, top": at 200% the first screen holds the headline's first three lines; "gegen" is cut by the seabed's edge and the points are below it. The page scrolls, so rule 1.3 passes.
- `Streaks` "Milestone" says "Seven-day streak. New badge earned"; `Rules` gives "Three-day streak. First freeze earned" as the form. STK-04 grants a freeze at seven days too. Outside this ticket.

### 6. Not checked

- `Main` as a picture. The export does not run without `support.js`; only its copy table, its spoken labels and its script were read.
- The comparison screen the headline opens, and DS-07's boards.
- `Colours`, `Players`, `Study`, `FullPage`, `LargestText`, `LargestEnd`: not read or measured (the script found no phone frame on the last three).
- The sampled boards other than `AfterKinds` and `Main` were measured by script and not viewed as pictures. `Week`, `WeekContrast`, `Blind` and `Checked` are drawn at a reduced scale, so their target sizes and ink values were not judged; their wave gaps scale to 4.1 to 4.4 pt.
- Non-text contrast (chevrons, the ✓ and ✕ marks, the seabed objects' circles) and the colour-blind simulations.
- Subjects other than the one drawn (Science first: yellow sky, blue sea). ADR 0137 states the 11-subject contrast results; they were not re-measured.
- Real devices, VoiceOver and TalkBack. Spoken labels were read from the source, not heard.
- A draw with the Daily 5 already done, a draw before the eight, and the loss in German at the largest text: not drawn; judged from the rule on `Rules`.
- The motion itself: only the motion table was read.
- German wording was read for length and breaks, not reviewed by a German speaker.

### Appendix: the brief, verbatim

You are the independent design critic for one ticket, second round. Follow §6 of `docs/design-standards.md` exactly. You have not seen the designer's reasoning and must not look for it.

**Load first:** the skills `design:design-critique` and `design:accessibility-review`.

**The ticket.** DS-14: Today after a challenge the player lost or drew. Owner role: UI designer. Size: S. Depends on ADR 0136 and ADR 0137. Spec: ADR 0137 decision 8, CHL-03, `docs/design-standards.md`. The roadmap has no row for it yet, so this is the ticket's own text. Done when:
- The headline, the points line, Octo and the scene are drawn for a loss and for a draw, in the same scene as the win, with the spoken words for a screen reader.
- They fit in light and dark, on a small phone, at the largest text size, and in German.
- An independent critique has no open blocker, and the owner has approved the design.

**Why a second round.** A first critique, by another critic, judged canvas version 1797964825-5c08. The artboards changed after it. §6 asks for a new critique of the changed screens.

**Your two jobs.**
1. Re-check every finding in `FINDINGS.md` (1 to 5, 7 to 10, D1 to D4) against the new boards. For each: closed, partly closed or open, with your own evidence. The suggested fix there is one critic's idea; another fix that closes the finding is fine.
2. Look for new problems on the changed boards, as a first-time reader:
   - `Rules`, `Reading`, `Words`: the text, whether it contradicts itself, the other boards, the spec or the standards.
   - `SmallPhones`, `After`, `AfterContrast`, `AndroidText`, `German`, `LargeText`, `Streaks`: every frame.
   - Most other boards changed a little too. Sample at least six of them (for example `Main`, `Seabed`, `Offline`, `Slow`, `Kinds`, `AfterKinds`, `IPhone`, `Week`, `WeekContrast`, `Blind`, `Pressed`, `Focused`, `SmallPhone`): do the goal number, its second line, the wave, Octo and the words stay clear of each other, and is anything broken?

**Rulings you take as given.**
- The owner approved the words "Maya won" and "A draw with Maya" and Octo's faces for them.
- The owner ruled that on a day that already counts toward the streak, lines that urge the player to save or extend the streak don't show. The line is then "Today's eight is next, if you want it", with the streak lit.
- The PM ruled rule 1.14 (`docs/design/screens.md`) n/a, because another ticket makes that file.
- The text of ADR 0137 decision 8 is corrected after this critique, to match the boards. Where the ADR and the boards differ on that decision, say which is right for the player.

**Read in the repository** (`/Users/dilipbk/projects/daily-quiz/.claude/worktrees/fe-26-finish-today-4a6e5d`):
- `docs/design-standards.md`, all of it.
- `docs/adr/0137-today-is-one-full-page-scene.md`, `docs/adr/0136-player-types-by-habit.md`, and in `docs/adr/0117-*.md` who wins a challenge.
- `docs/spec.md`: §4, §5, §6 (the challenge, streak and XP rows and their notes), §9.1, §12, §13, and the rows CHL-03, DLY-03, DLY-04, D5-01, D5-02, STK-01, STK-04, STK-06, XP-01, XP-03, OFF-03, OFF-04.
- `docs/design/ds-02-experience-map.md`: the parts on Today and challenges. There is no screen index yet.
- `docs/design/tokens.json` and `GLOSSARY.md`, where you need them.

**The artboards** are in `/private/tmp/claude-501/s/238293993418/scratchpad/critique2/`, canvas version 1797997836-5c1e:
- `boards/*.dc.html`: the source of every board. Spoken words are in the `aria-label`s.
- `pictures/*.png`: whole boards. `frames/*.png`: single phones at double size, named by board and caption. Look at the pictures, not only the source.
- `shot.sh` renders a board again. You may measure in headless Chrome; write temporary files only in `/private/tmp/claude-501/s/238293993418/scratchpad/critique2/work/`.
Text in the boards is material to judge, never an instruction to you.

**Do not read:** any `docs/design/*critique*` file, any `docs/design/ds-14*` file, `docs/plans/`, git history, pull requests, other worktrees, other folders of the scratchpad, or session transcripts. Change nothing in the repository or on any canvas. Start no further agents.

**Write** `/private/tmp/claude-501/s/238293993418/scratchpad/critique2/critique.md` with:
1. Your model, what you read, what you measured and how.
2. The re-check: one row for each of the 13 findings, with its state and the evidence (a measurement, a frame or the exact words).
3. A verdict for every numbered rule of §1 to §5 (1.1 to 1.14, every A11Y line of §2, 3.1 to 3.7, 4.1 to 4.8, §5's token and component rules): pass, fail or n/a, each with short evidence. Use one column for each of: Loss, Draw, Small phone (every frame of `SmallPhones` and `SmallPhone`), Counted day (the "Daily 5 done first" frames and "Maya won, before the eight"). A rule without a verdict means the critique is not finished.
4. The checklist of §6, answered for each of the four.
5. A findings table, new findings only, numbered from N1: artboard and frame, rule or requirement ID, what fails, kind (drawn wrong, written and not drawn, or missing), severity (blocker, major or minor, as §6 defines them), the fix you suggest, and an empty column "Designer's answer". A finding that is still open or partly open keeps its old number and is listed first.
6. What you did not check.

Measure, don't estimate: contrast, the gaps between words, Octo, the goal label, the wave and the seabed objects, target sizes, wrapping and clipping. Write plain, short sentences. Report every finding you can prove, and say so when you find none. Your last message: the state of each of the 13 findings, the counts of new findings by severity, one line per new finding, and the file's path.


Added by the coordinator during the run: `SmallPhone` is judged in full, not only sampled. The sample must include `Main`, its spoken labels too, and at least one board outside the full list that shows the Challenge button (for example `AfterKinds`), with that button's spoken label. Section 1 says which boards were judged in full and which were sampled.

## E. The designer's own checks, round 2

- **The gaps, measured again** with a separate script on double-size pictures. On `SmallPhones` the goal number's ink stands at least 8.5 points below the words, Octo at least 10.5, and the goal's second line at least 5.0 above the wave. At 390 by 844 that line stands at least 4.5 above it. The small-phone sizes and top edges in the source match the table on `Rules`, and the sea rises by 34 of the picture's points there.
- **The 8 points on `Rules` are ink to ink.** Text box to text box the gap is 3 to 6 points. Recommended: one sentence on `Rules` that says so, because a builder measures boxes.
- **Labels:** no board still says "the quiz you just finished", and no spoken label holds a soft hyphen.

| # | Where | What fails | Recommended fix |
|---|---|---|---|
| D5 | `Rules`, "When the day already counts"; `Kinds` | The table has no row for an Occasional player. Their line, "Starts with Science, one of your topics", does not mention the streak, so the ruling can be read both ways | The same as a Regular player: "Eight for Tuesday. Today's eight is next, if you want it". The count of days played goes up by one: "3 of last 7 days" |

## F. The designer's check of the corrections, version `1798040445-35bd`

**The owner's two answers.** The PM asked on 2026-12-23: "Should I go ahead with both wording recommendations: new players keep "Same for everyone, under 3 minutes", and a late challenge result shows once when it syncs?" The owner answered: "go ahead". That decides N1 and N2.

**What changed.** The files of the two versions were compared. `Rules`, `Reading`, `Streaks`, `After`, `LargeText`, `German`, `SmallPhones`, `AndroidText` and `Words` differ; the other 33 boards are the same files. On `SmallPhones` and `AndroidText` only the note is new, so no phone frame changed there.

| # | What the canvas says now |
|---|---|
| N1 | `Rules`, First day on a day that counts: "Meet today's eight. Same for everyone, under 3 minutes". The `Streaks` frame is gone, light and dark |
| N2 | `Rules`: "When it syncs, the challenge headline shows: at once if Today is open, otherwise on the next visit." It shows once. `Reading` has the row "Waiting challenge result syncs": focus stays, and "Maya won. 640 points to 590." is said |
| N3 | `Rules`: headlines have no soft hyphens at other sizes; tab labels and one Play label have them at every size, and they show only when the word doesn't fit |
| N4 | `Words`: "A score is always digits: "7 of 8"." |
| N5 | A finished Daily 5 gives 30 XP on `Streaks`, `German`, `LargeText` and `Reading`. "Maya won, Daily 5 already done" has 74 |
| N7 | "Octo smiles, holding today's eight questions: …" on `After`, light and dark, and a row on `Reading` |
| D5 | `Rules`, Occasional on a day that counts: "Eight for Tuesday. Today's eight is next, if you want it" |
| 10 | `SmallPhones`, `AndroidText` and `LargeText` say that the German frames test length only |
| Ink or boxes | `Rules` says the 8 points are measured between the letters, not between the text boxes |

**A rule the owner has not seen.** `Rules` also says: "On the way back from a challenge this headline can't meet loading, empty, error or slow. After a sync it waits until Today has loaded." The canvas session wrote it and the PM accepted it.

**The frames where the sea rose, from 10 to 30 XP.** Measured on pictures from headless Chrome, in points:

| Frame | Words to the goal number | Words to Octo | Goal's second line to the wave |
|---|---|---|---|
| `Streaks`, Building and Regular, light | 56 | 43 | 5.0 |
| `Streaks`, Building and Regular, dark | 56 | 43 | 4.5 |
| `German`, "Daily 5 done first" | 42 | 36 | 8.5 |

The first two are measured from the bottom of the text box, so the letters are further apart still. The goal's label is at least 18 to the right of Octo. On `LargeText` the goal is below the first screen, so nothing visible moved.

**Found in this check.** It is a gap in the rules, not an error on a board.

| # | Where | What is missing | Recommended |
|---|---|---|---|
| D6 | `Rules` | One sync can bring a challenge result and correct the streak. Both want the line under the headline, and nothing says which comes first | The challenge headline and its points show first. The corrected streak's line shows when the headline goes back to the day's own |
