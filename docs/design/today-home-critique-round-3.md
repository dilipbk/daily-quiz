# Today, second version: critique 3

This round checks the fixes made after [critique 2](today-home-critique-round-2.md), on canvas version 1797959452-4f7a. The answers describe canvas version 1797961025-04c3. [Critique 4](today-home-critique-round-4.md) checked them.

## 1. The brief (copied word for word)

**Task (no ticket yet): a new Today screen, second version, after critique 2.** The owner's request of 2026-12-22, in their words: completely rethink and redesign the home page, forgetting every old design, decision and plan except the design tokens; make it playful, vibrant and enjoyable, because the current home feels like stacked cards and dull. The owner approved the five player types of ADR 0136.

**The owner's rulings of 2026-12-22 on the first version:**
- A rule written for the old home may be broken or changed.
- Octo, the octopus, may sway, breathe and stretch. Still pictures are not needed.
- Once the Global Daily is finished, a waiting friend's challenge takes the big button, before the Daily 5.
- The two buttons under Play were rejected: all the buttons wanted attention, and the bottom was dense.
- The artwork and background may fill the page, with the buttons managed inside it. The owner approved this version for every home screen.
- The Share button in the top corner was rejected.

The request and the rulings set aside the earlier Today layout (DS-04). They do not set aside the design standards, the accessibility targets or the spec's requirements. Where an artboard conflicts with the spec or an ADR, report it as a finding and say whether the conflict follows directly from the owner's request or rulings.

**Spec sections:** `docs/spec.md` §3 (success metrics), §4 (personas), §5 (principles), §6 (core loop, streaks, XP and the goal), §8.1 to §8.3, §9.1, §9.4, §12 (all), and the requirement rows DLY-01 to DLY-07, D5-01, D5-02, STK-01 to STK-06, XP-03, CHL-03, PLAY-07, ONB-01, ONB-02, OFF-06, OFF-07 and A11Y-01 to A11Y-14.
**ADRs:** 0115, 0132, 0133, 0134, 0136. ADR 0137 (Proposed) records this screen's departures from the spec and the older ADRs.
**Standards:** `docs/design-standards.md` (all of it).
**Experience map:** `docs/design/ds-02-experience-map.md`.
**Screen index:** `docs/design/screens.md` does not exist yet (DS-09); none.
**Tokens:** `docs/design/tokens.json`. **Components:** `docs/design/ds-03-design-system.md`.
**Earlier critique:** critique 2 of the same screen, findings table only.
**Artboards:** the design canvas https://claude.ai/artifact/HLm1GcEH8tqHXmRNBwik3D (version 1797959452-4f7a), pages "Home", "Every state" and "Handoff", 37 boards. All of them were redrawn after critique 2; two are new (`AndroidText`, `Blind`).

1. Home. `Main`: live, plays; choose one of five players, then play. `FirstDay`, `Building`, `Regular`, `Occasional`, `Returning`: the five player types. `PartWay`, `DailyDone`, `AllDone`, `Loading`, `LoadError`: the rest of the day. `Week`: seven day colours, light and dark. `Night`, `Contrast`, `SmallPhone`, `LargestText`, `LargestEnd`.
2. Every state. `Kinds`, `After`, `AfterContrast`, `AfterKinds`, `Streaks`, `Slow`, `Offline`, `Seabed`, `LargeText`, `AndroidText`, `SmallPhones`, `German`, `WeekContrast`.
3. Handoff. `Reading`, `Rules`, `Colours`, `Blind`, `Words`, `Pressed`, `Focused`.


## 2. The critic

- **Model:** Claude Fable 5.2 (`claude-fable-5-2`), a subagent in a fresh context, started by the PM session on 2026-12-22. Skills loaded: `design:design-critique`, `design:accessibility-review`, `anthropic-skills:chrome-browser`.
- **Read:** `BRIEF.md`, `findings-2.md`, `recorded-departures.md`, `adr-0136.md`; all 36 board PNGs except `Main.png`, `Night.png`, `Colours.png`, `Words.png` and `AfterContrast.png` as pictures (their text and markup were read and measured instead); every board's `.html`; `Main.dc.html` (source, for its animations); `docs/design-standards.md`; spec §3 to §6, §7.1, §8.1, §8.2, §9.1, §9.4, §12, §13 and the cited rows; `docs/design/tokens.json`; the decision section of ADR 0132; grep hits only in `ds-02-experience-map.md`, `ds-03-design-system.md`, `ds-07-compete-profile-settings.md`.
- **Not read:** the canvas page "Study" (the link opened on it; I saw it only as a small unreadable thumbnail and left at once); the designer's working files; `.claude/worktrees`; `ds-04-core-loop.md`; `ds-13-header-and-tab-bar.md`; any `today-home-critique*`; ADR 0137's full text. ADR 0134 and ADR 0137 are not in `docs/adr` on `main`, so ADR 0134 was not read at all. ADR 0115 and ADR 0133 were read only through the spec and the standards.
- **Method:**
  - Every board was loaded in headless Chrome with the earlier critic's measuring script. I checked it first: it reports sizes in screen pixels, so half-size boards (`Week`, `WeekContrast`, `Blind`) came out halved, and it called text below the fold "outside the frame". My own script divides by the frame's scale, checks only the left and right edges, and checks gaps between all neighbours. 187 phone frames were measured: targets, gaps, text sizes, clipping, labels, order in the markup, and contrast pixel by pixel against a screenshot with the text removed.
  - Contrast flags were checked one by one. All real flags were text scrolled out of view, except the focus ring (finding 5).
  - The `Colours` table was recomputed from `tokens.json` for all 11 subjects and 4 themes.
  - **`Main` was played live** in Chrome, in play mode, as each of the five players: Play pressed through the whole day, a held subject tapped, Octo tapped (awake and asleep), an arm dragged, the streak, the goal, the picture, the score and each seabed object tapped. Nothing on the canvas was edited, shared or commented, and the tab was closed.

## 3. The 20 findings of critique 2

| # | Now | Evidence |
|---|---|---|
| 1 | Partly closed | `Rules` now says every board shows Android's floating bar and iPhone uses the system bar, and that Today has no header. ADR 0137 (decisions 6, 7) amends ADR 0133 and §9.1. Still missing: an iPhone frame with the system bar, and standards 1.10 and spec §12.1 in the list of rules to amend. See finding 1. |
| 2 | Closed | `Rules` "Changes to the spec": XP-03, "the goal is the sea level and its number". ADR 0137 decision 5. |
| 3 | Closed | `Rules` has the "Changes to the spec" list (§9.1 items 1, 2, 6; §9.4; ADR 0132 item 3) and draws Explore's "Continue quiz" row. The boards follow the table: I checked `Seabed`, `After`, `AfterKinds`, `Offline` and the live phone. |
| 4 | Closed | "7 of 8" and "That's today done" are buttons with a chevron, label "7 of 8. See your answers". `Rules`: opens the answers "with Play again for practice at the end". One state is unclear, see finding 3. |
| 5 | Closed | `Rules` now points Challenge at "Send a challenge, with the quiz you just finished (DS-07, board 4)", which exists in `ds-07` and is the MVP flow of CHL-01. Streak goes to Profile (current and best streak are on DS-07 board 9), the calendar is named as V1. The goal picker is "DS-04, board 6": I could not open that file, so that one exit is not verified. |
| 6 | Closed | (a) `Reading` adds a table for 13 other states. (b) At the largest text the markup order is goal, Play, seabed, as the note says (`LargestText`). (c) Focus and announcements are written for loading, 3 s, 6 s, error, offline, sync and the corrected streak. (d) "Try now" and the dimmed "Getting today's eight" have role, label and state. (e) Octo's text matches the markup. Small slips remain, see finding 9. |
| 7 | Closed | `Rules` "Motion" has 14 rows, each with trigger, what moves, token and Reduce Motion: tapping Octo, pulling an arm, eyes, the name tag, pressing anything. `motion.idle` (4 s) and `motion.stagger` (60 ms) are named as new tokens and are in ADR 0137's list. In the source only Octo loops (two CSS keyframes, both run once). |
| 8 | Closed | `Pressed` and `Focused` now have streak, picture, score, Try now, goal, Play, Find another quiz, a seabed object and a tab, each light and dark. Every row of "Where each thing goes" names `tap` or `selection`. |
| 9 | Closed | `LargeText` (iOS AX5) adds At risk, Result not sent with Try now, and the long name with "Ends in 5 hr". `AndroidText` is 360 × 640 at 200% (17 pt becomes 34, 34 becomes 68, measured). No text is clipped; Play stays on screen in all 28 frames. |
| 10 | Closed | The seabed label wraps to two lines ("Beat / QuizzyOtter482", `Seabed`), the object grows to 128 pt and still leaves 20 pt above Play. `German` fits. |
| 11 | Closed | `Words` "None, one and many" has 14 rows, with all six cases the finding named and the three ways to write 72%. |
| 12 | Closed | The name tag is drawn (`Pressed`, "Tapped: something Octo holds"), the tap is in `Rules`, `Blind` shows the three simulations and a contrast table, and the change to §12.2 is recorded. Whether that change serves players is finding 10. |
| 13 | Partly closed | ADR 0137 decision 11 and its amend list record the ten `today.*` tokens, the two motion tokens, the three components and four odd values. They are not in `tokens.json` or DS-03 yet, and more raw values are on the boards than the list names. See finding 2. |
| 14 | Partly closed | Seabed objects now carry a black circle mark (play, plus, arrow), which Octo's subjects do not. The streak and "0 XP of 50 today" are still plain text. See finding 4. |
| 15 | Closed | `Colours` now says 3.7:1 for Play against the seabed, light, Food & Cooking. I computed 3.72. |
| 16 | Partly closed | Gaps above Play are now 24 pt, and 20 pt with a second line (were 20 and 14). Below Play it is 36 pt. Still seven controls in the bottom 281 pt. See finding 7. |
| 17 | Partly closed | "Play all eight" is gone. The same challenge is still "Beat Maya", "Play Maya's challenge" and "Finish Maya's". See finding 8. |
| 18 | Closed | `LoadError`: "Today didn't load. Something went wrong on our side". Offline has its own words. |
| 19 | Closed | `Rules` "When the streak is at risk": from 6 PM, eight not played, streak of 2 or more, no freeze held. `Streaks` shows "Frozen" with "A freeze covered yesterday". |
| 20 | Open | `AfterKinds` "First day, after the eight, light" and `After` "Day finished, light" are dark blue from top to bottom. The live phone does it after 42 XP on day one. It is not in the recorded departures. See finding 6. |

**14 closed, 5 partly closed, 1 open.**

## 4. Verdicts on the standards

One screen: Today.

### §1 Done for a screen

| Rule | Verdict | Evidence |
|---|---|---|
| 1.1 States | Pass | Default (five players), part way, done, day finished, loading, slow at 3 s and 6 s, error, offline (two kinds), result waiting, result not sent, five streak states. Empty: First day has an empty seabed by rule. |
| 1.2 Themes | Pass | Every state on "Every state" is light and dark. High contrast, light and dark: `Kinds`, `AfterContrast`, `WeekContrast`, `Contrast`. |
| 1.3 Largest text | Pass | `LargeText`, `LargestText`, `LargestEnd`, `AndroidText`. Measured: no clipping, no overlap in view, Play pinned, content scrolls above it. A long name breaks inside the word (finding 12). |
| 1.4 Screen reader | Pass | `Reading`: two numbered frames and a table for the other states; the order "is the same in every state", and the markup of every frame agrees. Small slips: finding 9. |
| 1.5 Reduce Motion | Pass | `Rules` "Motion", last column filled on all 14 rows. |
| 1.6 Touch and reach | Pass | Smallest target 48 × 48 (streak, picture, goal). Seabed 132 × 89, tabs 82 × 56 (74 × 56 on the small Android), Play 56 tall. No two targets closer than 8 pt in 187 frames. Play is in the lower half. |
| 1.7 One primary | Pass | Exactly one Play in every frame (measured). |
| 1.8 Feedback | Pass | `Pressed`, light and dark, and a haptic per row in `Rules`. The press on text controls is weak (finding 4). |
| 1.9 Flow | **Fail** | "You beat Maya": the notes and the live phone disagree on where it goes (finding 3). The tap count is written: one tap. |
| 1.10 Native chrome | **Fail** | No header on iPhone, a floating bar on Android. Recorded in ADR 0137, which is Proposed, but rule 1.10 and §12.1 are not in its list, and no iPhone frame exists (finding 1). |
| 1.11 Tokens and components | **Fail** | New tokens and components are recorded but not in DS-03 or `tokens.json`; raw values remain (finding 2). |
| 1.12 Real copy | Pass | No placeholder text on any board (`Main.png` shows template text, ignored as told). |
| 1.13 Accessibility targets | Pass | See §2 below. |
| 1.14 Indexed | n/a | `docs/design/screens.md` does not exist yet (DS-09). |

### §2 Accessibility targets

| ID | Verdict | Evidence |
|---|---|---|
| A11Y-01 | Pass | Every button and tab has a name in the markup; states are in the labels ("Played today", "At risk", "Goal met", dimmed). No role words in labels. |
| A11Y-02 | n/a | A session rule. Today's own focus and announcements are in `Reading`. |
| A11Y-03 | Pass | As 1.3. |
| A11Y-04 | Pass | Reduce Motion column in `Rules`; Octo is still. No timer on Today. Not tried live with Reduce Motion on. |
| A11Y-05 | Pass | Right and wrong are a tick and an ink splash with a cross. Subjects have an icon. `Blind` attaches the three simulations. The label on a tap only is a recorded change to §12.2 (finding 10). |
| A11Y-06 | Pass | No text in view below 4.5:1 (3:1 large) in any frame, measured on pixels. Table recomputed: light Play against seabed 3.72, words on seabed 6.67, words on Play 10.0; dark and high contrast higher. Lowest listed is 3.0:1 (Play against seabed, deuteranopia, Technology): at the line, not under it. |
| A11Y-07 | Pass | As 1.6. |
| A11Y-08 | n/a | No timer. |
| A11Y-09 | n/a | Pulling an arm is play and does nothing. But see finding 11. |
| A11Y-10 | n/a | No question images. |
| A11Y-11 | n/a | Phone only. `Focused` exists; its ring crosses the text (finding 5). |
| A11Y-12 | Pass | High contrast is drawn. The font and larger answer buttons are session proofs. |
| A11Y-13 | n/a | No sound is named. |
| A11Y-14 | n/a | Not proven in design. |

### §3 Motion

| Rule | Verdict | Evidence |
|---|---|---|
| 3.1 Four parts | Pass | All 14 rows have trigger, properties, token and Reduce Motion. Two tokens are new and recorded. |
| 3.2 Transform and opacity | Pass | "Only position, size, rotation and opacity move." A pressed tab "lightens": build it as an overlay's opacity. |
| 3.3 Reduce Motion | Pass | Fades of 150 ms; Octo still. The moving Octo itself is a recorded change (§12.8, 3.3, 3.6) that the owner ruled on. |
| 3.4 Celebrate only on rewards | Pass | No `celebrate` token, no `milestone` haptic on Today. |
| 3.5 No delay | Pass | "Every button works while things move." Play's transition is `base` and `fast`. |
| 3.6 Nothing else loops | Pass | Only Octo's idle loops (source checked). |
| 3.7 Haptics and sound | Pass | Only `tap` and `selection`, one per tap. |

### §4 Copy

| Rule | Verdict | Evidence |
|---|---|---|
| 4.1 Verbs | Pass | Play, Continue, Finish, Beat, Challenge, Share, Find, Try. I read the streak, the goal and the picture as status items that open their detail, like the old header's bar items; their weak cue is finding 4. |
| 4.2 Facts, no pressure | Pass | "Play before midnight to make it 13 days" is true and shown only by the written rule. "Today's eight is next, if you want it." |
| 4.3 Errors | Pass | "Today didn't load. Something went wrong on our side" + Try again. "You're offline. Connect to get today's eight." |
| 4.4 Labels without roles | Pass | Checked by script on every label. |
| 4.5 One and many | Pass | `Words`. Two small gaps in finding 9. |
| 4.6 Longer strings | Pass | `German` (real, longer strings; Play wraps to two lines) and the long name on `Seabed`. Nothing clips. |
| 4.7 i18n keys | n/a | Handoff (DS-11). |
| 4.8 Brand voice | Pass | Plain and warm, no blame. `ds-01` has no written voice rule to test against; judged with 4.2. |

### §5 New tokens and components

| Rule | Verdict | Evidence |
|---|---|---|
| Token 1 (no existing token) | Pass | No §12.2 token means sky, sea, seabed or Play. |
| Token 2 (primitive, A11Y-06) | Pass | Every value in `Colours` is a primitive in `tokens.json`; contrast as above. |
| Token 3 (two screens or a component) | Pass | Used by the scene, Play and the seabed object. |
| Token 4 (in DS-03 with a reason) | **Fail** | Not in DS-03 or `tokens.json` yet; ADR 0137 leaves it to the build ticket (finding 2). |
| Primitive values on a screen | **Fail** | Raw radii, paddings and gaps (finding 2). |
| Component 1 (nothing existing fits) | Pass | Recorded: ADR 0137 decisions 1 to 3, and §12.9 in its list. |
| Component 2 (two screens or the spec) | Pass once §12.9 is amended | The spec will name them; today it does not. |
| Component 3 (every state, theme, text size) | Pass | Play and the seabed object are drawn default, pressed, focused, dimmed, in four themes and at the largest text. |
| Component 4 (listed under Decisions) | n/a | No ticket and no report yet. |

## 5. The checklist

| Line | Answer | Why |
|---|---|---|
| Within five seconds the board shows what the screen is for and what to do next | Pass | A headline, Octo holding the eight, and one yellow button with a verb, in every state. |
| The primary is the most prominent element and nothing competes | Pass | Play is the only filled shape with a lip; the seabed objects are small stickers with a 16 pt label. Octo is bigger but is not a control. On the day-finished state Play is only an outline, which fits. |
| The same component does the same job everywhere | **Fail** | Plain text is a button in two places (streak, goal) and not a button in others (the line under the headline). Finding 4. |
| Each persona can complete the task from these boards | Pass | One tap to play at every text size; the screen reader order is written and matches. |
| The session stays within three minutes | Pass | Nothing is added between opening the app and question 1. |
| No state is designed only for the happy path | Pass | Loading, slow, error, offline and not-sent all keep a button, and the seabed keeps working while the eight loads. |

## 6. Findings

"From the owner" says whether the finding follows directly from the owner's request or rulings of 2026-12-22.

| # | Artboard | Rule or requirement | What fails | Severity | Designer's answer |
|---|---|---|---|---|---|
| 1 | All phone frames; `Rules` ("iPhone and Android") | 1.10; spec §12.1; ADR 0133 | **Carried over** (was 1). (a) Every frame is an iPhone size (390 × 844) with Android's bar. No frame shows iPhone with the system bar, so Play's place above it, and the space at the home indicator, are not proven for iPhone. (b) The list of rules to amend names ADR 0133 and §9.1, but not standards rule 1.10 and spec §12.1, which say the same thing. (c) The notes do not say whether Android's bar floats only on Today or on every tab. **From the owner: in part** (the artwork may fill the page; nothing names the tab bar). Fix: one iPhone frame; add 1.10 and §12.1 to the list; one line on the other tabs. | Blocker | Fixed. New board `IPhone` (page "Every state"): three states, light and dark, on iPhone 17 (402 × 874), with a stand-in for the system's bar and the home indicator. Play stands 16 pt above the bar on both platforms. `Rules` and ADR 0137 now name standards 1.10 and spec §12.1. Android's bar keeps its shape and place on every tab; away from Today it is solid. |
| 2 | `Colours`; all phone frames | 1.11; §5 token rule 4 and "primitive values" | **Carried over** (was 13). The `today.*` tokens, `motion.idle` and `motion.stagger` are not in `tokens.json` or DS-03; ADR 0137 leaves that to the build ticket. Raw values on the boards that the ADR's list does not name: radii 9, 18, 20, 28, 32 and Play's 28/22/30/20 (the scale is 8, 12, 16, 24, pill); paddings 5, 6, 10, 20; gaps of 20 and 36. **From the owner: in part** (new parts follow from the request; tokens were to be kept). Fix: move each value to a token or add it to the list. | Blocker | Fixed. Radii 9, 18, 20, 28 and 32 are now `pill`; paddings 5, 6, 10 and 20 are now 4, 8, 12 and 16. Play's 28/22/30/20 was already a token, `radius.cutPaper`. The ten `today` tokens, `motion.idle` and `motion.stagger` are in DS-03 §2.3 and §5, each with its reason and marked proposed. The values still off a scale are listed there too. `tokens.json` waits for the build ticket, because the app reads it. |
| 3 | `After` ("Beat Maya"), `Rules` ("Where each thing goes"), `Main` | 1.9; DLY-03 | **New.** After the challenge the headline is "You beat Maya". `Rules` says it opens "the comparison with Maya", and its spoken label is "See how you both did". The live phone says "Opens your answers". They cannot both be right. If it opens the comparison, the answers and the Practice replay (DLY-03) cannot be reached from Today in this state; if it opens the answers, the comparison cannot. No note says when the headline goes back to "7 of 8". **From the owner: no.** Fix: pick one, correct the other board, and say how long this headline stays. | Blocker | Fixed. It opens the comparison with Maya, and the live phone now says so. The headline shows once. When the player leaves Today or opens anything, it goes back to "7 of 8", which opens the answers and the Practice replay. |
| 4 | All frames; `Pressed` | Checklist line 3 | **Carried over** (was 14), now smaller. The seabed objects are fixed: the black circle marks them. The streak and "0 XP of 50 today" are still plain text with no mark, and the goal number is the only way to the goal picker. Their press is a 6% shrink of small text (57 pt wide becomes 54), hard to see under a thumb. On the live phone a tap on them shows nothing. **From the owner: in part** (two more buttons were rejected; hiding that these open something was not asked). Fix: the same small chevron the score has. | Major | Fixed. The streak and the goal have the score's chevron. On the live phone the streak, the goal and the picture each say what they open. |
| 5 | `Focused` (streak, score, goal) | Persona: accessibility-reliant user (spec §4) | **New.** The focus ring runs through the text: it cuts the "s" of "12 days", the "7" of "7 of 8" and the "o" of "of 50 today". The text is flush with the edge of its target (streak text ends at x 105.1, the target at 105.1). Fix: 4 pt of padding, or draw the ring outside. **From the owner: no.** | Minor | Fixed. 8 pt of padding on each side; no ring crosses text (`Focused`). |
| 6 | `AfterKinds` (First day, after the eight), `After` (Day finished), `Main` | Persona: accessibility-reliant user (spec §4) | **Carried over** (was 20, unchanged). When the goal is met the light theme turns dark blue from top to bottom. A new player gets it on day one after 42 XP. It is not in the recorded departures. **From the owner: no.** Fix: keep a light sky in the light theme, or record it. | Minor | Kept, and recorded in ADR 0137 decision 5 and on `Rules`. The full sea is what the player gets for meeting the goal, and it passes contrast in every theme. |
| 7 | `Regular`, `Seabed`, `AllDone` | The owner's ruling on the dense bottom; persona: accessibility-reliant user (spec §4) | **Carried over** (was 16), better. The bottom 281 pt still holds seven controls in three rows; 201 pt of it is targets. Above Play there are 24 pt (20 with a second line), below it 36. **From the owner: yes.** Fix: give the 12 pt from under Play to the gap above it. | Minor | Fixed in part. Play moved down 8 pt: 32 pt above it on every frame, 16 from its lip to the tab bar. The three rows stay: the owner approved them. |
| 8 | `Rules`, `Seabed`, `FirstDay`, `AfterKinds`, `Words` | Principle 1, respect the user's time (spec §5) | **Carried over** (was 17), smaller. One challenge has three names by place: "Beat Maya", "Play Maya's challenge", "Finish Maya's". The Daily 5 is "Play Daily 5" and "Play your Daily 5". A one-day streak is "Day 1" on `FirstDay` and "1 day" on `AfterKinds` and `Words`. **From the owner: no.** | Minor | Fixed in part. A one-day streak is "1 day" everywhere, and the Daily 5 is always "Play Daily 5". The challenge keeps its forms: "Beat Maya" is short enough for the seabed, "Play Maya's challenge" says what Play does, and "Finish Maya's" shows only once it is started. |
| 9 | `Reading`, `Words`, all frames with Try now | Persona: accessibility-reliant user; scientist, accuracy (spec §4) | **New.** Small things in the notes that are not true or not complete. (a) `Reading` gives "Try now, send your result again" as the label; the boards' button has no such label. (b) The row "Streak at risk, frozen" gives only the at-risk label; the frozen one ("A freeze covered yesterday") is missing. (c) Octo's text says "eight questions" and then names seven subjects. (d) `Words` has no row for "Your streak is 11 days" with one day. **From the owner: no.** | Minor | Fixed. The button has its label; at risk and frozen have a row each; Octo's text says "Science twice"; `Words` has the one-day form. |
| 10 | `Pressed` ("Tapped: something Octo holds"), `Rules` | Persona: accessibility-reliant user (spec §4); spec §12.2 as ruled on 2026-12-11 | **New.** A subject's name shows only after a tap, for 1.6 seconds, and nothing on the screen says the subjects can be tapped. A pot for History or a planet for Science is not clear alone. The change is recorded, but it changes the owner's own ruling of 2026-12-11 ("always an icon and a label"), so it needs the owner's clear yes. **From the owner: no.** Fix: show the names once, the first time Today opens. | Minor | Fixed. On the first day the first subject's name shows once, for 1.6 seconds, to teach that these can be tapped. All eight names at once would cover Octo. The owner confirmed the change to the ruling of 2026-12-11 on 2026-12-22: "Yes, icons only". |
| 11 | `Rules` (Motion, "Pulling an arm"), `LargeText`, `AndroidText` | Persona: accessibility-reliant user (spec §4) | **New.** At the largest text the page scrolls, and Octo sits inside the part that scrolls. Pulling an arm and scrolling are then the same finger movement. No note says which one wins. **From the owner: in part** (Octo may move; pulling was the designer's choice). Fix: no arm pulling while the page can scroll. | Minor | Fixed. Arms cannot be pulled while the page can scroll (`Rules`, Motion). |
| 12 | `LargeText`, `AndroidText` ("Long name") | Persona: accessibility-reliant user (spec §4) | **New.** At the largest text the name breaks inside the word: "QuizzyOtt / er482" on iPhone, "QuizzyOtter4 / 82" on Android. Nothing is cut, but it is hard to read. **From the owner: no.** Fix: put the icon above the label at these sizes, so the name gets the full width. | Minor | Fixed. At iOS AX5 the icon sits above the label. On both platforms a long name shrinks, to 80% at most, before it breaks. "QuizzyOtter482" is on one line on both. |

### Counts

- Earlier findings: **14 closed, 5 partly closed, 1 open.**
- This table: **3 blockers** (2 carried over, 1 new), **1 major** (carried over), **8 minors** (3 carried over, 5 new).

### What works

- One thing is first in every state. Play keeps its place, its shape and its verb through all 187 frames, and the live phone shows the same.
- The seabed objects now read as things to tap, and they do not fight Play: small, labelled, marked with the same black circle.
- The largest text is handled well on both platforms: Play stays pinned, the page scrolls, nothing is cut.
- The notes are much more complete, and almost all of them are true when measured: reading order, the contrast table, the colour-blind proofs, the motion table.
- Every departure the last critique found is now written down on `Rules` and in ADR 0137.
- Loading, error and offline keep the rest of the screen alive.

### What I did not check

- The live phone with Reduce Motion on, with a screen reader, or on a real device. The arm pull was tried, but its movement could not be seen in still screenshots.
- On the live phone the streak, the goal and the picture showed no sign of where they go; I could not tell whether that is the prototype or the design.
- The goal picker ("DS-04, board 6"), because `ds-04-core-loop.md` was not to be read.
- ADR 0134 (not on `main`) and the full text of ADR 0137. ADR 0137 is Proposed: several "closed" verdicts above depend on the owner accepting it.
- `Night`, `Colours`, `Words` and `AfterContrast` as pictures; they were measured and read as text.
- The Explore row on `Rules` is drawn once, light only. It belongs to Explore's boards and I did not judge it.
- The colour-blind simulations themselves (only that they are attached and that shapes differ).
