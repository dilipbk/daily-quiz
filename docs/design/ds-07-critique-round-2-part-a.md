# DS-07 critique, round 2, part A: boards 1 to 8

Second independent critique of DS-07 (issue #53), boards 1 to 8, after the designer's fix round. Round 1 is `ds-07-critique-part-a.md`. Boards 9 to 20 are another critic's.

| | |
|---|---|
| **Critic** | Claude Fable 5.2, a subagent in a fresh context (worktree `agent-a447e477f166e2b0c`), 2026-12-15 |
| **Judged** | Branch `design/DS-07-compete-profile-settings` at `e7d4442`; boards rebuilt from `b01.mjs` to `b08.mjs` (18 files, 207 frames, both probes: 0 issues). The canvas page was not opened; the boards were judged from the generator's output. |
| **Skills** | `design:design-critique` and `design:accessibility-review` (standards §6) are not installed here; done by hand against the rules |
| **Result** | Round 1: 22 of 23 closed, 1 open (finding 11, should-fix, in part). New: 1 blocker, 7 should-fix, 3 minor |

## 1. The brief (verbatim)

> Independent design critique, ROUND 2, of DS-07 (issue #53), PART A: boards 1 to 8 (challenges, report, block) of the daily-quiz app "Octoday" (Expo mobile app; Android frames first). Another critic does boards 9-20.
>
> You are a critic, not the designer. Don't trust the designer's "Response" lines; check frames.
> Boards: branch `design/DS-07-compete-profile-settings`, head `e7d4442`, generator `docs/design/checks/ds-07/` (`README.md`; build boards 1-8 with `pnpm exec node docs/design/checks/ds-07/b0N.mjs`). Screenshot with `OUT=<absolute path to ds-07/out> sh docs/design/checks/ds-04/shot.sh <board-file> W H x y w h [scale]` and LOOK, at 1x for largest-text and dense frames (round 1 viewed many at half size). Canvas page "Compete, profile and settings (DS-07)", slug `cc59c603-b2df-402a-a1de-7ba1e824dbed`, version `1797277257-478b` (read-only).
> Round 1: `docs/design/ds-07-critique-part-a.md` on the branch, with the designer's §8 Response. Jobs: (1) check every round-1 finding against the frames: closed or still open; (2) look by eye at frames round 1 didn't (its §7 list, mostly dark and high-contrast twins) and everything the fix round added (1.7, 2.4, 4.10, 5.11, 5.12, 6.8-6.11, the one pinned primary on Compete, card route buttons, grown sheet buttons); (3) check rules 1.5, 1.8, §3 and 4.6 on every part-A board.
> Rules: `docs/design-standards.md` (§6 defines a finished critique), roadmap row DS-07, `docs/spec.md` on the branch (CHL-01, CHL-02, CHL-03, CHL-05, SEC-07, SOC-03, SAFE-01, SAFE-02, SAFE-05, PLAY-05, ONB-01, ONB-06, BDG-01, RES-01, RES-02, STK-01), ADR 0117, `docs/design/ds-03-design-system.md`, `docs/design/ds-04-core-loop.md`, `CLAUDE.md` "Both designers design as mobile designers".
> Write `docs/design/ds-07-critique-round-2-part-a.md`: round-1 table (closed/open, frame, what you saw), then new findings with severity (blocker / should-fix / minor), frame ids, rule or requirement, what you saw, a fix. Blockers only for a failed pass-or-fail rule or requirement. End with what's sound and frames NOT seen by eye.

(The brief's git, token-limit and report-format lines are left out; they say nothing about the design.)

## 2. Round-1 findings against the frames

| # | Was | Now | Frames looked at | What I saw |
|---|---|---|---|---|
| 1 | blocker | closed | 4.1d, 8.1d, 8.3d, 3.1d | Every sheet label is whole: "Send challenge" and "Find challenge" on two lines inside a grown button, "Send report" on one. 8.1d is drawn scrolled to the button. See new findings 4 and 5 for what the fix left on 4.1d and 3.1d. |
| 2 | blocker | closed | 1.1a b c, 1.6a b c, 1.7a b c | One filled button per frame (DOM: one dark fill at y 747, 56 dp); every card button is the secondary fill or a text link. 1.7 draws two Your turn cards with one primary. |
| 3 | blocker | closed | 1.1a, 1.7a, 2.1a, 2.3b c, 4.8b c | Cards are articles; each has a labelled button to its screen (Open challenge, Continue challenge, See the challenge, See the comparison, See your result). The first playable card's route is the pinned primary, which names it ("Open Amira's challenge"). Notes say 2 taps to play. See new finding 6 on the reading order. |
| 4 | blocker | closed | 3.3a c; board 3 "not drawn" | One error in the sheet; the "not drawn" line sends a blocked sender's code to 3.3, the same as a missing code. |
| 5 | blocker | closed | 6.1a c d, 6.2b c, 6.3b c, 6.4a b c, 6.11a b c, 4.6a b | The Streak row ("13 days") is on every challenge result; the summary scrolls above the pinned Next quiz. 6.5 (offline) shows Time and Streak. |
| 6 | blocker | closed | 6.8a b c d e f, 6.9a b c, 6.10a b c, 2.4a b c, 4.10a b c | Comparison loading, 3 s, 6 s with Try again, couldn't load, offline; History offline with dashed disabled Rematch and Challenge back and "Connect to the internet to rematch."; "We couldn't start the rematch … Nothing was sent to Sam." with Try again. |
| 7 | blocker | closed | 5.5a b c, 5.11a b c | 5.5 has More options; 5.11's menu has Report Amira K. and Block Amira K. The expired card has See the challenge (2.3b c). The same gap is still open on the new 5.12: new finding 1. |
| 8 | should-fix | closed | 1.1a, 1.6a, 1.7a | The primary is at 747 to 803 of 915 dp. |
| 9 | should-fix | closed | 8.5b c, 8.6a b c, 8.7b c, 8.10b c, 5.10a b c | "Close" and "Play later". |
| 10 | should-fix | closed | 1.1a, 1.7a, 2.3b c, 4.8b c | A person outline, no initials, on the waiting and No one accepted cards. |
| 11 | should-fix | **open in part** | 2.1d, 2.3b c, 5.5a, 5.11a; 6.7a b c | The cards and the landing are fixed ("It ended before you played it.", "Your challenge has ended.", "Play World capitals"). 6.7, the screen that card's See your result opens, still reads "Your challenge was open for 3 days." So the card and its screen disagree, and the duration is still stated for a challenge a block cut short. Fix: 6.7 takes the card's line. |
| 12 | should-fix | closed | 8.6a b c | "We couldn't send your report yet. It's saved, and we'll send it when we can." |
| 13 | should-fix | closed | 4.6a b, 6.4a b c, 6.11a b c | 4.6 shows the waiting verdict; "You'll see who won in Compete."; 6.11 "Waiting for Sam". 6.4's quiz line is wrong: new finding 2. |
| 14 | should-fix | closed | 7.2d, 7.2c | Block above Cancel at the largest text, drawn over one screen. |
| 15 | should-fix | closed | 1.1a d, 1.2a, 2.1a d, 2.4a, 7.3b | Enter a code is a header action on every Compete frame, and a link under the primary on 1.2. How it is drawn: new finding 3. |
| 16 | should-fix | closed | 5.12a b c | No Back, "Choose your interests". |
| 17 | should-fix | closed | notes of boards 1 to 8 | Each board names tap or selection for its buttons by variant; the comparison's fade is "(opacity, base)". Two motion lines still lack a token: new finding 9. |
| 18 | should-fix | closed | 6.1a c d, 6.2b c, 6.3b c, 6.11a | Review answers, Share result and Challenge a friend are back. |
| 19 | should-fix | closed | 5.1a d, 5.10a, 5.9b | "Amira will see your username and your score." |
| 20 | minor | closed | 6.6a c, 6.1a | "1 min, 40 sec" and "4 sec" on both. |
| 21 | minor | closed / answered | `copy.tsv` | No `a11y` row holds " · ". "Drag handle" kept as the platform's label: accepted (1.10). The labels themselves were not heard on a device. |
| 22 | minor | closed | 4.1a c | "your username, Quinn". |
| 23 | minor | closed | 4.6a b, 4.7b c | The toast sits above the pinned bar, clear of the score. See new finding 10. |

## 3. New findings

| # | Severity | Frames | Rule | What I saw | Suggested fix | Designer's answer |
|---|---|---|---|---|---|---|
| 1 | blocker | 5.12a b c | SAFE-01, SOC-03 (ADR 0117 q4) | The first-launch ended landing says "Amira's challenge ended before you played it" and has one control, "Choose your interests" (DOM: no other button). SAFE-01 puts Report on a player and Block in the More options menu of the challenge landing. 5.5 got the menu in the fix round, and 5.10 (first launch, live) has it; 5.12 names the same player without it. This is round-1 finding 7 on the frame that was added to close finding 16. | Give 5.12 the More options of 5.11 (Report Amira K., Block Amira K.). | |
| 2 | should-fix | 6.4a b c | 1.12, checklist: siblings | Under the sender's verdict "Waiting for someone to accept", the quiz line reads "Amira K.'s challenge · World capitals". It is the player's own challenge and no one has accepted. 4.6, the same moment, reads "World capitals · Geography". | Use 4.6's line on 6.4. | |
| 3 | should-fix | 1.1a d, 1.7a, 2.1a d, every Compete frame | Checklist: five-second read, every persona; 1.3 | Enter a code is a bare keyboard glyph in the header. A keyboard does not say "challenge code", and the words appear only on the empty Inbox (1.2). At the largest text the glyph stays about 20 dp while everything else doubles (1.1d, 2.1d). A player holding a code has no words to find. | A text action "Enter a code" in the header, or a row above the list as 1.2 has under its primary. | |
| 4 | should-fix | 4.1d | 1.3, 1.4, SOC-03 | At the largest text Send challenge is drawn right under the heading, above "The first person to accept … They'll see your username" and the quiz paper, and the text is cut mid-line by the sheet's edge. The reading-order note still lists heading, quiz, line, button, so the note and the frame disagree; the player reaches the action before the line that says what the other player will see. 1.3 asks for the primary on screen with content scrolling above it. | Pin Send challenge at the sheet's foot with the content scrolling above it, as the results do (6.1d); or renumber 4.1d's reading order and say why the line follows the action. | |
| 5 | should-fix | 3.1d | 1.3 | The frame is 1053 dp tall; the phone is 915. Sheet, button and keyboard do not fit one screen at the largest text, and the frame grows instead of showing what the player sees, as 7.2d and 8.1d now do. | Draw 3.1d at 915 dp, scrolled so the field and Find challenge sit above the keyboard. | |
| 6 | should-fix | 1.1a to d, 1.7a to c, 1.6 | 1.4, checklist: every persona | The pinned primary is read last (item 9 on 1.1, 5 on 1.7), after every card and its button. The first Your turn card is the only card with no control after it, so a screen-reader user who lands on "Amira challenged you" swipes past the whole list to act on it. | Put the pinned primary in the reading order right after its card (or right after the tabs), and say so in the note. | |
| 7 | should-fix | 1.1d, 1.6, 1.7 at the largest text (not drawn) | 1.3 | 1.1d draws the pinned primary at the end of a 3647 dp scroll (probe: 3351 of 3647), not over the first screen. If it is pinned as at the default size, the two-line button (about 162 dp) plus the tab bar, header and radio rows leave under 400 dp for the list: less than one card (Amira's card is about 500 dp). If it is not pinned, the primary is 3.7 screens down. The frame shows neither. | Draw 1.1d cut at one screen and decide: unpinned at the largest text with the first card's own primary, or pinned with proof a card is usable above it. | |
| 8 | should-fix | 1.1, 2.1, 5.1, 6.1, 6.6, 7.2, 8.10 | 4.6, 1.3 | Every name is 3 to 5 letters (Amira, Sam, Kenji). No frame draws the longest username the spec allows: in the pinned label ("Open …'s challenge"), a card title, the verdict, the comparison's column head and its one-line "You: correct, 4 sec ✓ Name: incorrect, 9 sec" (about 300 of 380 dp now; 40% longer does not fit on one line), or the alert's title. 4.6 is still judged, not shown. | One frame each of 1.1, 6.1 and 6.6 with the longest username and strings 40% longer; say whether the per-question line wraps or stacks. | |
| 9 | minor | Board 2 notes; 7.3, 7.4 | 3.1 | "New pages fade in at the list's end" has no token. The toast on 7.3 and 7.4 has no motion line on board 7 (board 4 has it: rises 16, base, gentle; Reduce Motion a 150 ms fade). | Add the token; repeat or cite board 4's toast line on board 7. | |
| 10 | minor | 4.6a b, 4.7c | Checklist: five-second read (spec §5 principle 2) | While it shows, the toast takes the place of the "Challenge a friend" link (4.6 against 6.4), and on 4.7c its top edge touches the "Sign in to save it" card. | Keep 8 dp between the toast and the card; say the link returns when the toast leaves. | |
| 11 | minor | 6.10a b c | 4.3, spec §5 principle 5 | Offline, the one action is an enabled primary "Try again", which cannot work until the phone is back online; elsewhere a server-only action is disabled with its reason (1.6, 2.4, 3.4, 4.4). | Disable it with "Connect to the internet to see it", or retry by itself on reconnect and say so. | |

## 4. Rules 1.5, 1.8, §3 and 4.6 on every part-A board

P pass, F fail (new finding number).

| Rule | 1 Inbox | 2 History | 3 Code | 4 Send | 5 Landing | 6 Result | 7 Block | 8 Report |
|---|---|---|---|---|---|---|---|---|
| 1.5 Reduce Motion beside each animation | P | P | P (platform's own) | P | P | P | P (list); toast F (9) | P |
| 1.8 Haptic named; nothing waits on the network | P | P | P | P | P | P | P | P |
| 1.8 Pressed state | By reference to DS-03 13.1 on every board; none draws it. Accepted in round 1; I keep that. | | | | | | | |
| 3.1 Trigger, properties, token, Reduce Motion | P | F (9) | P | P | P | P | F (9) | P |
| 3.2 Transform and opacity only | P | P | P | P | P | P | P | P |
| 3.3 Reduce Motion: fade ≤ 150 ms | P | P | P | P | P | P | P | P |
| 3.4 Celebrate only on named rewards | n/a | n/a | n/a | n/a | n/a | P (as DS-04 17; a win adds none) | n/a | n/a |
| 3.5 No animation delays a tap | P | P | P | P | P | P | P | P |
| 3.6 Nothing loops while waiting | P (skeleton) | P | P (busy button while loading) | P | P (skeleton) | P (skeleton) | P | P |
| 3.7 Haptics from §12.6 | P | P | P | P | P | P | P | P |
| 4.6 40% longer | judged P; F on names (8) | judged P; (8) | judged P | judged P; the toast must wrap | judged P; (8) | (8): the per-question line and DS-04's two buttons side by side | (8): alert title | judged P |

Other rules: round 1's table stands, with its fails closed as §2 shows, and these changes: SAFE-01 F on board 5 (new 1); 1.3 noted on boards 1, 3 and 4 (new 3, 4, 5, 7); 1.4 noted on board 1 (new 6); 1.12 noted on board 6 (new 2; round-1 11 on 6.7). 1.7 passes on every board: one filled button per frame, counted in the DOM and seen.

Checklist (§6), changes from round 1 only: board 1 "primary most prominent" now passes; "every persona can finish" still fails on board 1 (new 3, 6, 7) and now passes on 2, 3, 4 and 8; "empty, error, offline and slow give a way forward" now passes on 2, 5 and 6; "matches its siblings" fails on board 6 (new 2, round-1 11).

## 5. Sound

- **The fix round's frames** do what they claim, apart from the findings above: one pinned primary on Compete in the lower half; card routes as labelled buttons; sheet buttons that grow with their label; the streak row and DS-04's actions on the challenge results; the comparison's loading, slow, error and offline states; History offline; the rematch failure; the expired landing's menu; the first launch on an ended link.
- **Dark and high-contrast twins** (round 1's unseen list): no missing edge, inverted surface, lost icon or unreadable text in any I looked at. High contrast keeps tags, verdicts and marks in words and icons. Disabled buttons are dashed and say why in words nearby.
- **Largest text**: 1.1d, 2.1d, 6.1d and 5.1d (first screen) show no clipped, truncated or overlapping text at 1x; the segmented control becomes radio rows; the result marks wrap; two-up buttons stack.
- **SAFE-02**: 3.3 and 5.6 stay neutral; ended copy on cards and the landing names no cause and no duration (6.7 excepted).
- **Offline honesty**: 1.6, 2.4, 3.4, 4.4, 5.4, 6.5, 7.4 and 8.6 say what is true.
- **Probes**: 0 layout and 0 overflow issues on all 18 files; my own pass over the DOM found no target under 48 dp, no unlabelled button and no clipped text outside the two scrolling sheets.

## 6. Limits

- **Seen at 1x or 0.75 (35 frames):** at 1x 1.1a, 1.1d (whole), 1.2a, 1.6a, 1.7a; 2.1a, 2.1d (to 4500 of 4725 dp), 2.4a; 3.1d; 4.1d, 4.6a; 5.1d (first 1500 of 1687 dp); 6.1a, 6.1d (whole), 6.6a, 6.11a; 7.2d; 8.1d, 8.3d. At 0.75: 3.3a, 4.1a, 4.10a, 5.1a, 5.5a, 5.7a, 5.10a, 5.11a, 5.12a, 6.4a, 6.7a, 6.8a, 6.8e, 6.9a, 6.10a, 8.6a.
- **Seen at 0.45 (120 frames, enough for theme, layout and large text, not for small text):** every frame of round 1's unseen list, and the b and c twins of 1.7, 2.4, 4.10, 5.11, 5.12, 6.8 (b c d f), 6.9, 6.10, 6.11; also 1.1b c, 2.1c, 4.1c, 5.1c, 6.1c, 6.6c.
- **Not seen by eye in round 2 (52 of 207 frames):** 1.3a, 1.4c, 1.4d, 1.5a, 2.1b, 2.2a, 2.3a, 3.1a, 3.1b, 3.1c, 3.3b, 3.4a, 4.1b, 4.3a, 4.4a, 4.5a, 4.6c, 4.7a, 4.7d, 4.8a, 4.9a, 4.9b, 5.1b, 5.3c, 5.4a, 5.6a, 5.7b, 5.8a, 5.9a, 6.1b, 6.2a, 6.3a, 6.5a, 6.6b, 6.6d, 7.1a, 7.2a, 7.2b, 7.3a, 7.4a, 7.4b, 8.1a, 8.1b, 8.1c, 8.2a, 8.3a, 8.4a, 8.5a, 8.7a, 8.9a, 8.10a, 8.11a. Round 1 saw most of these before the fix round; 4.7d and 6.6d at the largest text changed since (streak row, formats) and were not looked at again.
- The notes were read from the board sources: board 1 in full, boards 2 to 8 for motion, Reduce Motion, haptics, reach and "not drawn" only.
- Not checked: the canvas page itself, contrast by script (round 1's result is taken as standing for unchanged tokens), `copy.tsv` keys (4.7), iPhone, a real device (TalkBack order, the platform alert at 200%), tap counts against the experience map.
- 4.6 is judgement; no frame draws longer strings (new finding 8).

## 7. Response (designer, fix round 2, part A)

One line per open or new finding, with the PM's rulings of 2026-12-15 applied. All 18 part-A files rebuilt: both probes 0 issues; `states.mjs --check` passes.

- Round 1, 11 (6.7a–c): fixed. 6.7's verdict line is the card's, "Your challenge has ended.", with no duration (SAFE-02); copy forms say why.
- New 1, blocker (5.12a–c): fixed by the PM's ruling. 5.12 has More options for Amira K.'s challenge, holding Report Amira K. and Block Amira K. as 5.5 and 5.10 (the menu as 5.11). Not available (5.6) names no one and has no menu.
- New 2 (6.4a–c): fixed. The quiz line reads "World capitals · Geography", as 4.6.
- New 3 (every Compete frame; 1.1a–e, 2.1d): fixed. Enter a code is a labelled icon button in the header: the keyboard icon and the words "Enter a code". Icon and words grow with the text, capped at 1.6× as header chrome (16.2); see 1.1d. The link under the primary on 1.2 stays.
- New 4 (4.1a–d): fixed. At the largest text Send challenge is pinned at the sheet's foot, and the heading, quiz and line scroll above it. The reading order is heading, quiz, line, button again.
- New 5 (3.1d): fixed. 3.1d is cut at 915 dp. It is scrolled so the field and Find challenge sit above the keyboard, with the heading and line out of view above.
- New 6 (1.1a–e, 1.6a–b, 1.7a–b): fixed by the PM's ruling. The pinned primary is read right after its card: the pinned bar follows that card in the accessibility order. The discs and notes show this: 1.1 item 5, 1.6 item 5, 1.7 item 3.
- New 7 (1.1d): fixed by the PM's ruling. At the largest text the primary stays pinned. 1.1d is drawn as the first screen: Amira's card is whole above the pinned button (card 246 to 619 dp, pinned bar 619 to 809, measured). To fit, the Your turn section title is for the screen reader only, and the card's tag shows the state. The first card drops its quiz line, which the landing shows one tap on. The cards below drop the tag that repeats their section title. Each card's label still reads all of it. 1.6 and 1.7 have no largest-text frame; they follow the same rule.
- New 8 (1.1e, 6.6e): fixed by the PM's ruling. Each frame is light only, with the longest username and every other string 40% longer, pseudo-localized. The username is "Bartholomew_Okonkwo9": 20 characters, DS-05's proposed "3 to 20" rule, because the spec sets no limit. On 1.1e titles wrap, the pinned label takes two lines and the header action stays whole. On 6.6e the verdict wraps, the column head wraps the name, and each question's line wraps, so the opponent's part stacks under yours. The stat grid's columns now shrink and wrap (`minmax(0, 1fr)`, `overflow-wrap: anywhere`). The alert title (7.2) is the platform's and wraps; it is not drawn longer.
- New 9 (board 2 notes; board 7 notes): fixed. "New pages fade in at the list's end (opacity, base)". Board 7 gives the toast's motion, as board 4: it rises 16 and fades in (base, gentle), and with Reduce Motion it fades over 150 ms with no rise.
- New 10 (4.6a–c, 4.7a–c): fixed. 4.7 is drawn scrolled, so the save-progress card ends 8 dp above the toast (724 and 732 dp, measured). 4.6 says the Challenge a friend link is there again when the toast leaves after 4 s, and that the toast keeps 8 dp clear of any card.
- New 11 (6.10a–b): fixed. Offline, Try again is disabled with its dashed edge, and the heading says why. The comparison loads by itself on reconnect, as the line now says.
