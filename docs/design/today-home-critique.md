# Today home critique: the new Today screen

## 1. Brief

**Task (no ticket yet): a new Today screen.** The owner's request of 2026-12-22, in their words: completely rethink and redesign the home page, forgetting every old design, decision and plan except the design tokens; make it playful, vibrant and enjoyable, because the current home feels like stacked cards and dull. A second round asked for a more detailed and polished octopus, quizzes that don't take almost the whole screen, a Play button that doesn't look dull, and a home that treats first-time, regular and occasional players differently. The owner then approved the five player types of ADR 0136.

The request sets aside the earlier Today layout (DS-04). It does not set aside the design standards, the accessibility targets or the spec's requirements. Where an artboard conflicts with the spec or an ADR, report it as a finding and say whether the conflict follows directly from the owner's request.

**Spec sections:** `docs/spec.md` §3 (success metrics), §4 (personas), §5 (principles), §6 (core loop, streaks, XP and the goal), §8.1 to §8.3, §9.1, §12 (all), and the requirement rows DLY-01 to DLY-06, D5-01, D5-02, STK-01 to STK-06, XP-03, CHL-03, PLAY-07, ONB-01, ONB-02, OFF-06, OFF-07 and A11Y-01 to A11Y-14.
**ADRs:** 0115, 0132, 0133, 0134, 0136.
**Standards:** `docs/design-standards.md` (all of it).
**Experience map:** `docs/design/ds-02-experience-map.md`.
**Screen index:** `docs/design/screens.md` does not exist yet (DS-09); none.
**Tokens:** `docs/design/tokens.json`. **Components:** `docs/design/ds-03-design-system.md`.
**Artboards:** the design canvas https://claude.ai/artifact/HLm1GcEH8tqHXmRNBwik3D (version 1797951829-4688), page "Home" only, 17 boards:

1. `Main`: live home, plays; choose one of five players, then play (800 × 844)
2. `FirstDay`, `Building`, `Regular`, `Occasional`, `Returning`: the five player types (390 × 844)
3. `PartWay`, `DailyDone`, `AllDone`, `Loading`, `LoadError`: the rest of the day (390 × 844)
4. `Week`: seven day colours, light and dark (1589 × 948)
5. `Seabed`: who turns up on the seabed (860 × 420)
6. `Night`, `NightDone`: dark theme (390 × 844)
7. `SmallPhone` (360 × 640) and `LargestText` (390 × 1590, scrolls)

## 2. Critic

- **Model:** Claude Fable 5.2 (`claude-fable-5-2`), in a fresh context.
- **Run as:** a subagent of the PM's coordinator session, on 2026-12-22. Skills loaded: `design:design-critique`, `design:accessibility-review` (and `anthropic-skills:chrome-browser` to play `Main`).
- **Not read:** the canvas page "Study"; the boards `Players`, `Checked` and `Study`; every file under the session scratchpad other than the brief, the 16 rendered boards and `Main.dc.html`; `docs/design/ds-04-core-loop.md` and `ds-13-header-and-tab-bar.md` (designers' write-ups, outside the brief). No designer's report, plan or reasoning was seen.
- **Read:** `docs/design-standards.md` in full; spec §3 to §6, §8.1, §8.2, §9.1, §12 and the requirement rows the brief lists; ADRs 0115, 0132, 0133, 0134, 0136; the experience map; `tokens.json`; `ds-13-critique.md` for the format.
- **Method:**
  - Each of the 16 PNGs was looked at whole, one at a time.
  - Each board's HTML was opened in headless Chrome with a script that read every control's size, position, label and state, and every text run's size, weight, family and colour. "Measured" below means from that script. Sizes are in the board's points (390 wide; `Week` is drawn at half size and was measured in its own 390 frame).
  - Text contrast: the text colour from the page against the colour under it, sampled from the PNG. Non-text contrast on `Week`: computed from the fills in the board's markup for all 14 phones.
  - Every colour on the boards was looked up in `tokens.json`.
  - `Main` was played in Chrome on the canvas (Regular: ready to done; Returning: ready, warm, all done; First day: ready, done, all done; one sticker tapped). Its source was read for controls, labels, transitions and its Reduce Motion branch. Its arms were not dragged, to avoid moving anything on the canvas.
- **The screen under review:** Today, one column. Each verdict names the boards it rests on.

## 3. Verdicts

F-numbers refer to the findings table in §5.

### §1 Done for a screen

| Rule | Today |
|---|---|
| 1.1 States | **Fail.** Drawn: five player types, part way, daily done, all done, loading, load error, four seabed cases. Not drawn, and no "n/a" list: offline, slow, streak at 0, frozen, at risk and on a milestone day, a challenge in progress, and more (F8). |
| 1.2 Themes | **Fail.** Dark exists for 2 of 11 states (`Night`, `NightDone`) plus `Week`'s row. No board is in high contrast (F7). Where dark is drawn it uses tonal surfaces (cobalt.950 sky, near-black sand #0B0A0E), not inverted light values. |
| 1.3 Largest text | **Fail.** `LargestText` draws the default state: nothing clips (measured), and the primary sits at 262 to 432 of the first 844. The densest state is not drawn, a line of content is dropped, and the streak count is capped (F9). |
| 1.4 Screen reader | **Fail.** No board carries an annotation layer: no numbered reading order, no group marks, no focus or announcement notes (F5). The markup does carry labels (see A11Y-01). |
| 1.5 Reduce Motion | **Fail.** No animation has a Reduce Motion version written beside it (F5). `Main`'s code has a Reduce Motion branch; it is not on any board. |
| 1.6 Touch and reach | **Fail.** The primary is 350 × 64 at 598 to 662 of 844, in the lower half and in thumb reach. The avatar and the streak button are 44 tall on the 360 × 640 Android board, tabs touch each other, and `Main`'s sticker buttons are 5 apart (F10). §9.1's layout does not stand (F2). |
| 1.7 One primary action | Pass. Every state has one filled primary or none (`AllDone`: two outline buttons; `Loading`: one disabled). Each names what happens next. Which module holds it departs from ADR 0132 (F2). |
| 1.8 Feedback | **Fail.** No pressed state is drawn and no haptic token is named on any board (F5). `Main` moves the primary 6 down and scales the seabed tiles to 0.97 on press; the streak button, the avatar, the tabs and the stickers have no pressed style. |
| 1.9 Flow | **Fail.** No tap count is written and no exit names an artboard (F5). Played in `Main`: one tap from Today to the questions, which matches the daily loop. |
| 1.10 Native in the chrome | **Fail.** The header and the tab bar are redrawn on every phone board (F1). No sheet, menu or alert appears. |
| 1.11 Tokens and components | **Fail.** Primitive colours are used straight on the screen, several sizes are off the scale, and the hero, the primary and the seabed tiles are not §12.9 components (F11). |
| 1.12 Real copy | **Fail.** No placeholder text, but "2 days this week" is not final by ADR 0136's own note, and three more strings fail §4 (F12). |
| 1.13 Accessibility targets | **Fail.** A11Y-01, 03, 04, 06, 07 and 12 below. |
| 1.14 Indexed | n/a. `docs/design/screens.md` does not exist until DS-09. |

### §2 Accessibility targets

| ID | Today |
|---|---|
| A11Y-01 | **Fail** on the proof (F5). In the markup every control has a name: "Streak: 12 days, today not played yet", "Your profile", "Share your result", the tabs with `aria-current`, the loading primary `disabled`. The seabed tiles read as their two lines. `Main` names the same streak button "Your days" and adds nine buttons the boards don't have (F13). |
| A11Y-02 | n/a. No question on Today. |
| A11Y-03 | **Fail.** F9. |
| A11Y-04 | **Fail.** The Reduce Motion notes are missing (F5), and `Main` shows motion §3 does not allow (F6). No timer on Today. |
| A11Y-05 | Pass. Right and wrong are a tick or a cross on a badge, and the image's label says "Questions 1 and 2 right, 3 wrong, 4 is next" (`PartWay`, `DailyDone`). The streak is an outline or a filled flame plus words in its label. Days played are filled and hollow dots plus a figure (`Occasional`). See F16 for the stickers. |
| A11Y-06 | **Fail.** Text passes on all seven day colours in light and dark: the lowest measured are 4.97:1 (white 20 pt bold on cobalt.600, `Loading`, `LargestText`) and 5.57:1 (neutral.700 13 pt on the sand). There is no high-contrast theme and no contrast table for the day pairs (F7), and the primary's edge is 2.0:1 on two days (F14). |
| A11Y-07 | **Fail.** F10. |
| A11Y-08 | n/a. No timer. |
| A11Y-09 | Pass, on `Main`'s source: an arm can be dragged, and a tap on the same sticker names its topic. The drag does nothing a tap cannot. No board says whether the drag ships (F5). |
| A11Y-10 | n/a for question images. The scene carries alt text that changes with the state ("Octo celebrates: seven right, question 3 missed"). |
| A11Y-11 | n/a. No tablet or web board in scope. Noted as F17. |
| A11Y-12 | **Fail.** No high-contrast board (F7). The dyslexia-friendly font is a setting of another screen. |
| A11Y-13 | n/a. No sound is named. |
| A11Y-14 | n/a. Not proven in design. |

### §3 Motion

| Rule | Today |
|---|---|
| 3.1 Four parts | **Fail.** No animation is written on any board (F5). |
| 3.2 Transform and opacity only | **Fail.** `Main` redraws each arm's path every frame (F6). |
| 3.3 Reduce Motion is a fade of at most 150 ms | **Fail.** Not written (F5). `Main`'s branch stops the sway, the squash and the blink and removes every transition, so changes jump; it is not a stated fade. |
| 3.4 `celebrate` only on rewards | n/a. No token is named. The ticks that pop in on `DailyDone` follow a finished daily, which §6 names. |
| 3.5 No animation delays the next tap | **Fail.** The only transition into the questions that exists is `Main`'s: 400 ms for the sea, then a 200 ms fade, against 300 ms (F6). Buttons stay live during the done-state animation. |
| 3.6 Nothing loops | **Fail.** While Today waits, the arms sway, the body breathes, the eyes follow the pointer and blink (F6). |
| 3.7 Haptics and sounds | **Fail.** None named (F5). |

### §4 Copy

| Rule | Today |
|---|---|
| 4.1 Verbs | **Fail.** The primaries pass ("Play today's eight", "Continue at question 4", "Try again", "Find another quiz"). Five seabed tiles are buttons with no verb (F12). |
| 4.2 Facts and the next step | **Fail.** "2 days this week" counts the last 7 days; "First freeze / Yours today" is shown before the player has played (F12). No blame anywhere: `Returning` shows "Best: 23 days", never a zero. |
| 4.3 Errors | Pass. "Today didn't load. Check your connection, then try again", with Try again (`LoadError`). |
| 4.4 Label without role | Pass. No label carries a role word (all boards read). |
| 4.5 Singular and plural | **Fail.** "1 day" appears only in `Main` (Returning, after the Daily 5). The days-played count, the countdown and "3 waiting" show one form each (F12). |
| 4.6 Longer strings | **Fail.** No board shows a longer string, and three measured strings do not fit at +40% (F15). |
| 4.7 i18n keys | n/a. At handoff (DS-11). |
| 4.8 Voice | Pass. Plain and warm. Not compared with DS-01 line by line. |

### §5 New tokens and components

| Rule | Today |
|---|---|
| Token 1: no semantic token carries the meaning | Pass. Nothing in §12.2 means "today's sky, sea and button". |
| Token 2: points at a primitive ramp and passes A11Y-06 in all three themes | **Fail.** The values are ramp primitives, but high contrast is not shown (F7) and one pair fails (F14). |
| Token 3: two screens or a component | Pass, if the hero is accepted as a component. |
| Token 4: added to DS-03's set with a reason | **Fail.** `tokens.json` has no day token; the boards use the primitives directly (F11). |
| Component 1: nothing existing does the job | **Fail.** `DailyCard`, `DailyGoalRing`, `StreakFlame`, `ChallengeCard`, `QuizCard` and `Button` do these jobs today (F11). This follows from the owner's request to set the old design aside; it needs the spec's §12.9 to say so. |
| Component 2: two screens or named by the spec | **Fail.** The hero and the seabed are on Today only and §12.9 does not name them (F11). |
| Component 3: every state × three themes × default and largest text | **Fail.** F7, F9. |
| Component 4: listed under Decisions in the report | n/a. The report is outside the brief; the PM checks this. |

**Counts:** 8 pass, 33 fail, 10 n/a, over 51 rule lines.

## 4. Checklist

| Line | Today |
|---|---|
| Within five seconds the artboard shows what the screen is for and what to do next | Pass. One title, one mascot holding eight things, one large button that says what it starts. True on all eleven state boards. |
| The primary action is the most prominent element and nothing competes with it | Pass. The primary is the only filled control, 350 × 64, with its label at 11.9:1. The octopus is larger but holds no action and its arms lead down to the button. The edge is weak on two days (F14). |
| The screen matches its siblings: the same component, the same job, size and place | **Fail.** The primary is yellow with a play disc on `Regular` and blue with no disc on `LargestText`; the streak button is "Streak: 12 days…" on the boards and "Your days" in `Main`; the stickers are buttons in `Main` and one image on the boards (F13). The bars differ from every other tab's (F1). |
| Each persona, the accessibility-reliant one included, can complete the task from these artboards alone | **Fail.** The other personas can: one tap plays. The accessibility-reliant player has no high-contrast board (F7), no largest-text board for the error state, whose instruction is in the line `LargestText` drops (F9), and 44-tall targets on Android (F10). |
| The session stays within three minutes; no added wait or tap | Pass. One tap from Today to the questions (played in `Main`). `Returning` puts five questions first by ADR 0136 and adds no tap. The 600 ms entry is F6. |
| No state is designed only for the happy path | **Fail.** `Loading` gives a disabled button and nothing else; ADR 0132's "Still loading" with Try again at 6 s is not drawn. Offline is not drawn. A quiz left open disappears when a challenge is waiting (F3, F8, F18). |

## 5. Findings

The designer's answers describe the full-page home the owner approved on 2026-12-22, which replaced the version under review. Its own critique is `today-home-critique-round-2.md`.

Severity as §6 defines it: a blocker fails a numbered rule or a requirement; a major fails a checklist line; a minor is opinion and cites a principle of spec §5 or a persona of spec §4. "From the request" says whether the conflict follows directly from the owner's request of 2026-12-22.

| # | Artboard | Rule or requirement | What fails | Severity | Designer's answer |
|---|---|---|---|---|---|
| F1 | Every phone board (`FirstDay` to `SmallPhone`, `Week`, `Main`) | 1.10; §9.1 item 1; §12.1; ADR 0133 decisions 2 and 3; ADR 0134 | Today has no header: the streak and the avatar are drawn in the content at 54 from the top, not as bar items of the native header (iPhone) or DS-13's header (Android). The tab bar is a floating capsule (inset 20, 62 tall, radius 31, shadow) with four tabs, the same on the 390 × 844 and the 360 × 640 board. ADR 0133 keeps NativeTabs on iPhone and lists "a floating tab bar on Android (a capsule over the content)" under alternatives rejected. **From the request:** not directly. The request is about the home page; the bars belong to every tab, and the owner ruled on them two days earlier. It needs the owner's ruling and an ADR before it can pass. | Blocker | **Answered.** Changed by the owner's approval of the full-page home on 2026-12-22. Android's bar floats over the scene, iPhone keeps NativeTabs, and Today has no header bar. ADR 0137 decisions 6 and 7 (proposed) record it. |
| F2 | `Regular`, `PartWay`, `DailyDone`, `AllDone`, `Seabed` | §9.1 ("ordered by urgency", items 2 to 6); ADR 0132 decision 3; ADR 0115; CHL-03 | "Your turn" is one half-width tile under the primary, after the Daily 5, not above the Global Daily. Once the daily is done the primary goes to the Daily 5 (`DailyDone`) and then to "Find another quiz" (`AllDone`) while Maya's challenge still waits; `primaryOf` gives it to the first "Your turn" card. A challenge 71 hours old looks the same as a new one. ADR 0115's one-line "Your turn" row has no place in this layout. **From the request:** yes for the layout (the owner set the old one aside; ADR 0136 says §9.1 is amended by the build ticket). The primary rule of ADR 0132 is not named by ADR 0136 except for Returning, so that part needs a ruling. | Blocker | **Fixed.** The owner ruled on 2026-12-22 that a friend's challenge takes Play after the Global Daily; the Daily 5 and Continue follow. Before it, the challenge has the right-hand place on the seabed. Under 24 hours it says "Ends in 5 hr" (`Seabed`). ADR 0137 decisions 2 and 3. |
| F3 | `Seabed` ("No challenge, but a quiz was left open"), `Regular`, `Occasional` | §9.1 item 6; §9.1 item 2 and PLAY-07 (a challenge in progress); 1.9 | The seabed has one slot beside the Daily 5, and a challenge takes it first. A player with a waiting challenge and a quiz left open has no Continue on Today, and the boards show no other way back to that quiz. A challenge the player started and left (card "in progress" with Continue) is not drawn. A Daily 5 left midway is not drawn either. **From the request:** no. The request did not ask for less to be reachable. | Blocker | **Fixed.** A challenge or a Daily 5 left midway keeps its place with its progress (`Seabed`). An unfinished quiz takes the first free place on Today, and is the first row of Explore when there is none (`Rules`, ADR 0137 decision 4). |
| F4 | `Regular`, `DailyDone`, `AllDone`, `LargestText`; none on `FirstDay`, `Returning` | XP-03 ("shown as a ring on Today"); §12.9 `DailyGoalRing` | The daily goal is the text "0 XP of 50 today" and a sea that rises (measured in `Main`: 70 pt at 50 XP, then the whole screen turns sea). There is no ring. On `FirstDay` and `Returning` the goal is not shown at all, though a first-day player can hold XP from the first quiz (`Main` shows 42 after the daily, so 18 before it). The goal cannot be opened or changed from here; no board says where it can. **From the request:** yes for the shape, if the owner accepts the sea as the ring; XP-03's wording then needs amending. Hiding it for two player types is the designer's choice, not in ADR 0136. | Blocker | **Fixed.** The sea level is the goal, with its number, for every player type. The number opens the goal picker (`Rules`). ADR 0137 decision 5 amends XP-03. |
| F5 | All 17 boards | 1.4, 1.5, 1.8, 1.9, 3.1, 3.3, 3.7; A11Y-01, A11Y-04 (their proofs) | No board has an annotation layer or notes. Missing: the numbered reading order (in the markup the octopus image comes first, before the heading), group marks for the seabed tiles, where focus goes and what is announced when the screen changes after a quiz (`Main` has one `aria-live` region, on the XP only); every animation's trigger, properties, token and Reduce Motion version; every pressed state and haptic token; the tap count; and where each exit goes (streak button, avatar, Daily 5, challenge, "3 waiting", "Challenge / Pick a friend", "First freeze", "Today's eight", Share, "Find another quiz"). | Blocker | **Fixed.** The Handoff page has `Reading` (order, labels, focus, announcement), `Rules` (exits, tap count, haptics, motion with Reduce Motion), `Pressed` and `Focused`. |
| F6 | `Main` | 3.2, 3.5, 3.6; §12.5; §12.8 ("Static images at MVP") | (a) Each of the eight arms has its path geometry recomputed every frame; §12.5 allows transform and opacity. (b) While Today waits, the arms sway, the body breathes, the pupils follow the pointer and the eyes blink; the mascot's idle is "a static image at MVP". (c) Entering the questions takes a 400 ms sea rise and a 200 ms fade; 3.5 allows 300 ms. (d) Durations and curves are not tokens: 1000 ms ease-in-out, 400 ms `cubic-bezier(0.3, 1.6, 0.5, 1)` with waits up to 1020 ms on the eight ticks, a 960 ms XP count, 90 ms on the primary. **From the request:** (b) partly ("playful, vibrant"); a moving mascot at MVP still needs §12.8 and rule 3.6 amended. (a), (c) and (d) do not. | Blocker | **Fixed, (b) answered.** (a) Arms are drawn once and then only transformed. (b) The owner ruled that Octo may move; it is still under Reduce Motion (ADR 0137 decision 8). (c) The sea covers the screen in 250 ms and the words fade in 150 ms, together. (d) Every duration is a §12.5 token except Octo's idle loop. |
| F7 | All boards | 1.2; A11Y-06; A11Y-12; §5 token rule 2 | No high-contrast board, though the default state and every state with right and wrong marks need one. Dark is drawn for the default and daily-done states only; `FirstDay`, `Building`, `Occasional`, `Returning`, `PartWay`, `AllDone`, `Loading` and `LoadError` have none. There is no contrast table for the seven day palettes; the 14 sky, sea and button sets would each need one in four themes. | Blocker | **Fixed.** Every state is drawn in dark; the default, right-and-wrong and error states also in both high-contrast themes (`Kinds`, `AfterContrast`, `WeekContrast`). `Colours` has the contrast table for all 11 subjects in four themes. |
| F8 | Whole set | 1.1; DLY-04; STK-04, STK-06; §12.9 `StreakFlame`; ADR 0132 decision 2; OFF-06 | States with no board and no "n/a" reason: offline with today's set on the phone (it should play, DLY-07) and without; slow (ADR 0132: "Loading…" at 3 s, "Still loading" with Try again at 6 s); the streak at 0 for a player who left the first quiz (ONB-01), frozen, at risk and on a milestone day; the streak corrected after sync (experience map question 14); `DailyDone` and `AllDone` with nobody waiting; a Building or Occasional player after the daily; the daily done, the Daily 5 never played, on a later visit (DLY-04's "next unlock" countdown appears only on `AllDone`, so this player never sees it). `Main`'s "Warmed up" state for Returning has no board. | Blocker | **Fixed.** `Offline`, `Slow`, `Streaks`, `After` and `AfterKinds`. "Later that day" shows the countdown to a player who never played the Daily 5. |
| F9 | `LargestText` | 1.3; A11Y-03; §12.3 ("content text is never capped") | (a) Only the default state is drawn; the densest (`DailyDone`: primary plus Share, or `PartWay`) is not, and neither is Android at 200%. (b) The line under the title ("You beat 72% of players yesterday") is gone. On `LoadError` that line is the instruction and on `AllDone` it is the countdown, so the players the rule protects would lose both. (c) The streak count goes from 17 to 27 (1.6×) while the tile titles go from 17 to 53; DS-03 12 calls the count content, uncapped. (d) The avatar's initials stay 13 and the tab labels stay 12; ADR 0133 scales Android's labels to 1.6×. Passing parts: nothing clips or overlaps (measured), the tiles stack to one column, and the primary is on the first screen. | Blocker | **Fixed** (`LargeText`): the default, after the daily, and error, with the line under the title and an uncapped streak count. Android's 200% has no board of its own; AX5 is larger. The avatar's initials stay small because the button has a spoken name. Tab labels scale to 1.6 times (ADR 0133). |
| F10 | `SmallPhone`; every phone board; `Main` | 1.6 (branded targets 8 apart); A11Y-07 | (a) On the 360 × 640 Android board the avatar is 44 × 44 and the streak button 88 × 44; Android needs 48. (b) The four tabs are 85 × 54 and touch: 24 to 109, 109 to 195, 195 to 280 (measured), gap 0, in a bar the app draws. DS-13's F2 failed the same thing at 4. (c) In `Main` the sticker buttons are 48 × 48 but Q3 and Q4, and Q5 and Q6, are 5 apart (89 to 137 and 142; 248 and 253), and "Poke Octo" ends 1 from Q8. Passing: primary 350 × 64, Share 64 × 64 and 12 from the primary, tiles 181 × 76 and 8 apart, tiles 22 below the primary. | Blocker | **Fixed.** The streak, avatar and goal are at least 48 tall, tabs are 56 tall and 8 apart, and seabed objects are 132 wide and at least 92 tall. In `Main`, the things Octo holds are play and not controls, and are hidden from screen readers. |
| F11 | All boards | 1.11; §5 ("primitive values never appear on a screen"); roadmap §7 | (a) Every colour on the boards is a primitive (sunflower.300 sky and button, cobalt.800 sea, sunflower.600 lip, neutral.950 text, and six more ramps on `Week`); none is used through a semantic token, and `tokens.json` has no day tokens. (b) Off the scale: gutters of 20 and 10 (token 16), streak gap 7, tab gap 1, title margin 2, primary 64 tall (`buttonL` 56), primary label 20 / 25 at weight 800 (`title3` is 700), tab cell 54. (c) The hero scene, the primary with its lip and disc, the seabed tile and the days-played dots are not §12.9 components or drawn states of one. On tokens: `cutPaper` on the primary, `elevation.float` on the bar and the type sizes 34 / 40, 17 / 22, 16 / 21, 13 / 18 and 12 / 16 are all tokens. | Blocker | **Answered.** (a) Ten semantic `today` tokens are proposed (`Colours`). (b) Sizes are on the scale, except the 62-point seabed art. (c) The scene, Play and the seabed object are proposed for §12.9 (ADR 0137). |
| F12 | `Occasional`, `Building`, `Regular`, `Returning`, `Seabed`, `AllDone` | 4.1, 4.2, 4.5, 1.12 | 4.1: the tiles "Daily 5 / Picked for you", "Volcanoes / 4 of 10 done", "Today's eight / Ready when you are", "3 waiting / Maya is first" and "First freeze / Yours today" are buttons with no verb. 4.2: "2 days this week" over the label "Played 2 of the last 7 days" (ADR 0136 leaves the words open); "First freeze / Yours today" before the player has played. "Maya / Beat 6 of 8" reads two ways: a score to beat, or Maya beat six people. 4.5: no singular for the days-played count or "waiting"; the countdown shows "5 h 12 min" only, with no form under an hour. | Blocker | **Fixed.** Every control has a verb. The count says "2 of last 7 days". The first freeze is promised in words, not shown as owned. `Words` has the singular and plural of every count. |
| F13 | `Main` against the static boards; `LargestText`, `Loading` against `Regular` | Checklist: matches its siblings; A11Y-01 | The same control differs between boards. The streak button is labelled "Your days" in `Main` for every player type and "Streak: 12 days, today not played yet" on the boards. `Main` has eight sticker buttons ("Question 4, Geography") and "Poke Octo"; the boards have one image. The primary at the largest text is cobalt with white text and no play disc; at the default size on the same day it is yellow with a disc. `Loading`'s disabled primary uses that same cobalt, so the largest-text primary looks like the loading one. | Major | **Fixed.** The live phone and the boards are drawn by the same code, so labels, colours and controls match. |
| F14 | `Week`, Monday and Sunday, light | A11Y-06 (3:1 for UI components) | The primary's fill against the band it sits on is 2.01:1 on Monday (cobalt.800 on #9648D6) and 2.02:1 on Sunday (#5D00B0 on #CE2D6C); against the sea above it, 3.75 and 3.73. The label is 10:1 and the lip under it 6.2:1, so the button is found, but its sides are below the line. The other twelve sets measure 3.7 to 9.0. | Blocker | **Fixed.** Play stands on the seabed in a colour that differs from it: the lowest is 3.7:1 across all subjects and themes, and 3:1 is needed (`Colours`; the first answer said 4.7:1, which was Play's lip). |
| F15 | `Regular`, `PartWay`, `Building`, `Occasional`, `DailyDone` | 4.6 | No longer-string board. Measured at +40%: the title "Make it three days" needs 409 of 350 and wraps toward the sun (not drawn); "Continue at question 4" needs 298 of about 266 inside the primary; "Play your Daily 5" needs 218 of about 190 beside Share. A tab label twice as long: "Compete" needs 104 in an 85 cell. | Blocker | **Fixed.** `German` shows five states with longer words. Headlines and Play wrap to two lines. |
| F16 | Every phone board | The accessibility-reliant persona; spec §5 principle 4 | The eight stickers show today's topics to a sighted player. On the boards the screen reader gets "one in each arm" and no topics; only `Main` names them. §12.2 also asks that a category colour come with a label; here it comes with an icon only, until tapped. | Minor | **Fixed.** Octo's picture names every subject, once (`Reading`, item 5). |
| F17 | `Main` (focus style) | The accessibility-reliant persona (keyboard); A11Y-11 | The focus ring is 3 of neutral.950. On the sea (cobalt.800) that is 1.8:1, so the ring round the primary and Share is close to invisible. | Minor | **Fixed.** The focus ring has a dark and a white line, so one always shows (`Focused`). |
| F18 | `Loading` | Checklist: no state only for the happy path; ADR 0132 decision 2 | The primary is disabled with "Getting today's eight" and no time limit is shown. ADR 0132 gives Try again at 6 s. The Daily 5 and the challenge are playable below it, which is a way forward, but nothing says so. | Major | **Fixed.** "Loading…" at 3 seconds, and "Still loading. You can wait or try again" with Try again at 6 (`Slow`). The Daily 5 and the challenge stay playable. |
| F19 | `Regular`, `Seabed` | The casual trivia fan; spec §5 principle 2 | The seabed tiles carry no sign that they can be tapped: no surface, chevron or button shape, next to a tab bar and a primary that both have one. The Daily 5 is half of the daily ritual (D5-02) and reads as a caption. | Minor | **Answered.** The tiles are now labelled objects, each with a small black circle like Play's, and still have no button shape. Whether people see that they can be tapped is a question for the prototype sessions (ADR 0137, Consequences). |

**Counts:** 14 blockers, 2 majors, 3 minors.

**What works.** One glance says what Today is for and one tap plays. The primary is in thumb reach on both phone sizes and on the first screen at the largest text. Text contrast holds on all seven day colours in light and dark. Right and wrong never rest on colour. The XP figures are right by XP-01 (24 after 7 of 8, 54 after a perfect Daily 5). The scene's alt text changes with the state and says the result. Error copy says what happened and what to do. Returning players see their best streak and never a zero.

**Not checked.** High contrast, Android at 200% and colour-blind simulations (no boards). `Main`'s drag, by choice. VoiceOver and TalkBack order on a device. The 14 `Week` phones were measured for contrast and looked at as one picture, not one by one at full size.
