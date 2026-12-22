# Today, second version: critique 2

The fixes below were checked in [critique 3](today-home-critique-round-3.md).

## 1. Brief

**Task (no ticket yet): a new Today screen, second version.** The owner's request of 2026-12-22, in their words: completely rethink and redesign the home page, forgetting every old design, decision and plan except the design tokens; make it playful, vibrant and enjoyable, because the current home feels like stacked cards and dull. The owner approved the five player types of ADR 0136.

**The owner's rulings of 2026-12-22 on the first version:**
- A rule written for the old home may be broken or changed.
- Octo, the octopus, may sway, breathe and stretch. Still pictures are not needed.
- Once the Global Daily is finished, a waiting friend's challenge takes the big button, before the Daily 5.
- The two buttons under Play were rejected: all the buttons wanted attention, and the bottom was dense.
- The artwork and background may fill the page, with the buttons managed inside it. The owner approved this version for every home screen.
- The Share button in the top corner was rejected.

The request and the rulings set aside the earlier Today layout (DS-04). They do not set aside the design standards, the accessibility targets or the spec's requirements. Where an artboard conflicts with the spec or an ADR, report it as a finding and say whether the conflict follows directly from the owner's request or rulings.

**Spec sections:** `docs/spec.md` §3 (success metrics), §4 (personas), §5 (principles), §6 (core loop, streaks, XP and the goal), §8.1 to §8.3, §9.1, §9.4, §12 (all), and the requirement rows DLY-01 to DLY-07, D5-01, D5-02, STK-01 to STK-06, XP-03, CHL-03, PLAY-07, ONB-01, ONB-02, OFF-06, OFF-07 and A11Y-01 to A11Y-14.
**ADRs:** 0115, 0132, 0133, 0134, 0136.
**Standards:** `docs/design-standards.md` (all of it).
**Experience map:** `docs/design/ds-02-experience-map.md`.
**Screen index:** `docs/design/screens.md` does not exist yet (DS-09); none.
**Tokens:** `docs/design/tokens.json`. **Components:** `docs/design/ds-03-design-system.md`.
**Artboards:** the design canvas https://claude.ai/artifact/HLm1GcEH8tqHXmRNBwik3D (version 1797957956-87c6), pages "Home", "Every state" and "Handoff", 35 boards:

1. Home. `Main`: live, plays; choose one of five players, then play. `FirstDay`, `Building`, `Regular`, `Occasional`, `Returning`: the five player types. `PartWay`, `DailyDone`, `AllDone`, `Loading`, `LoadError`: the rest of the day. `Week`: seven day colours, light and dark. `Night`, `Contrast`, `SmallPhone`, `LargestText`, `LargestEnd`.
2. Every state. `Kinds`, `After`, `AfterContrast`, `AfterKinds`, `Streaks`, `Slow`, `Offline`, `Seabed`, `LargeText`, `SmallPhones`, `German`, `WeekContrast`.
3. Handoff. `Reading`, `Rules`, `Colours`, `Words`, `Pressed`, `Focused`.

## 2. Critic

- **Model:** Claude Fable 5.2 (`claude-fable-5-2`), in a fresh context.
- **Run as:** a subagent of the coordinating session, on 2026-12-22. Skills loaded: `design:design-critique`, `design:accessibility-review`.
- **Read:** the brief; `docs/design-standards.md`; spec §3, §4, §5, §6, §7.1, §8.1, §8.2, §9.1, §9.4, §12, §13 and the rows PLAY-07, OFF-06, OFF-07; ADRs 0115, 0132, 0133, 0136 (the copy in the review folder) and 0134 (not in the checkout; read with `git show bcb32dc:docs/adr/0134-...`, which writes nothing); `docs/design/ds-02-experience-map.md`; `docs/design/tokens.json` (radius, motion, space, size and the token names); the first 60 lines of `docs/design/ds-13-critique.md` for the shape of this file; all 35 board exports.
- **Not read:** the canvas page "Study"; the designer’s working files; anything under `.claude/worktrees`; `ds-04-core-loop.md`; `ds-13-header-and-tab-bar.md`; any `today-home-critique*` file; any ADR 0137. I did not come across one of them. Two lines of `ds-03-design-system.md` came back from a search for the mascot rules; I did not read the file.
- **Method:**
  - Looked at every `.png` (single phones as one strip). `Main.png` shows unfilled template text, so `Main` was judged from `Main.dc.html`: its markup, styles and script.
  - Rendered every `.html` again in headless Chrome and measured 155 phone frames with a script: each control's size and place, gaps between controls, text that is clipped, cut by an ellipsis or outside the phone, type sizes, every `aria-label`, and the order of the controls in the markup.
  - Contrast was measured on pixels: each board was rendered a second time with its text hidden, and every text colour was compared with every second pixel behind it (2,096 text runs). The `Colours` board's values were also recomputed for all 11 subjects in the 4 themes.
  - A blur test (9 px) on eight states for the question "what is first".
  - The scripts (`measure.js`, `run.sh`, `analyse.py`) stayed with the session and are not in the repository.
- **Not done:** `Main` was not played in Chrome. See section 7.
- **Screen under review:** one screen, Today. "Measured" below means from the scripts.

## 3. Verdicts

F-numbers refer to the findings table in section 5.

### §1 Done for a screen

| Rule | Today |
|---|---|
| 1.1 States | Pass. Default (five player types), loading, slow (3 s, 6 s), error, offline (two kinds), result waiting and not sent, the four DLY-04 states, five streak states, goal 0 to met, guest. No "n/a" list is written; the goal picker and the sheets are exits, see F5. |
| 1.2 Themes | Pass. Every state has light and dark. High contrast is drawn for the five types, part way, after the eight, day finished, error and the seven day colours. Dark uses its own dark surfaces. Pressed, Focused, German and Reading are light only (F8). |
| 1.3 Largest text | **Fail.** The three states drawn at AX5 pass: sizes are true AX5 (17 pt becomes 53, 34 becomes 60), nothing clips, Play stays on screen (measured). The densest state is not drawn, and no Android 200% frame exists (F9). |
| 1.4 Screen reader | **Fail.** Only two states carry a reading order. The order at the largest text differs from the note. Changes in place have no focus or announcement note (F6). |
| 1.5 Reduce Motion | **Fail.** Eight motions have a Reduce Motion line. Octo's laugh, the press on the streak, goal and picture, and two behaviours that exist only in `Main` have none (F7). |
| 1.6 Touch and reach | Pass. Every control is at least 48 tall and 48 wide (measured, 155 frames). Smallest gap between two branded controls: 14 pt (seabed to Play, day finished). Tabs are 8 apart. Play is in the lower half. |
| 1.7 One primary action | Pass. Exactly one Play button in every frame (measured). It names what happens next. |
| 1.8 Feedback | **Fail.** Pressed is drawn for Play, a seabed object and a tab only (F8). Haptics are named for all but the profile picture. |
| 1.9 Flow | **Fail.** The tap count is written ("One tap") and is not above the map's. Four exits end on no artboard, and two name things the MVP does not have (F5). After the eight there is no way back to the results (F4). |
| 1.10 Native in the chrome | **Fail.** No native header on iPhone, and a floating tab bar on every frame, with no platform named (F1). |
| 1.11 Tokens and components | **Fail.** Ten new tokens for one screen, new components, and values that are not tokens (F13). Type sizes are all tokens (measured), except the badge's 12 / 18. |
| 1.12 Real copy | **Fail.** Copy is final and real, but "Maya" stands in for a generated username that will not fit (F10). |
| 1.13 Accessibility targets | **Fail.** A11Y-01, 03, 04 and 05 below. |
| 1.14 Indexed | n/a. `docs/design/screens.md` does not exist until DS-09. |

### §2 Accessibility targets

| ID | Today |
|---|---|
| A11Y-01 | **Fail.** Labels exist in the markup for every control, with no role word in any (measured). The annotation layer covers two states only; the disabled "Getting today's eight" and "Try now" are not annotated (F6). |
| A11Y-02 | n/a. No question on Today. The return announcement ("7 of 8. Better than 72% of players today. 24 XP today.") is written and `Main` does it. |
| A11Y-03 | **Fail** on proof. Nothing clips in the frames drawn. The densest state is missing (F9), and seabed labels are cut by an ellipsis when longer (F10). |
| A11Y-04 | **Fail.** F7. No timer on Today. |
| A11Y-05 | **Fail.** Right and wrong carry a tick or a cross, and the spoken text. The subjects in Octo's arms carry colour and an icon but no label, and no colour-blind check of the new palettes is attached (F12). |
| A11Y-06 | Pass. Lowest text contrast measured on pixels: 4.93:1 (tab label, Thursday light). Lowest computed from the `Colours` values over all 11 subjects: words on the sea 6.7:1, Play against the seabed 3.7:1 (needs 3). One figure on the board is wrong (F15). |
| A11Y-07 | Pass. Measured, see 1.6. |
| A11Y-08 | n/a. |
| A11Y-09 | n/a. `Main` lets you drag an arm; it does nothing, so no alternative is needed. It is not in the notes (F7). |
| A11Y-10 | Pass. Octo's picture has alt text in every state; decoration is hidden. |
| A11Y-11 | n/a on phones. A focus ring is drawn for five controls, light only. |
| A11Y-12 | Pass for the high-contrast theme. The font and the answer buttons belong to other screens. |
| A11Y-13 | n/a. No sound is named. |
| A11Y-14 | n/a. Not proven in design. |

### §3 Motion

| Rule | Today |
|---|---|
| 3.1 Four parts | **Fail.** "idle loop, 4 s" is not a token of §12.5, and some motions are not listed (F7). |
| 3.2 Transform and opacity | Pass. `Main` moves transforms and opacity. The XP number counting up is a change of text. |
| 3.3 Reduce Motion | Pass for the lines written. "Octo is still" matches §12.8. Under Reduce Motion Play "jumps" 6 pt with no travel: a change of place with no animation. |
| 3.4 Celebrate | Pass. Not used on Today. |
| 3.5 Never delays a tap | Pass. The note says every button works while things move; Play to the questions is `base` and `fast`. |
| 3.6 Nothing else loops | Pass. Only Octo's idle loops. `Main` has no other loop. Octo moving at MVP departs from §12.8 by the owner's ruling. |
| 3.7 Haptics and sound | Pass. `tap` and `selection` only. |

### §4 Copy

| Rule | Today |
|---|---|
| 4.1 Verbs | Pass. Play, Continue at question 4, Find another quiz, Try again, Try now, Beat Maya, Finish quiz, Challenge, Share. The streak and the goal are buttons with no verb; see F14. |
| 4.2 Facts, no blame | Pass. "Play before midnight to make it 13 days", "There you are", "Best: 23 days". See F19 for "At risk". |
| 4.3 Errors | Pass. "Today didn't load. Check your connection, then try again." See F18. |
| 4.4 Labels without roles | Pass. Measured on every label. |
| 4.5 One and many | **Fail.** `Words` covers six strings; the headline counts are missing (F11). |
| 4.6 Longer strings | **Fail.** German fits, by wrapping. Seabed labels cannot wrap (F10). |
| 4.7 i18n keys | n/a until handoff (DS-11). |
| 4.8 Voice | Pass as far as I can check: plain and warm. DS-01's direction is not in the brief. |

### §5 New tokens and components

| Rule | Today |
|---|---|
| Token 1, no token carries the meaning | Pass. |
| Token 2, primitive ramp and contrast | Pass. Each `today.*` token points at an existing ramp step, and contrast passes (measured). |
| Token 3, two screens or a component | **Fail.** Today only (F13). |
| Token 4, added to DS-03 | **Fail.** Not yet (F13). |
| Component 1, nothing existing does the job | **Fail.** `DailyCard`, `DailyGoalRing`, `StreakFlame` and `ChallengeCard` exist and are replaced, with no reason written (F13). |
| Component 2, two screens or named by the spec | **Fail.** F13. |
| Component 3, every state, theme and text size | **Fail.** F13, F8. |
| Component 4, listed under Decisions | n/a. The designer's report is not in the brief. |

## 4. The checklist

| Line | Answer |
|---|---|
| Within five seconds, what the screen is for and what to do next | Pass. Blur test: Octo first, the headline, then Play as the one bright band at the bottom, in every state tried. |
| The primary action is the most prominent, and nothing competes | Pass. Play is the only filled, full-width shape. The seabed objects are quiet. On two light days Play is weaker against the seabed (3.7:1) but still passes. |
| Matches its sibling screens; the same component does the same job | **Fail.** A white-edged sticker is decoration in Octo's arms and a button on the seabed (F14). |
| Each persona can complete the task | Pass. Play is labelled, reachable and first for a screen reader after the headline and goal. |
| Within three minutes; no added wait or tap | Pass. One tap to the first question. `Main` holds 1.1 s on "Your questions play here"; I read that as a stand-in for the quiz, not a wait. |
| Empty, error, offline and slow give a way forward | Pass. Loading and error keep the seabed objects and the tabs. Error and offline have Try again. A result not sent has Try now. |

## 5. Findings

The designer's answers describe canvas version 1797959452-4f7a.

"From the owner" says whether the finding follows directly from the owner's request or rulings of 2026-12-22.

| # | Artboard | Rule or requirement | What fails | Severity | Designer's answer |
|---|---|---|---|---|---|
| 1 | All phone frames | 1.10; spec §9.1 item 1; ADR 0133 | iPhone has no native header: the streak and the picture float on the artwork, and there is no title. Every frame draws a floating glass tab bar and names no platform. ADR 0133 keeps iPhone's bars native and rejected a floating bar on Android. **From the owner: in part.** "The artwork may fill the page, with the buttons inside it" covers the header. Nothing covers the tab bar. Fix: say per platform which bar this is, and amend ADR 0133 and §9.1. | Blocker | **Fixed.** `Rules` says which bar each platform has: Android's floats over the picture and is the one drawn, iPhone keeps the system's own. ADR 0137 decisions 6 and 7 amend ADR 0133 and §9.1. |
| 2 | All phone frames; `Rules` | XP-03 | XP-03 asks for the daily goal "as a ring on Today". The boards show a number and the sea level. No board says this departs from the spec. **From the owner: in part** (the request to rethink the home; no ruling names the ring). Fix: write it on `Rules` and amend XP-03 with §9.1. | Blocker | **Fixed.** Listed on `Rules` under "Changes to the spec". ADR 0137 decision 5 amends XP-03. |
| 3 | `Rules`, `Seabed` | Spec §9.1 items 2 and 6, §8.1; CHL-03; ADR 0132 item 3 | A quiz left open is not on Today while a challenge waits, and never after the eight until the Daily 5 is done. It moves to "the first row of Explore", which is not drawn. "Your turn" shows one challenge; the rest are a number on Compete. The Play rule adds Daily 5 and Find another quiz, which `primaryOf` does not have. No board lists these as changes to the spec. **From the owner: yes** (two places only, after the ruling on the dense bottom; the challenge before the Daily 5). Fix: one "Changes to the spec" list on `Rules`; draw Explore's row. | Blocker | **Fixed.** `Rules` has the list of changes and draws Explore's first row. ADR 0137 decisions 2 to 4 amend §9.1, §9.4 and ADR 0132. |
| 4 | `After`, `AfterKinds`, `DailyDone`, `AllDone`, `Rules` | DLY-03, DLY-04; 1.9 | After the eight, nothing on Today opens the results or Review answers. DLY-03's Practice replay starts from the end of Review answers, so it cannot be reached once the results close. Tapping Octo does nothing by the notes. **From the owner: no.** Fix: the "7 of 8" headline or Octo opens the results. | Blocker | **Fixed.** The headline after the Global Daily is a button with an arrow. It opens the answers, which end with Play again for practice (`DailyDone`, `After`, `Rules`). |
| 5 | `Rules` ("Where each thing goes") | 1.9; CHL-01; spec §8.1; STK-07 | Four exits end on no artboard: the goal picker, "Your days, on Profile", "Choose a friend, then a quiz", and Explore's first row. Two are not in the MVP: friends come in V1 and CHL-01 sends a link or code after a quiz; the streak calendar (STK-07) is V1. **From the owner: no.** Fix: point Challenge at the MVP flow, and name where the streak button goes at MVP. | Blocker | **Fixed** (`Rules`). The goal opens DS-04's picker (board 6). The streak opens Profile, and the calendar only in V1. Challenge opens DS-07's send sheet (board 4) with the quiz just finished. Explore's row is drawn. |
| 6 | `Reading`, `LargeText`, `Slow`, `Offline`, `Streaks` | 1.4; A11Y-01 | (a) Reading order is drawn for two states only. (b) At the largest text the markup reads the goal, then the seabed, then Play; the note says Play is read before the seabed. (c) No focus or announcement is written for loading to loaded, the 3 s and 6 s lines, the error, offline, or the corrected streak. (d) "Try now" and the disabled "Getting today's eight" have no role, label and state note. (e) `Reading` gives Octo's text as "Science, Tech, …"; the markup says "Science, Entertainment, Sports, …" and has no Technology. **From the owner: no.** | Blocker | **Fixed.** (a, c, d) `Reading` has a table of 13 states with focus, announcement, label and role. (b) Play is now read before the seabed at every text size. (e) The text is taken from the markup. |
| 7 | `Rules` (Motion), `Main` | 1.5; 3.1; A11Y-04 | (a) "idle loop, 4 s" is not a motion token. (b) No motion line and no Reduce Motion line for: Octo laughs when tapped; pressing the streak, the goal or the picture (`Main` scales them to 94%). (c) `Main` does three things the notes do not list: tap a subject to see its name for 1.6 s, drag an arm, and Octo's eyes follow the pointer. `Main` moves the arms by 3.5 pt, the note says up to 4. **From the owner: no.** The ruling lets Octo move; it does not drop the four parts of 3.1. | Blocker | **Fixed** (`Rules`). Every movement has its token and its Reduce Motion form, the live board's three extras included. Two new tokens are proposed: `motion.idle` and `motion.stagger`. |
| 8 | `Pressed`, `Focused` | 1.8 | Pressed is drawn for Play, a seabed object and a tab. It is missing for the streak, the goal, the picture, "Try now" and the outlined "Find another quiz". Both boards are light only. The picture's haptic is "none". **From the owner: no.** Fix: add the frames; name `selection` for the picture. | Blocker | **Fixed.** `Pressed` and `Focused` show nine controls each, in light and dark. The picture's haptic is `selection`. |
| 9 | `LargeText`, `LargestText`, `LargestEnd` | 1.3; A11Y-03 | The densest state is not drawn at the largest text: a seabed object with a second line ("Ends in 5 hr"), "Try now", the "At risk" tag, a two-line subtitle. No frame shows Android at 200% on the 360 × 640 phone. **From the owner: no.** | Blocker | **Fixed.** `LargeText` adds At risk, Try now, and a long name with a second line. `AndroidText` is new: 200% on 360 by 640, six states, light and dark. |
| 10 | `Seabed`, `German`, all frames with a seabed object | 4.6; 1.12; A11Y-03 | A seabed label is one line, 132 pt wide, cut with an ellipsis (markup). "Beat Maya" and "Challenge" at twice the length do not fit (about 160 pt). In the MVP the opponent is a generated username (ONB-07), longer than "Maya". **From the owner: no.** Fix: let the label wrap to two lines; draw one long name. | Blocker | **Fixed.** Names wrap to two lines. `Seabed`, `LargeText` and `AndroidText` show "Beat QuizzyOtter482". |
| 11 | `Words` | 4.5 | One-and-many forms are missing for the headline counts: "Five to go" (one to go), "Two right so far" (one, none), "2 of 5 done", "Best: 23 days", "Three-day streak" and "Make it three days" for 14 days and up, and how `Intl` writes "72%". **From the owner: no.** | Blocker | **Fixed.** `Words` has none, one and many for 13 strings, and how the percent is written. |
| 12 | `Kinds`, `Week`, all frames with subjects | A11Y-05; spec §12.2 | The eight subjects in Octo's arms show a category colour and an icon, with no label. §12.2 asks for both, always. `Main` shows the name on a tap, but no board draws that. The colour-blind checks A11Y-05 asks for are not attached for the 11 new palettes. **From the owner: no.** Fix: draw the name tag, list the tap in `Rules`, attach the checks. | Blocker | **Fixed, label answered.** `Blind` shows a week under three simulations, with contrast for all 11 subjects. The name tag is drawn on `Pressed` and listed on `Rules`. Eight permanent labels would bring back the density the owner rejected, so §12.2 is amended for Octo's arms (ADR 0137). Colour is still never the only signal: each subject has its own picture. |
| 13 | `Colours`, all phone frames | 1.11; §5 token rules 3 and 4, component rules 1 to 3 | Ten `today.*` tokens serve one screen and are not in DS-03. The seabed object, Play with its lip, the text buttons and the glass tab bar are new components, drawn on one screen, with no reason why `DailyCard`, `DailyGoalRing`, `StreakFlame` and `ChallengeCard` do not do the job. Values that are not tokens: the glass (white at 16% and 20%), spaces of 6, 10, 14 and 104, the 62 pt object, 4 s, 60 ms, 94%. **From the owner: in part.** The request kept the tokens and the primitives are kept; the new parts follow from "forget every old design". Fix: record them in DS-03 and an ADR. | Blocker | **Answered.** ADR 0137 records the tokens, the three components and why the old ones go: they are the cards the owner asked to leave behind. The object is now 64 points. The build ticket adds them to DS-03. |
| 14 | All frames with seabed objects; `Regular` | Checklist line 3 | The same white-edged sticker is decoration in Octo's arms and a button on the seabed. A smiling starfish with "Play Daily 5" under it reads as scenery with a caption. The streak and "0 XP of 50 today" are plain text that are buttons, with no verb. Only the verb in the label says "tap". **From the owner: in part.** The ruling rejected two more buttons; it did not ask to hide that these can be tapped. Fix: a small chip behind the label, or a play mark on the object. | Major | **Fixed.** Every object on the seabed has a small black circle with a play, plus or share mark, like Play's. What Octo holds has none. The score has an arrow. The streak and the goal stay plain: both also open from Profile and Settings. The prototype sessions test this. |
| 15 | `Colours` | Persona: accessibility-reliant user (spec §4) | "Play against the seabed, light: 6.2:1 on Food & Cooking" is not true. Play's face against that seabed is 3.7:1 (computed, and measured on `Week`); 6.2 is the lip. It still passes 3:1. A proof table has to be right. **From the owner: no.** | Minor | **Fixed.** The table now measures Play's face: 3.7:1 at the lowest. |
| 16 | `Seabed`, `AllDone`, `After` | Persona: accessibility-reliant user (spec §4); the owner's ruling on the dense bottom | The bottom 280 pt holds seven controls in three rows. A second line under a seabed object leaves 20 pt above Play, and day finished leaves 14 pt, less than the 28 to 36 pt between Play and the tabs. The seabed row reads as part of Play. A little more air above Play would separate them. **From the owner: yes**, this is their concern about density. | Minor | **Fixed.** At least 24 points above Play in every state, a second line included. |
| 17 | `Kinds`, `Rules`, `Seabed` | Principle 1, respect the user's time (spec §5) | One thing has several names: "Play today's eight" and "Play all eight"; "Beat Maya", "Play Maya's challenge" and "Finish Maya's". A player has to work out they are the same. **From the owner: no.** | Minor | **Fixed in part.** "Play all eight" is now "Play today's eight". "Beat Maya" stays on the seabed, where space is short, and "Play Maya's challenge" on Play, as the owner approved. "Finish" is the word for anything left midway. |
| 18 | `LoadError`, `Slow` | Persona: scientist / professional, accuracy (spec §4) | "Check your connection" is shown for every failure, also when the server fails or times out (ADR 0132). It can send a player to fix a connection that works. **From the owner: no.** | Minor | **Fixed.** A server failure says "Something went wrong on our side". Only the offline states speak of the connection. |
| 19 | `Streaks` (At risk) | Principle 5, motivate, don't manipulate (spec §5) | No rule says when "At risk" shows. With a freeze held, a missed day does not break the streak (STK-04), so the tag would not be true. **From the owner: no.** Fix: write the rule; never show it while a freeze is held. | Minor | **Fixed.** The rule is on `Rules` and in ADR 0137 decision 9. It never shows while a freeze is held. |
| 20 | `AfterKinds` (First day, after the eight), `After` (Day finished) | Persona: accessibility-reliant user (spec §4) | When the goal is met the light theme turns dark blue from top to bottom, the same as the dark theme. A player who chose light for their eyes gets a dark screen, on day one after 42 XP. Contrast passes. **From the owner: no.** | Minor | **Answered.** The colour belongs to the day's subject, not to the theme: on Friday the finished page is yellow. Contrast passes in every case. The filled sea is the reward for meeting the goal. |

## 6. Counts

- **Blockers: 13** (1 to 13). Three follow from the owner's rulings in full or in part and need a spec or ADR change more than a redraw: 1, 2, 3. Finding 13 is of the same kind.
- **Majors: 1** (14).
- **Minors: 6** (15 to 20).

**What works**

- One clear order in every state: Octo, the headline, Play. The blur test holds in light, dark and high contrast.
- Exactly one Play in all 155 frames, always in the same place.
- Every control is at least 48 × 48. Outside the tab bar no two are closer than 14 pt; tabs are 8 apart.
- Text contrast passes in every frame and every day colour, measured on pixels. In the frames drawn, the XP number rides above the waves and never crosses them.
- Loading, error and offline keep other things to do.
- The largest-text frames use true AX5 sizes and keep Play on screen.
- Labels are plain, and none has a role word. The return from the eight moves focus to the score and announces it once.
- Copy tells facts with no blame. A player back after a month sees their best streak, never a zero.
- The numbers are consistent: XP follows XP-01 in every state (24, 48, 54, 42 on day one).

## 7. Not checked

- `Main` was not played in Chrome. It was judged from its source. Its timing and feel were not seen.
- The canvas itself was not opened; only the exports in the review folder.
- Nothing was tried on a phone, with VoiceOver or TalkBack, or with Reduce Motion on.
- Four subjects (Technology, Math & Logic, History, Nature & Animals) are not drawn as phones. Their contrast was computed from the `Colours` values, not measured on pixels.
- Colour-blind views were not made.
- The XP number near a full goal under a two-line German headline was not drawn, so a clash there was not ruled out.
- German at the largest text; tablets; landscape; right-to-left.
- The copy against DS-01's voice, and the boards against all of DS-03 (neither is in the brief).
- The boards load Figtree and Inter from Google Fonts; measurements assume they loaded as in the exports.
