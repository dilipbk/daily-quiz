# DS-13 critique: custom header and tab bar

## 1. Brief

**Ticket DS-13, issue #213: Custom header and tab bar.** The owner looked at the app on Android and found the native header (white bar with a drop shadow) and the native tab bar look off. Their direction of 2026-12-20: a complete redesign, the app's own header and tab bar, on both iPhone and Android, designed first on the design canvas, critiqued, approved by them, then built in a later ticket. This direction departs from spec D9 and §12.1 and from design-standards rule 1.10 for the header and the tab bar only; ADR 0133 records the departure. Judge 1.10 for every other part of the chrome as written. Scope, one artboard per screen and state:
- Header: Today with the date and streak badge; a pushed screen with back; a screen with actions; scrolled and at rest; whether a large title stays; the safe area and status bar.
- Tab bar: Today, Compete, Profile; selected, pressed, keyboard focus; with a badge (e.g. "Your turn"); hidden or kept with the keyboard and in the play screen; the home indicator and Android gesture bar.
- Each in light, dark and high contrast; at the default and the largest text size; screen-reader order, roles and labels; thumb reach and 44 pt / 48 dp targets; Reduce Motion for any motion; iPhone and Android.

**Spec sections:** `docs/spec.md` D9, §4 (personas), §5 (principles), §8.1, §8.2, §8.3, §9.1, §9.2, §9.5, §9.6, §12.1, §12.4, §12.5, §12.6, and the A11Y rows (A11Y-01 to A11Y-14). CHL-03 (the "Your turn" challenges) and EXP-01/EXP-02 (Explore's search).
**Standards:** `docs/design-standards.md` (all of it).
**Experience map:** `docs/design/ds-02-experience-map.md`.
**Screen index:** `docs/design/screens.md` does not exist yet (DS-09); none.
**Tokens:** `docs/design/tokens.json`.
**Artboards:** the design canvas https://claude.ai/artifact/SEaVL7SF6RDY9AsFAEK8F6 (version 1797755660-4f5f), page "Header and tab bar (DS-13)", four boards:
1. `ds13-01-header-tab-roots.dc.html` (4906 × 5260)
2. `ds13-02-header-pushed.dc.html` (4906 × 7429)
3. `ds13-03-tab-bar.dc.html` (4906 × 7852)
4. `ds13-04-tab-bar-hidden.dc.html` (3118 × 3726)
The same files are on disk in `docs/design/checks/ds-13/out/` (open the `.dc.html` files as HTML; each board's notes column, intro and "States not drawn" line are part of the artboard). To look at them, screenshot a region: `OUT=$PWD/docs/design/checks/ds-13/out sh docs/design/checks/ds-04/shot.sh <board-file> <W> <H> <x> <y> <w> <h> [scale]` writes `out/shot-<board>-<y>.png` (it also writes `out/full-<board>.png`, the whole board, which you can crop with Python PIL). Look at the frames, not only the HTML.

## 2. Critic

- **Model:** Claude Fable 5.2 (`claude-fable-5-2`), in a fresh context.
- **Run as:** a subagent of the DS-13 session, on 2026-12-20. Skills loaded: `design:design-critique`, `design:accessibility-review`.
- **Not read:** `docs/design/ds-13-header-and-tab-bar.md` (the designer's write-up is outside the brief). ADR 0133 was read because the brief names it.
- **Method:** the four boards on disk were rendered again in headless Chrome and the frames looked at as crops (the `out/full-ds13-01…png` on disk is 5210 px tall and older than its board, so it was not used). A script in the page measured, for all 123 frames: every control's size, the gaps between controls, the bars' heights, text clipped or outside the phone, and controls cut by the tab bar. Every `aria-label` was read for role words. Pressed-state pairs were computed from `tokens.json` values. "Measured" below means from that script.
- **The two screens under review:** the **header** (boards 1 and 2, the headers on boards 3 and 4) and the **tab bar** (boards 3 and 4, the bars on boards 1 and 2).

## 3. Verdicts

F-numbers refer to the findings table in §5.

### §1 Done for a screen

| Rule | Header | Tab bar |
|---|---|---|
| 1.1 States | **Fail.** The streak button carries data and its states are not drawn (F6). | Pass. Selected, pressed, focus, badge 1 / 2 / 9+, three and four tabs, hidden with the keyboard and in the session; disabled and loading are n/a with a reason. |
| 1.2 Themes | Pass. Every state row has light, dark and high contrast; high contrast dark on 1.1 and 2.1. Row 2.3 has no dark frame, but it is a copy-length proof, not a state. | Pass. Same; row 3.6 as 2.3. |
| 1.3 Largest text | **Fail.** iPhone Today's primary is cut by the tab bar (F1); the long-title row never shows a wrap, and the densest header is not drawn (F9). | **Fail.** F1 (the bar is what cuts the primary); the densest bar is not drawn at the largest text (F11). |
| 1.4 Screen reader | Pass. Discs on the light frame of each row, with role, label and state in the notes; focus after push, pop and tab select is stated. No role word in any label (all frames read). | Pass. "Today, tab, 1 of 3, selected"; the badge read after the label; the icon hidden. |
| 1.5 Reduce Motion | Pass. Divider fade, Back's press and the push each carry a Reduce Motion line. | **Fail.** Scroll to the top has none (F5). |
| 1.6 Touch and reach | **Fail.** Buttons are 48 × 48 and 8 apart (measured), and the header holds no primary; but Back and the search field are 4 apart on 4.1 (F2). | **Fail.** Tabs are 4 apart; the team default for branded targets is 8 (F2). Each tab is 126 × 66 (three) or 94 × 66 (four). |
| 1.7 One primary action | Pass. No primary in the header; "Enter a code" is an outline capsule. | Pass. None in the bar. |
| 1.8 Feedback | **Fail.** Only Back has a pressed state (F4). Haptic named (`selection`). | Pass. Pressed drawn in three themes on both platforms; `selection` on a change of tab. See F14. |
| 1.9 Flow | **Fail.** The streak button's exit names no artboard (F8). | Pass. Every tab opens its root; re-tap is described. No tap count is written, and the bar has no primary task to count to. |
| 1.10 Native in the chrome | **Fail.** The search bar is drawn as the app's own (F3). Sheets, menus, alerts and the keyboard stay native. | Pass. The bar itself is ADR 0133's departure; nothing else in it is restyled. |
| 1.11 Tokens and components | **Fail.** The streak count's typeface and several spacings are not tokens; two stated sizes differ from the frames (F10). | **Fail.** Tab padding 8 / 2 / 6 and the stated 64 height (F10). |
| 1.12 Real copy | Pass. English and German strings are real. | Pass. |
| 1.13 Accessibility targets | **Fail.** A11Y-03 (F1), A11Y-06's proof for the search field (F3). | **Fail.** A11Y-03 (F1), A11Y-04 (F5). |
| 1.14 Indexed | n/a. `docs/design/screens.md` does not exist until DS-09. | n/a. Same. |

### §2 Accessibility targets

| ID | Header | Tab bar |
|---|---|---|
| A11Y-01 | Pass. Heading level 1; each button labelled; no disabled buttons by design. | Pass. Tab list, tab, selected, position, badge count. |
| A11Y-02 | n/a. No question. | n/a. |
| A11Y-03 | **Fail.** F1. No text in the header itself clips or truncates (measured). | **Fail.** F1. Labels wrap and hyphenate at 1.6× without clipping (3.6b, 3.6d). |
| A11Y-04 | Pass. | **Fail.** F5. |
| A11Y-05 | Pass. The streak is a flame and a figure. | Pass. Selection is a shape and a weight; the badge is a figure. |
| A11Y-06 | **Fail.** The search field's pair is missing from `contrast.txt`: `surface.sunken` on `bg`, no border, 1.25:1 in light (F3). The 12 pairs listed pass in four themes. | Pass. Listed pairs pass in four themes. |
| A11Y-07 | Pass. Smallest control 48 × 48 on both platforms (measured, all frames). | Pass. Smallest tab 94 × 66. |
| A11Y-08 | n/a. | n/a. |
| A11Y-09 | n/a. No drag. | n/a. |
| A11Y-10 | n/a. | n/a. |
| A11Y-11 | Pass. Focus ring and Tab order (2.5). | Pass. Ring on the whole tab, arrow keys, Enter or Space (3.3). |
| A11Y-12 | Pass for high contrast. The dyslexia-friendly font on the Figtree title is not shown; its setting belongs to DS-07. | Pass for high contrast. |
| A11Y-13 | Pass. No sound. | Pass. No sound. |
| A11Y-14 | n/a. Not proven in design. | n/a. |

### §3 Motion

| Rule | Header | Tab bar |
|---|---|---|
| 3.1 Four parts | Pass. Divider: scroll past 0, opacity, `fast`, unchanged. Back: press, disc and 0.94 scale, `instant` in and `fast` out, disc only. Push and pop are the native stack's. | **Fail.** F5. Selection and press have all four. |
| 3.2 Transform and opacity only | Pass. | Pass. |
| 3.3 Reduce Motion is a fade of at most 150 ms | Pass. | Pass for selection and press; F5 for the scroll. |
| 3.4 `celebrate` only on rewards | n/a. None used. | n/a. |
| 3.5 No animation delays the next tap | Pass. | Pass. Screens swap at once. |
| 3.6 Nothing loops | Pass. | Pass. |
| 3.7 Haptics and sounds | Pass. `selection`; no sound. | Pass. `selection` on a change only; no sound. |

### §4 Copy

| Rule | Header | Tab bar |
|---|---|---|
| 4.1 Verbs | Pass. "Enter a code"; icon buttons are labelled by destination ("Settings", the rule 4.4 example); "Back". | Pass. The tab names are §8.1's. |
| 4.2 Facts and the next step | Pass. "Streak: 12 days. Not played yet today." states a fact, no blame. | Pass. "2 challenges for you to play". |
| 4.3 Errors | n/a. | n/a. |
| 4.4 Label without role | Pass. | Pass. |
| 4.5 Singular and plural | **Fail.** The streak shows only "12 days" (F7). The date is `Intl`-formatted in English and German. | Pass. "1 challenge", "2 challenges", 12 drawn "9+". |
| 4.6 Longer strings | **Fail.** F9. | Pass. German at the default and the largest size (3.6). |
| 4.7 i18n keys | n/a. At handoff (DS-11). | n/a. |
| 4.8 Voice | Pass. Plain and factual. Not compared with DS-01 line by line. | Pass. Same. |

### §5 New tokens and components

| Rule | Header | Tab bar |
|---|---|---|
| Token 1 to 4 | n/a. No new token; every colour named is in `tokens.json`. | n/a. `cutPaperS` is in `tokens.json` (17 13 18 12). |
| Component 1: nothing existing does the job | Pass, on ADR 0133 only. A native component does the job; the ADR is still Proposed, so this holds if the owner accepts it. | Pass, on the same condition. |
| Component 2: two screens or named by the spec | Pass. Every screen. | Pass. Every tab root. |
| Component 3: every state × three themes × default and largest text | **Fail.** F11. | **Fail.** F11. |
| Component 4: listed under Decisions in the report | n/a. The report is outside the brief; the PM checks this. | n/a. Same. |

## 4. Checklist

| Line | Header | Tab bar |
|---|---|---|
| Within five seconds the artboard shows what the screen is for and what to do next | Pass. The title names the screen; nothing in the bar asks for attention. | Pass. Three labelled tabs, one marked. |
| The primary action is the most prominent element and nothing competes with it | Pass. The outline capsule and the icon buttons stay below the content's primary. | Pass. |
| The screen matches its siblings: the same component, the same job, size and place | **Fail.** Today's header on 3.6 has no streak or avatar (F12); the search field is the full row on 3.5 and hugs its text on 4.1 (F13). | Pass. The bar is the same on every frame that has it. |
| Each persona, the accessibility-reliant one included, can complete the task from these artboards alone | Pass. Every control is labelled and 48 × 48. The largest-text iPhone player must scroll for Today's primary (F1). | Pass. |
| The session stays within three minutes; no added wait or tap | Pass. No tap added; no header animation delays one. | Pass. |
| No state is designed only for the happy path | **Fail.** The streak button before its count is known, at 0, and after today's play is not drawn (F6). | Pass. The bar does not change with a screen's state. |

## 5. Findings

Severity as §6 defines it: a blocker fails a numbered rule or a requirement; a major fails a checklist line; a minor is opinion and cites a principle of spec §5 or a persona of spec §4.

| # | Artboard | Rule or requirement | What fails | Severity | Designer's answer |
|---|---|---|---|---|---|
| F1 | 1.1e, 3.1e, 3.6b (iPhone, largest text) | 1.3, A11Y-03, §9.1 item 2 (ADR 0115) | Today's primary is cut by the tab bar. Measured: 106 of the button's 231 pt are under the bar on 1.1e and 3.1e, 132 on 3.6b; the label reads "Play today's". Board 1's intro says the primary "keeps its place on the first screen at the largest text". The bars take 62 + 95 + 76 + 34 = 267 of 874 pt on 1.1e (header 95 with its date, tab bar 76), and 293 on 3.6b. Android 1.1j shows the button whole. | Blocker || **Answered, with a proposed ticket.** Board 1's intro no longer claims the fit; it states the measurement. The bars now take 252 pt at AX5 on iPhone, down from 267 (status bar 62, header 82, tab bar 74, home indicator 34). What runs under the bar is DS-04's daily card, laid out and measured for Android (ADR 0104), where it fits (1.1j); the native chrome takes about the same with iOS's large title. Proposed ticket: an iPhone largest-text pass of Today (DS-04/FE-26), for example pinning the daily's primary above the tab bar at accessibility sizes, as Compete does. Handoff §2 item 11. |
| F2 | 3.1 to 3.6, every frame with the bar; 4.1a to 4.1f | 1.6 (team default: branded targets at least `sm` apart) | Tabs are 4 apart (measured: 8 to 134, 138 to 264 on 3.1a); the notes say "4 between tabs". The bar is branded under ADR 0133, so the native exemption no longer covers it, and the ADR's list of amendments does not touch 1.6. On 4.1, Back and the search field are also 4 apart (`gap: 4`). | Blocker || **Fixed.** Tabs 8 apart (gap 8; 3.1 to 3.6, every frame with the bar); Back and the search field 8 apart (4.1). Notes and handoff §4 say 8. |
| F3 | 3.5a to 3.5h, 4.1a to 4.1f | 1.10, §12.1, EXP-01; A11Y-06 | The search bar is native in §12.1 and outside the header-and-tab-bar departure. It is drawn as the app's own pill, the same on both platforms. ADR 0133's decision 1 lists what stays native and leaves the search bar out without saying so. Its pair is also missing from `contrast.txt`: `surface.sunken` #E9E6DF on `bg` #FFFFFF with no border is 1.25:1 in light. | Blocker || **Fixed.** ADR 0133 decision 1 now names Explore's header search: a native text field (ADR 0110) in the app's container, because a custom header cannot hold the native header search bar; §12.1's search bar is in the amendment list. The field now has a 1 outline of `border.strong` (2 in high contrast), 4.16:1 on `bg` (pair "labelled header button outline" in `contrast.txt`, the same tokens). |
| F4 | 2.4a to 2.4f | 1.8 | Only Back's pressed state is drawn and described. The streak button, the avatar, the "Enter a code" capsule, the gear and Explore's search button have none. `contrast.txt` names a "pressed header icon", but no frame shows one other than Back. | Blocker || **Fixed.** Row 2.6 draws the streak, the avatar, Enter a code, Settings and Explore's search button pressed (2.6a–f); the notes give the fill, the scale and the Reduce Motion version. |
| F5 | 3.1 notes, "Tap the selected tab … at the root, scrolls to the top" | 3.1, 1.5, A11Y-04 | The scroll to the top is movement with no properties, no §12.5 token and no Reduce Motion version. | Blocker || **Fixed.** The tab bar notes and handoff §4 give the scroll to the top: trigger, property (the list's offset), the platform's own animated scroll (no token), and under Reduce Motion a jump with no animation. |
| F6 | 1.1a to 1.1j, board 1 "States not drawn" | 1.1 | "The header does not change" in loading, empty, error and offline, but the streak button carries data. Its label names one state ("Not played yet today."), and the other (played today) is not drawn. Nor is a streak of 0, or the button before the count is known (first launch, offline). If played and not played look the same, the screen reader is told something a sighted player is not. | Blocker || **Fixed.** Row 1.5 draws the streak button at 12 not played, 13 played, 1 played and 0, with each label; offline shows the last count known on the phone (DS-04 board 5) and a first launch shows 0. Played and not played differ by the solid or outline flame, as the label says. |
| F7 | 1.1a to 1.1j | 4.5 (L10N-09) | The streak count appears only as "12 days". "1 day" is not shown. | Blocker || **Fixed.** 1.5c and 1.5e show "1 day" (label "Streak: 1 day. Played today."); the notes give both forms. |
| F8 | 1.1a, disc 3 note: "opens the streak, STK-01" | 1.9 | STK-01 is the increment rule, not a screen, and §8.3's `streak.tsx` is V1. The note names no artboard for where this button leads at MVP. | Blocker || **Answered.** DS-04 board 3 sends the streak button to the streak detail, which no board draws yet; 1.5's note says so, and the report proposes it as a ticket. The header only places the button. |
| F9 | 2.3a to 2.3e | 1.3, 4.6 | The row is "A long title" and its note says "the title wraps to a second line and the bar grows". No frame shows it: the header measures 57 on 2.3a, 2.3c and 2.3e and 61 on 2.3b and 2.3d, the one-line heights of 2.1a and 2.1e. The German title fits one line at 20 px; the largest-text frames carry the short English one. The densest header (Back, the German title at 1.6×, with or without a button at the end) is not drawn. | Blocker || **Fixed.** 2.3 now carries the German title in every frame: one line at the default size (rule 4.6 passes), three lines at the largest text (2.3b, 2.3d), the bar growing. The densest header with a button is 1.3d/1.3h and 2.6f. |
| F10 | 1.1, 3.1 to 3.4, 4.3 (streak button); 3.x (tabs); 3.5, 4.1 (search) | 1.11, §12.4 | The streak count is set in the system stack (`'Roboto', system-ui`) on iPhone and Android frames; the token families are Figtree (numbers) and Inter, and the header is meant to be the same on both platforms. Spacing off the 4-pt scale: tab padding 8 / 2 / 6, title block padding 6, streak chip gap 6, search field gap 10. Two stated sizes differ from the frames: a tab is "× 64" in the notes and 66 drawn; Today's header is "64" and 66 drawn (67 with its divider). | Blocker || **Fixed.** The streak count is Inter, tabular (the app's own chip, not lib's system-face one). Spacing on the 4-pt grid: tab padding 8/4/4, title block padding 0, chip gap 4, search gap 8, capsule gap 8 and padding 12/16. Sizes now match the notes: a tab is 8 + 32 + 4 + 16 + 4 = 64; every header, Today's included, is 56 at the default size. |
| F11 | 2.4, 2.5, 3.2, 3.3, 3.4 (no largest-text frame); 3.5d, 3.5h, 3.6b, 3.6d | §5 component rule 3, 1.3 | The two bars are new components, and are not drawn in every state at the largest text: pressed, focus and the badge on the selected tab have default-size frames only. The densest bar (four tabs, German labels on two lines, a "9+" badge at 32) is not drawn at the largest text; 3.5 and 3.6 carry no badge. | Blocker || **Fixed.** Pressed, focus and the badge on the selected tab have largest-text frames (2.4, 2.5, 3.2, 3.3, 3.4 now L D HC AX). 3.6 is the densest bar: four tabs, German labels on two lines and a 9+ badge, at the default size and the largest text. |
| F12 | 3.6a to 3.6e | Checklist: matches its siblings | Today's header is drawn with "Heute" and the date but no streak button and no avatar (no controls found in the header), against 1.1. The modules under it are in English. | Major || **Fixed in part.** 3.6's header is Today's, with the streak button (German label) and the avatar. The modules stay in English: they are DS-04's strings, and the row tests the bars; the note says so. |
| F13 | 4.1a to 4.1f | Checklist: matches its siblings | The note says "the field 48 tall, the whole row". The frames draw a pill that hugs "volc", about 60 wide, beside an empty row; on 3.5 the same field is the full 370. | Major || **Fixed.** The field fills the rest of the row (the annotation wrapper was the flex child); the note says "the rest of the row, 8 from Back". |
| F14 | 3.2a to 3.2f, 2.4a, 2.4b, 2.4d, 2.4e | Spec §5 principles 2 and 4; the accessibility-reliant persona | Under Reduce Motion the scale is removed, so the pressed tone is the only response to a tap, and it is 1.10:1 on the bar in light (`surface.sunken` on `surface`), 1.20:1 in dark, 1.25:1 and 1.05:1 on the header. In high contrast the pressed Back gains an outline (2.4c); the pressed tab does not (3.2c, 3.2f; 1.13:1). | Minor || **Fixed in part.** In high contrast the pressed tab now gets a 2 outline of `text.primary`, as the pressed Back does. Under Reduce Motion the fill is the response; pressed is not a state §2 or A11Y-06 asks a contrast for, and the selection that follows the lift is the ink shape (15.93:1). |
| F15 | 1.4a to 1.4h, board 1 "Thumb reach" note | The accessibility-reliant persona (motor) | The note says header buttons are "secondary routes the tab bar or the content also reaches". That holds for Profile and, on an empty Inbox, for Enter a code. It does not hold for Settings, which is where the accessibility settings are, or for the streak: each is reached only by a 48 target in the top corner. | Minor || **Answered.** The note was wrong and now says so: Settings and the streak are reached only from the header. Both platforms' one-handed modes bring the top down. Moving Settings into Profile's content is DS-07's choice; raised to the PM as a proposed ticket. |

**Counts:** 11 blockers, 2 majors, 2 minors.

**What works.** Every control in all 123 frames is at least 48 × 48, and no text in either bar clips or truncates. No label carries its role. Selection reads by shape and weight without colour. The badge is always a figure, with its singular, plural and overflow forms. The keyboard, the session and Android's three-button bar are each drawn. The 12 listed pairs pass in four themes.


## 6. Designer's round 1 response

All 15 findings are fixed or answered in the table above (UI designer, 2026-12-20). The boards were rebuilt (4 boards in 6 files, 145 frames, 0 layout issues) and the canvas republished. Rule §6: the changed screens get a new critique before the owner's review.
