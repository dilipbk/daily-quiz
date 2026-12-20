# DS-13 critique, round 2: custom header and tab bar

## 1. Brief

**Ticket DS-13, issue #213: Custom header and tab bar.** The owner looked at the app on Android and found the native header (white bar with a drop shadow) and the native tab bar look off. Their direction of 2026-12-20: a complete redesign, the app's own header and tab bar, on both iPhone and Android, designed first on the design canvas, critiqued, approved by them, then built in a later ticket. This direction departs from spec D9 and §12.1 and from design-standards rule 1.10 for the header and the tab bar only; ADR 0133 (`docs/adr/0133-the-app-draws-its-own-header-and-tab-bar.md`) records the departure. Judge 1.10 for every other part of the chrome as written. Scope, one artboard per screen and state:
- Header: Today with the date and streak badge; a pushed screen with back; a screen with actions; scrolled and at rest; whether a large title stays; the safe area and status bar.
- Tab bar: Today, Compete, Profile; selected, pressed, keyboard focus; with a badge (e.g. "Your turn"); hidden or kept with the keyboard and in the play screen; the home indicator and Android gesture bar.
- Each in light, dark and high contrast; at the default and the largest text size; screen-reader order, roles and labels; thumb reach and 44 pt / 48 dp targets; Reduce Motion for any motion; iPhone and Android.

**Spec sections:** `docs/spec.md` D9, §4 (personas), §5 (principles), §8.1, §8.2, §8.3, §9.1, §9.2, §9.5, §9.6, §12.1, §12.4, §12.5, §12.6, and the A11Y rows (A11Y-01 to A11Y-14). CHL-03 and EXP-01/EXP-02.
**Standards:** `docs/design-standards.md` (all of it).
**Experience map:** `docs/design/ds-02-experience-map.md`.
**Screen index:** none yet (DS-09).
**Tokens:** `docs/design/tokens.json`; the bars' contrast pairs in `docs/design/checks/ds-13/contrast.txt`.
**Artboards:** the design canvas https://claude.ai/artifact/SEaVL7SF6RDY9AsFAEK8F6 (version 1797757774-143e), page "Header and tab bar (DS-13)", six files:
1. `ds13-01-header-tab-roots.dc.html` (4906 × 7119)
2. `ds13-02-header-pushed-1.dc.html` (4906 × 5133) and `ds13-02-header-pushed-2.dc.html` (4012 × 4571)
3. `ds13-03-tab-bar-1.dc.html` (4906 × 4592) and `ds13-03-tab-bar-2.dc.html` (4012 × 4516)
4. `ds13-04-tab-bar-hidden.dc.html` (3118 × 3726)
The same files are on disk in `docs/design/checks/ds-13/out/`. Each board's notes column, intro and "States not drawn" line are part of the artboard. To look at them: `OUT=$PWD/docs/design/checks/ds-13/out sh docs/design/checks/ds-04/shot.sh <board-file> <W> <H> <x> <y> <w> <h> [scale]` writes `out/full-<board>.png` (the whole board; crop it with Python PIL) and `out/shot-<board>-<y>.png`. Look at the frames, not only the HTML.

## 2. Critic

- **Model:** Claude Fable 5.2 (`claude-fable-5-2`), in a fresh context.
- **Run as:** a subagent of the DS-13 session, on 2026-12-20. Skills loaded: `design:design-critique`, `design:accessibility-review`.
- **Read:** the brief; round 1's Brief and findings table only; `docs/design-standards.md`; `contrast.txt`; `tokens.json` (lookups); ADR 0133 (the lines on search, to check F3); DS-04's board 3 generator (one grep, to check F8). **Not read:** `docs/design/ds-13-header-and-tab-bar.md` or any other designer write-up; round 1's verdicts and checklist.
- **Method:** the six boards on disk were rendered again in headless Chrome and the frames looked at as crops. A script in the page measured all 145 frames after the fonts loaded: every control's size and position, gaps, each bar's height, borders and fills, clipped or truncated text, role words in labels, spacing off the 4-pt scale, and content controls cut by the tab bar. "Measured" below means from that script. Contrast pairs that `contrast.txt` does not list were computed from the hex values in the frames.
- **The two screens under review:** the **header** (boards 1 and 2, the headers on boards 3 and 4) and the **tab bar** (board 3 and 4, the bars on boards 1 and 2).

## 3. Verdicts

A verdict cites the finding that carries it: F for round 1 (§5), R for round 2 (§6).

### §1 Done for a screen

| Rule | Header | Tab bar |
|---|---|---|
| 1.1 States | Pass. At rest, scrolled, pushed, labelled and icon actions, pressed (2.4, 2.6), focus (2.5), the streak's four states (1.5); loading, empty, error, offline listed as unchanged with the reason. | Pass. Selected, pressed, focus, badge (1, 2, 9+), four tabs, hidden with the keyboard and the session, three-button bar; disabled listed n/a. |
| 1.2 Themes | **Fail.** 2.3e is captioned high contrast and drawn in light (R1); each header button's pressed state is drawn in one theme only (R3). | **Fail.** 3.6e is captioned high contrast and drawn in light (R1). |
| 1.3 Largest text | **Fail.** The bars still put Today's primary under the tab bar on iPhone (F1, open). | **Fail.** F1; and "Compete" breaks as "Compet / e" on 3.5d (R2). |
| 1.4 Screen reader | Pass. Order discs, roles, labels, focus moves in the notes. R7 is a minor. | Pass. "Today, tab, 1 of 3, selected"; badge read after the label. |
| 1.5 Reduce Motion | Pass. Divider fade, press, push and pop each have theirs. | Pass. Selection, press and the scroll to the top each have theirs. |
| 1.6 Touch and reach | Pass. Every header control measures at least 48 × 48; streak to avatar 8; Back to the search field 8. | Pass. Tabs 123.3 × 64 (three) and 90.5 × 64 (four) on iPhone, 8 apart in every frame. |
| 1.7 One primary action | Pass. The header holds none. | Pass. The bar holds none. |
| 1.8 Feedback | Pass. Every header button has a pressed frame and names `selection`; the pressed search fill is not named (R3). | Pass. Pressed in L, D, HC and at the largest text; `selection` on change. |
| 1.9 Flow | Answered (F8): the streak button's destination has no artboard yet; proposed ticket. | Pass. |
| 1.10 Native in the chrome | n/a for the header (ADR 0133). The keyboard, sheets, menus and the session stay native or untouched; Explore's search is covered by ADR 0133 decision 1. Pass for the rest. | n/a for the bar (ADR 0133). Pass for the rest. |
| 1.11 Tokens and components | **Fail.** Off-scale values remain (R4). | **Fail.** The badge's padding and offset (R4). |
| 1.12 Real copy | Pass. | Pass. |
| 1.13 Accessibility targets | **Fail** through A11Y-03. | **Fail** through A11Y-03. |
| 1.14 Indexed | n/a: no screen index yet (DS-09). | n/a. |

### §2 Accessibility targets

| ID | Header | Tab bar |
|---|---|---|
| A11Y-01 | Pass. No label carries a role word in 145 frames. | Pass. |
| A11Y-02 | n/a (session). | n/a. |
| A11Y-03 | **Fail** (F1). The titles themselves wrap and never clip: 2.3b and 2.3d set the German title on three lines, bar 128. | **Fail** (F1, R2). |
| A11Y-04 | Pass; no timer. | Pass. |
| A11Y-05 | Pass. Played and not played differ by a solid or an outline flame and by the label, not by colour alone. | Pass. Selection by shape and weight. |
| A11Y-06 | Pass. The 12 listed pairs pass in four themes; unlisted pairs computed: placeholder on the field 5.57 / 8.28 / 10.06 (L / D / HC light), played flame 5.01 / 8.99 / 7.23. See R6. | Pass. |
| A11Y-07 | Pass (measured). | Pass (measured). |
| A11Y-08, -09, -10 | n/a. | n/a. |
| A11Y-11 | Pass. Focus ring 2 on Settings (2.5), order in the notes. | Pass. Focus ring 2 round the whole tab (3.3), in HC too. |
| A11Y-12 | n/a (settings); the high-contrast frames are judged under 1.2. | n/a. |
| A11Y-13 | Pass: no sound. | Pass: no sound. |
| A11Y-14 | n/a in design. | n/a. |

### §3 Motion

| Rule | Header | Tab bar |
|---|---|---|
| 3.1 Four parts | Pass. Divider and press have trigger, property, token and Reduce Motion; push and pop are the native stack's own, said so. | Pass. Selection and press have all four; the scroll to the top is the platform's own animated scroll, said so (F5). |
| 3.2 Transform and opacity | Pass. | Pass (the platform's scroll aside). |
| 3.3 Reduce Motion | Pass. | Pass: fades only, at most 150 ms, a jump for the scroll. |
| 3.4 Celebrate | n/a. | n/a. |
| 3.5 No delay | Pass. | Pass: the screens swap at once. |
| 3.6 Nothing loops | Pass. | Pass. |
| 3.7 Haptics and sound | Pass. | Pass: none on a tap of the selected tab. |

### §4 Copy

| Rule | Header | Tab bar |
|---|---|---|
| 4.1 Verbs | Pass ("Enter a code", "Search quizzes and topics"; "Back" is the platform's word). | n/a: tabs are destinations. |
| 4.2 Facts | Pass ("Not played yet today."). | Pass ("2 challenges for you to play"). |
| 4.3 Errors | n/a. | n/a. |
| 4.4 Labels without roles | Pass (measured). | Pass (measured). |
| 4.5 Singular and plural | Pass: "1 day", "12 days", "0 days"; the date. | Pass: "1 challenge", "2 challenges", "9+". |
| 4.6 Longer strings | Pass: the German title fits one line at the default size (2.3a, 2.3c). | Pass: German labels hyphenate on two lines at the largest text (3.6b, 3.6d). The English one does not (R2, under 1.3). |
| 4.7 i18n keys | n/a until handoff. | n/a. |
| 4.8 Voice | Pass. | Pass. |

### §5 New tokens and components

| Rule | Header | Tab bar |
|---|---|---|
| Token 1 to 4 | n/a: no new semantic token; the frames use existing ones (`streak`, `border.strong`, `surface.sunken`, `focus.ring`). | n/a: `cutPaperS` exists. |
| Component 1 Nothing else does the job | Pass by ADR 0133. | Pass by ADR 0133. |
| Component 2 Two screens or named | Pass. | Pass. |
| Component 3 Every state × theme × text size | **Fail** (R1, R3). | **Fail** for 3.6 (R1); pressed, focus and badge now have L, D, HC and largest text. |
| Component 4 Listed under Decisions | Not checkable from the artboards; the PM checks the report. | Same. |

## 4. Checklist

| Line | Header | Tab bar |
|---|---|---|
| Within five seconds, what the screen is for and what to do next | Pass. The title, then at most two buttons. | Pass. Three labelled tabs; the selected one is unmistakable. |
| The primary action is the most prominent, nothing competes | Pass at the default size. At the largest text on iPhone the bars cover part of it (F1). | Same. |
| Matches its siblings | **Fail.** The search view's header row is 64 with Back 8 down; every other header is 56 with Back 4 down (R5). | Pass. |
| Each persona can complete the task | Pass. | Pass; R2 costs the low-vision reader a clean label, not the task. |
| Within three minutes; no added wait or tap | Pass. | Pass. |
| Not only the happy path | Pass: the bars do not change; an offline banner sits under the header. | Pass. |

## 5. Round 1 findings

14 closed, 1 still open.

| # | Status | Evidence |
|---|---|---|
| F1 | **Still open.** | The answer's figure holds for three English tabs: 62 + 82 + 74 + 34 = 252 (measured on 1.1e), and board 1's intro now states it. But the primary is still cut on every iPhone largest-text Today frame: 92 of 231 pt under the bar on 1.1e, 3.1e, 3.2d and 3.3d. On 3.6b it got worse than round 1: the bars take 62 + 111 + 100 + 34 = 307 of 874 and 147 of the button's 231 pt are cut (132 in round 1), so "down from 267" does not hold there. Rule 1.3 and A11Y-03 fail on these frames until the proposed Today pass lands; whether DS-13 may go to the owner with that ticket open is the PM's ruling. |
| F2 | Closed. | The tab list has `gap: 8`; tabs measure 8 to 131.3, 139 to 262.3, 271 to 394.3 on iPhone. On 4.1 Back ends at 52 and the field starts at 60. |
| F3 | Closed. | ADR 0133 decision 1 names Explore's header search and amends §12.1's search bar (lines 18 and 43). The field has a 1 outline of `border.strong` (#7C7B88, 4.16:1 on `bg`), 2 in high contrast (3.5c, 4.1c). |
| F4 | Closed. | 2.6a to 2.6f draw the streak, the avatar, Enter a code, Settings and the search button pressed. Their theme coverage is new finding R3. |
| F5 | Closed. | The notes give the trigger, the property, the platform's own animated scroll and the Reduce Motion jump. No token, as for push and pop; the reason is stated. |
| F6 | Closed. | 1.5a to 1.5f: 12 not played (outline flame), 13 played and 1 played (solid flame), 0; each with its label. |
| F7 | Closed. | 1.5c and 1.5e: "Streak: 1 day. Played today." |
| F8 | Closed as answered. | DS-04's board 3 does name the streak detail as the destination; no board draws it. Rule 1.9 stays unmet until the proposed ticket; the PM tracks it. |
| F9 | Closed. | "Blockierte Spielerinnen und Spieler": one line at the default size (bar 56 on 2.3a, 2.3c), three lines at the largest (bar 128 on 2.3b, 2.3d), nothing clipped. The row's high-contrast frame is R1. |
| F10 | Closed. | Streak count Inter 13/18, 600, tabular; tab padding 8 / 4 / 4, gap 4; chip gap 4; search gap 8; a tab measures 64 and a header 56 (57 with its divider line). Values the finding did not name remain off the scale: R4. |
| F11 | Closed. | 2.4d/h, 2.5d/h, 3.2d/h, 3.3d/h and 3.4d/h are largest-text frames; 3.6b and 3.6d draw four German tabs on two lines with a 9+ badge at 32. |
| F12 | Closed. | 3.6's header has the streak button and the avatar; the note says the modules stay English. |
| F13 | Closed. | The field fills the row from 60 to the 16 margin on 4.1a to 4.1f. |
| F14 | Closed. | 3.2c and 3.2g: the pressed shape has a 2 outline. The rest is answered. |
| F15 | Closed as answered. | The Thumb reach note now says Settings and the streak are reached only from the header. |

## 6. New findings

Severity as §6 defines it.

| # | Artboard | Rule or requirement | What fails | Severity | Designer's answer |
|---|---|---|---|---|---|
| R1 | 2.3e, 3.6e ("iPhone · High contrast") | 1.2, §5 component rule 3 | Both frames are drawn with the light theme's values. 2.3e: the header's divider is 1 and transparent, as on 2.3a; a high-contrast header shows a 2 line of #000000 at rest (2.1c). 3.6e: the bar is #F3F1EC with no top edge and unselected labels in #5A5866, as on 3.6a; a high-contrast bar is #FFFFFF with a 2 edge of #000000 (3.5c). So the long title and the densest bar have no high-contrast frame, and the caption says they do. | Blocker | Fixed. The row builder ignored the theme it was given; every frame now draws with its own context, so 2.3c, 3.6b and 3.6e are high contrast (2 divider, outlines, HC tokens). 2.3 and 3.6 now carry an HC frame per platform. |
| R2 | 3.5d (iPhone, largest text, four tabs) | 1.3, A11Y-03 | "Compete" breaks as "Compet" / "e", with no hyphen, and the bar grows from 74 to 100 for the one letter. The tab is 90.5 wide with 4 padding each side. The board's Largest text note says labels break "between words or at a hyphenation point, never cut". Android 3.5h (93 wide) fits it on one line. | Blocker | Fixed. Tab labels wrap only at their hyphenation points (`overflow-wrap: normal`) and the tab's side padding is 0 (8 top, 4 bottom), so “Compete” fits whole in 3.5d and the bar stays 74. |
| R3 | 2.6a to 2.6f | 1.2, §5 component rule 3 | Each header button's pressed state is drawn in one theme: the streak in light only, the avatar in dark only, Enter a code in high contrast and at the largest text only, Settings in light only, the search button in dark only. Two of them are not the stated treatment, so another theme cannot be read off the notes: the avatar "darkens to border", and the search button's fill goes to #3A3944 (`border` in dark), which no note names; its resting fill is already `surface.sunken`. In high contrast the pressed capsule (2.6c) differs from rest (1.3c) only by a #F3F1EC fill on #FFFFFF, 1.10:1. | Blocker | Fixed. One pressed treatment for every header control, named in the notes and the handoff (§3.6): a surface.sunken fill (40 disc behind an icon button or the avatar; the chip; the capsule; the search button, already surface.sunken, darkens to border), 0.94 scale, and in high contrast a 2 inner outline of text.primary. In high contrast the search button keeps its fill, since border is near black there. Board 2 now draws the streak, Enter a code and the search button pressed in light, dark, HC and AX on both platforms (2.6 to 2.8); Back (2.4) carries the disc that Settings and the avatar share. |
| R4 | 1.3, 2.6c, 2.6f, 3.4 (Enter a code); 3.1 to 3.6 (badge) | 1.11, §12.4 | Values off the scale that F10's fix did not reach. The Enter a code button has `padding: 0 2px` round its capsule (18 frames). The capsule's outline is 1.5 in light and dark; the chip's and the search field's are 1, and the Tokens note says outlines are 1, or 2 in high contrast. The badge has `padding: 0 5px` and sits at `top: -5px`. | Blocker | Fixed. The capsule has no padding round it and a 1 outline (2 in HC), like the chip and the field; the badge sits at top −4 with 0 4 padding. |
| R5 | 4.1a to 4.1f | Checklist: matches its siblings | The search view's header row measures 64 and Back sits 8 under the status bar (y 70 on iPhone). Every other header is 56 with Back 4 under it (y 66; 2.1 to 2.5). Board 2's intro says a pushed header is "the same height as a tab root's"; 4.1's notes do not give the 64. | Major | Fixed. The search view's row was content-box, so min-height 56 plus padding made 64. It is 56 now, Back 4 under the status bar, as on every pushed header. |
| R6 | 1.5b, 1.5c, 1.5e, 1.5f; board 1 Tokens note; `contrast.txt` | The accessibility-reliant persona (low vision); spec §5 principle 4 | The played flame uses `streak` (#C24700, #FF9A61, #9C3400) and the unplayed one `streak.inactive`. Neither is in the board's Tokens list, and the flame on `bg` is not among the pairs in `contrast.txt`. It computes to 5.01, 8.99 and 7.23; high contrast dark is not drawn or listed. The note "icons keep 24" does not match the frames: the flame is 18 and grows to 29, the capsule's and the field's icons are 20. | Minor | Fixed. The Tokens note names streak.lit and streak.inactive and gives the icon sizes (24 in icon buttons, 20 in the capsule and the field, the flame 18 to 29). `contrast.txt` adds both flame pairs in all four themes, HC dark included: 5.01 to 16.85, all ≥ 3. |
| R7 | 3.6a to 3.6e | The accessibility-reliant persona (screen reader) | The row is the German one, yet the tabs' labels are "Today", "Explore", "Compete", "Profile" under visible "Heute", "Entdecken", "Wettbewerb", "Profil", and the avatar's is "Profile". The streak button's label is German. A build copied from this row would read English names over German ones. | Minor | Fixed. Each tab's accessibility label is its shown label, so 3.6 reads “Wettbewerb, Tab, 3 von 4”; the avatar is “Profil”. |
| R8 | 1.1e, 1.1j, 1.3d, 1.3h | The accessibility-reliant persona (low vision); spec §5 principle 4 | At the largest text the screen's title, capped at 35, is smaller than the first section heading under it ("Your turn" is about 1.3 times its height in the frame). The page's name reads as the lesser heading. A question for the owner or the next prototype session, not a rule. | Minor | Answered, not changed. Chrome text is capped at 1.6× (DS-03 decision 7) so the bars do not eat the screen; content type is not, so at the largest size a section heading outgrows the title. Raising the cap costs Today more height (see F1). Put to the owner, and to the next prototype session, with F1. |

**Counts:** 4 blockers, 1 major, 3 minors, plus F1 still open.

**What works.** Every control in all 145 frames is at least 48 × 48 and at least 8 from its neighbour. No text in either bar is clipped or truncated, and no label carries its role. The German title and the German four-tab bar wrap as the notes say. The streak's states, the pressed states and the focus ring are now all on the boards, and the high-contrast pressed tab has its outline.


## 7. Designer's round 2 response

R1 to R7 fixed on the boards and in the handoff; R8 and F1 go to the owner with the PM. Board 2 is now three files (2.6 to 2.8 are the pressed rows); 165 frames in all, each probe 0 issues. The search button's high-contrast press (fill kept, outline only) was found while checking R3 and is in R3's answer.
