# DS-13 critique, round 3: custom header and tab bar

Round 3 covers only the frames and rows that changed after round 2 (`docs/design-standards.md` §6: "a revision that changes artboards gets a new critique of the changed screens"). Round 1 is `ds-13-critique.md`, round 2 is `ds-13-critique-round-2.md`.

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
**Artboards:** the design canvas https://claude.ai/artifact/SEaVL7SF6RDY9AsFAEK8F6 (version 1797758605-e459), page "Header and tab bar (DS-13)", seven files, 165 frames in all:
1. `ds13-01-header-tab-roots.dc.html` (4906 × 7119)
2. `ds13-02-header-pushed-1.dc.html` (4906 × 5349), `ds13-02-header-pushed-2.dc.html` (4012 × 3555) and `ds13-02-header-pushed-3.dc.html` (4012 × 5191)
3. `ds13-03-tab-bar-1.dc.html` (4906 × 4592) and `ds13-03-tab-bar-2.dc.html` (4012 × 4516)
4. `ds13-04-tab-bar-hidden.dc.html` (3118 × 3726)
The same files are on disk in `docs/design/checks/ds-13/out/`. Each board's notes column, intro and "States not drawn" line are part of the artboard. To look at them: `OUT=$PWD/docs/design/checks/ds-13/out sh docs/design/checks/ds-04/shot.sh <board-file> <W> <H> <x> <y> <w> <h> [scale]` writes `out/full-<board>.png` (the whole board; crop it with Python PIL) and `out/shot-<board>-<y>.png`. Look at the frames, not only the HTML.

**Scope of round 3:** the changed frames and rows only: 2.3, 2.4, 2.6 to 2.8, 3.5, 3.6, 4.1, board 1's Tokens note and `contrast.txt` (flame pairs), the Enter a code capsule (1.3, 3.4) and the badge (board 3) for padding and outline values. F1 is a known open item awaiting the owner.

## 2. Critic

- **Model:** Claude Fable 5.2 (`claude-fable-5-2`), in a fresh context.
- **Run as:** a subagent of the DS-13 session, on 2026-12-20. Skills loaded: `design:design-critique`, `design:accessibility-review`.
- **Read:** the brief; `docs/design-standards.md` in full; round 2's Brief and findings table (R1 to R8 with the designer's answers) only; round 1's F1 row only; `contrast.txt`; `tokens.json` (lookups); spec §5 (the eight principles, to cite them). **Not read:** `docs/design/ds-13-header-and-tab-bar.md`, ADR 0133, or any verdict, checklist or response section of rounds 1 and 2.
- **Method:** the seven boards on disk were rendered in headless Chrome at 2× and the in-scope frames looked at as crops (2.3, 2.4, 2.6 to 2.8 headers; 3.1, 3.4, 3.5, 3.6 bars; 4.1 headers). A script in the page measured all 165 frames after the fonts loaded: each bar's height, border and fill; every header and tab control's size, position, padding, border, fill, transform and shadow; the gaps between controls; clipped or truncated text; role words in labels; content buttons cut by the tab bar. "Measured" below means from that script. Contrast ratios that `contrast.txt` does not list were computed from the hex values in the frames.
- **Board sizes:** board 1 measures 4906 × 7479 on disk, not the brief's 7119; the frame count (165) matches.

## 3. Round 2 findings

| # | State | Evidence |
|---|---|---|
| R1 | **Closed.** | 2.3b (iPhone) and 2.3e (Android) are captioned "High contrast light" and measure as high contrast: title and arrow #000000, a 2 divider of #000000 at rest, header 120 and 82 tall. 3.6b and 3.6e: bar #FFFFFF with a 2 top edge of #000000, unselected labels #3A3944, the chip and avatar with 2 outlines of #000000. |
| R2 | **Closed.** | 3.5d: "Compete" is one line (83.5 wide in a 90.5 tab, 26 tall at 19 px), the bar is 74, the tab's padding is 8 0 4. 3.5h the same in a 93 tab. See S4 for what the fix removed. |
| R3 | **Still open in part.** | Closed for the three controls now drawn: the streak chip (2.6), Enter a code (2.7) and the search button (2.8) are each pressed in light, dark, high contrast and at the largest text on both platforms, with the treatment board 2's note states (surface.sunken fill, 0.94 scale, a 2 inner outline in high contrast; the search button #D9D6CF in light and #3A3944 in dark, both `border`). Back (2.4) carries the 40 disc. Open: the avatar's pressed state is drawn on no frame, and the two boards' notes describe it differently (S1). The dark frames this fix added show a second problem (S2). |
| R4 | **Closed.** | Capsule at rest (1.3a to 1.3h, 3.4a to 3.4h) and pressed (2.7): the button's padding is 0; the outline is 1 in light, dark and at the largest text and 2 in high contrast; inner padding 4 16 4 12. Badge (3.1, 3.4, 3.6): `top: -4px`, `padding: 0 4px`, 20 tall and at least 20 wide, 32 at the largest text. The badge's `left: 38px` is a position derived from the 56 shape (56 − 18), not a spacing, so it is not held against 1.11. |
| R5 | **Closed.** | 4.1a to 4.1f: the header row is 56 (`border-box`), Back at y 66 on iPhone and y 28 on Android, 4 under the status bar, as on 2.1 to 2.5. The whole header is 119 and 81 (120 and 82 in high contrast), equal to a pushed header's. |
| R6 | **Closed.** | Board 1's Tokens note names `streak.lit` and `streak.inactive` (both are in `tokens.json`) and its Largest text note gives the icon sizes: 24 in icon buttons, 20 in the capsule and the field, the flame 18 to 29. Measured: 24, 20, and 18 growing to 29 (1.5f, 2.6d). `contrast.txt` lists both flame pairs in light, dark, high contrast light and high contrast dark: 5.01, 6.95; 8.99, 7.88; 7.23, 11.36; 13.86, 16.85. All ≥ 3 and they match the frames' values (1.5a to 1.5f, 1.1c, 1.1d). |
| R7 | **Closed.** | 3.6a to 3.6f: the tabs' accessibility labels are "Heute", "Entdecken", "Wettbewerb", "Profil"; the avatar's is "Profil"; the streak's is "Serie: 12 Tage. Heute noch nicht gespielt." The row's intro gives "Wettbewerb, Tab, 3 von 4". The German phrase read for the "9+" badge is not written on the row; the English form is in board 3's notes, and the string is the copy spec's at handoff (4.7). |
| R8 | **Still open, with the owner.** | Answered, not changed, and outside this round's frames. 2.6d shows it again (title 35, "Your turn" under it larger). It goes to the owner with F1. |
| F1 | **Still open, awaiting the owner.** Not re-litigated. | Measured this round, for the record: 92 of the primary's 231 pt are under the bar on 1.1e, 3.1e, 3.2d, 3.3d and on the new 2.6d (bars 62 + 83 + 74 + 34); 147 on 3.6c (62 + 112 + 100 + 34), the frame round 2 called 3.6b. Android 1.1j and 3.6f show the button whole. Owner, 2026-12-20: fixed in Today's own layout by FE-28 (#217). |

## 4. Verdicts

Only the rules the changed frames touch are judged here. Every other rule of §1 to §5 keeps its round 2 verdict; this file does not restate them. "Header" means 2.3, 2.4, 2.6 to 2.8, 4.1 and the capsule on 1.3 and 3.4; "tab bar" means 3.5, 3.6 and the badge.

| Rule | Header | Tab bar | Note |
|---|---|---|---|
| 1.2 Themes | Pass | Pass | 2.3 and 3.6 have a high-contrast frame per platform (R1). 2.4 and 2.6 to 2.8 are each in light, dark and high contrast. |
| 1.3 Largest text | Pass on the changed rows | Pass on 3.5 and 3.6 | No text in either bar is clipped or truncated in any of the 165 frames (measured). "Compete" is whole (R2). F1 is separate and still open. |
| 1.4 Screen reader | Pass | Pass | Labels carry no role word (measured, all frames). German labels on 3.6 (R7). The new rows 2.6 to 2.8, and 2.4 and 3.6, carry no numbered discs, though board 2's intro says each row's light frame does; their order is the one numbered on 1.1a, 1.3a, 3.5a and 2.1a, and a press changes none of it. On 2.3a and 4.1a disc 1 is cut by the phone's edge. Neither is held as a finding. |
| 1.5 Reduce Motion | **Fail** (S2) | n/a this round | The pressed state's Reduce Motion version is written ("the fill only, no scale"), but in dark the fill alone cannot be seen. |
| 1.6 Touch and reach | Pass | Pass | Every header and tab control in all 165 frames is at least 48 × 48 and at least 8 from its neighbour (measured; the 0.94 scale shrinks the drawing, not the target). |
| 1.8 Feedback | **Fail** (S1, S2) | n/a this round | The avatar has no drawn pressed state; the dark pressed fill is 1.05:1 on the bar. |
| 1.11 Tokens and components | Pass | Pass | R4's values are on the scale. The pressed search button uses `border` as a fill (S3, minor). |
| 1.12, 4.1 Copy | Pass | Pass | "Enter a code", "Search quizzes and topics", "Back": each names its action. |
| 1.13, A11Y-03 | Pass on the changed rows | Pass | As 1.3. |
| A11Y-05 | Pass | Pass | The streak's state is in its label and its flame's shape (outline or filled), not colour alone. |
| A11Y-06 | Pass | Pass | Every listed pair passes. The pressed search button's pairs are not in the table; they compute to a pass for text (S3). |
| A11Y-07 | Pass | Pass | As 1.6. |
| 4.4 Labels without roles | Pass | Pass | Measured. |
| 4.6 Longer strings | Pass | Pass | 2.3 wraps the German title to three lines at the largest text; 3.6 breaks "Entde-cken" and "Wettbe-werb" at their hyphenation points and the bar grows to 100. See S4 for a label with no hyphenation point. |
| §5 component rule 3 | **Fail** (S1) | n/a this round | A header control (the avatar) is not drawn in its pressed state. |
| Checklist: matches its siblings | **Fail** (S1) | Pass | 4.1's header now matches a pushed header (R5). Boards 1 and 2 give the avatar two different pressed treatments. |

## 5. New findings

Severity as §6 defines it. Numbers continue as S.

| # | Artboard | Rule or requirement | What fails | Severity | Designer's answer |
|---|---|---|---|---|---|
| S1 | 2.6a to 2.6h; board 1 and board 2 notes, "Pressed" | 1.8, §5 component rule 3; checklist: matches its siblings | The avatar's pressed state is drawn on no frame of the 165 (round 2 had it on one). Board 2's note says the avatar takes "the 40 disc" of surface.sunken drawn on Back; board 1's note still says "the avatar's disc darkens to border", names 2.6 as showing it, and does not give the high-contrast inner outline. The disc cannot be read off Back either: the avatar is itself a 36 disc filled with surface.sunken (#E9E6DF, #0B0A0E, #F3F1EC) inside a 2 ring, so a 40 disc of the same token behind it shows as a 2 halo of its own colour. A builder has two treatments in writing and neither on a frame. Settings is not drawn pressed either, but it is the same icon button as Back, so 2.4 covers it. | Blocker | Fixed. New row 2.9 draws the avatar pressed in light, dark, high contrast and largest text on both platforms: the veil lies on the avatar's own 36 disc (not a disc behind it), the button scales to 0.98, and high contrast adds the 2 outline round the 40 circle. Both Pressed notes now say the same thing. |
| S2 | 2.4b, 2.4f, 2.6b, 2.6f, 2.7b, 2.7f | 1.8, 1.5 (spec §5 principle 2, A11Y-04) | In dark the pressed fill is surface.sunken #0B0A0E on the header's `bg` #121116: 1.05:1. The pressed Back disc, streak chip and capsule look the same as at rest in the frames; only the 0.94 scale tells them apart. The notes give the Reduce Motion version as "the fill only, no scale", so in dark with Reduce Motion on a press shows no visible change at all. Light is 1.25:1 and reads; high contrast has the 2 inner outline. A token lighter than the bar would show (for example `border` #3A3944 on `bg` is about 1.6:1), or the inner outline could be used in dark as well. | Blocker | Fixed. Every pressed state, tabs included, now uses DS-03's own press (13.1): a 12% veil of the control's ink (`text.primary`) and 0.98 scale, instead of a `surface.sunken` fill. In dark the veil over `bg` is #2D2C30 on #121116, so with Reduce Motion the veil alone shows the press in every theme. `contrast.txt` checks the ink on each veiled fill in all four themes (10.28 to 16.48). |
| S3 | 2.8a, 2.8b, 2.8d to 2.8f, 2.8h; `contrast.txt` | The accessibility-reliant persona (low vision); spec §5 principle 4 | The pressed search button's pairs are not in `contrast.txt`. They compute to: label and icon (text.secondary) on the `border` fill, 4.79 in light (#5A5866 on #D9D6CF) and 4.77 in dark (#A9A6B5 on #3A3944), a pass by 0.3; the outline (border.strong) on that fill, 2.87 and 2.73, under the 3 that the table holds the same outline to on the resting fill (the outline still has 4.16 and 4.52 against the bar outside it). `border` is a line token used here as a fill. Add the pairs to the table, or give the pressed fill its own check. | Minor | Fixed. The search button no longer uses `border` as a fill: it takes the veil over `surface.sunken`, and its icon, placeholder and outline turn `text.primary` while pressed (11.31 light, 13.33 dark), since `text.secondary` would drop to 4.37 in light. The pair is in `contrast.txt`. |
| S4 | 3.5d, 3.5h, 3.6c, 3.6f; board 3 note "Largest text" | Spec §5 principle 4; rule 4.6 as the concern | R2's fix set tab labels to `overflow-wrap: normal; hyphens: manual`. A label now breaks only at a space or a soft hyphen written into the string. The German row carries them and passes. A one-word label wider than its tab with no soft hyphen (a pseudo-localized string, or a translation delivered without one) would run over the neighbouring tab instead of wrapping; at 19 px a 90.5 tab holds about nine characters. "Compete" fits because the side padding went to 0, not because of this property. The note should say that every tab label string carries its hyphenation points, and the label should keep a last-resort break (`overflow-wrap: break-word` breaks only when nothing else fits). | Minor | Fixed. Tab labels use `overflow-wrap: break-word`: a word that fits is never split (3.5d "Compete" still one line, bar 74), and a word wider than its tab breaks as a last resort instead of overflowing. The Largest text note and the handoff ask translators to mark break points in long one-word labels with soft hyphens. |

**Counts:** 2 blockers, 0 majors, 2 minors. From round 2: R1, R2, R4, R5, R6 and R7 closed; R3 open in part (S1); R8 and F1 open with the owner.

**What works.** The high-contrast frames are now high contrast, on both platforms. One pressed treatment is drawn for the chip, the capsule and the search button in every theme and at the largest text, and the high-contrast version (a 2 inner outline on the 2 border) is plain to see. The search view's header is the same height as every pushed header. The capsule, chip and field share one outline rule (1, 2 in high contrast). "Compete" is whole at the largest text and the German labels break where German breaks them. All 165 frames keep 48 × 48 targets, 8 apart, with no clipped text.


## 7. Designer's round 3 response

S1 to S4 fixed. The pressed treatment is now DS-03's house press (13.1) everywhere in the chrome, which closes R3 with S1. Board 2's third file adds row 2.9; 173 frames in all, each probe 0 issues; 16 contrast pairs pass in all four themes. R8 and F1 stay with the owner.

## 8. After the owner's review

The owner approved the design on 2026-12-20 ("approve the design with F1 fix"). F1 is fixed in Today's own layout by FE-28 (#217), not in the chrome. R8 got no ruling: the title stays as drawn, open for the next prototype session. FE-27 (#216) builds the header and tab bar.
