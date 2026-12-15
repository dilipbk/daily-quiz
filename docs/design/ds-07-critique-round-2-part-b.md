# DS-07 critique, round 2, part B: boards 9 to 20

Second independent critique of DS-07 (issue #53), boards 9 to 20, after the designer's fix round. Boards 1 to 8 are another critic's. Branch `design/DS-07-compete-profile-settings` at `e7d4442`; boards rebuilt from `b09.mjs` to `b20.mjs` (15 files, 172 frames, the generator's probe: 0 issues; `states.mjs --check` exits 0; the rebuild changed no committed `.json`).

**Critic.** Claude Fable 5.2 (`claude-fable-5-2`), a subagent in a fresh context and its own worktree (`agent-a65b8183210048a14`), 2026-12-15. `design:design-critique` and `design:accessibility-review` are not installed here; the work was done by hand against `docs/design-standards.md`. The brief asked for a round-2 check, not a full §6 file: round 1's per-rule table stands except where §3 below changes it. The designer's §8 Response was used only to find frames; every verdict below comes from a frame, a note on a board or a measurement.

**Method.** Every frame was cropped from a full-board render. All 26 largest-text frames were read at 1× (10.1d at 0.75×, 14.2d and 14.6d at 0.95×, 19.3d, 20.1d and 11.1d at 0.8×). The light, dark and high-contrast frames of boards 9 to 14, 17.2, 17.3, 18, 19.1, 19.2 and 20 were read side by side at 0.66×; the rest at 0.4× (§5). Target sizes were measured in the DOM (§4).

## 1. Round-1 findings against the frames

| # | Round-1 severity | Now | Frames | What I saw |
|---|---|---|---|---|
| 1 | blocker | closed | 9.1d | Each stat's value sits on its own line under its label; nothing touches. |
| 2 | blocker | closed | 12.2a–c | Save your progress is pinned at the foot, top edge at 811 of 915 dp (probe and eye). |
| 3 | blocker | closed | 14.4a–d | The dialog confirms with "Save"; `copy.tsv` has `settings.notifications.save`. The platform picker keeps its own OK (14.3). |
| 4 | blocker | closed | 18.1, 18.3 notes | Fade out (opacity, fast), then the rows below move by transform (base, gentle); Reduce Motion written. |
| 5 | blocker | closed | 14.1, 14.2; spec | Spec line NTF-02 now names three MVP channels, with Friends (V1) and Events (V2) to come; Appendix D records the ruling against ADR 0117 q6. |
| 6 | blocker | closed | 14.4d, 16.2d, 16.3d, 19.3d | All four exist and wrap without clipping; in 14.4d each time sits under its label. |
| 7 | blocker | **open in part** | 16.1a–d | Every board now names its haptics except 16: its note reads only "The platform's own on radio buttons and checkboxes; none added", and the shared Settings note (boards 11, 13, 15, 19) is not on it. 16.1's two rows, App language and Content languages, open screens and have no haptic named (1.8). One line fixes it. |
| 8 | blocker | closed | 9.4a–c | See all badges is on the offline profile. |
| 9 | blocker | closed | Board 9 header | "Slow: as 9.3 … after 6 s with nothing cached it gives way" to 9.5. |
| 10 | blocker | closed | 17.3a–c | Guest: "Your progress", "Delete your data", "Delete your progress from this phone and our servers". |
| 11 | should-fix | closed | 18.1d | Unblock has its own line under the date, trailing edge. |
| 12 | should-fix | closed | 14.2a–d | Open system settings is the pinned primary at the foot (811 of 915 dp); the rows above are disabled in the DOM. |
| 13 | should-fix | closed | 14.3a–c | The stand-in carries its title only and is tagged as the platform's own picker. |
| 14 | should-fix | closed in part, rest answered | 14.1, 14.4, 14.5, 14.6 | Quiet hours has its own switch; "off" (14.5) and "11:00 PM, sent at 8:00 AM after quiet hours" (14.6) are drawn. The dialog that opens a second dialog stays: 4 taps for one end, 6 for both, written on 14.1. The Response cites a PM ruling for keeping it; the record (decision 29) states the design but names no ruling. For the PM to confirm. |
| 15 | should-fix | closed as asked | 20.3 description | The rule is written: every exit from the results goes to the takeover. The frame now says something untrue: new finding 2. |
| 16 | should-fix | closed | 20.1a–d, 20.2a–c | Contact support, a tertiary button, sits above Update Octoday. |
| 17 | should-fix | closed | 20.1 notes, 20.4a–c | Back leaves the app at once; 20.4 draws the return. |
| 18 | should-fix | closed | 19.2a–d | Update ID is a button read with its full value, a tap copies, a Copy action, the hint apart from the label. |
| 19 | should-fix | closed | 9.3, 9.5, 14.3, 14.4, 14.5 notes | Each row has its own focus and announcement; the shared Settings note says "where the screen has them". |
| 20 | should-fix | closed | 10.1d, 10.3d | "7 of 15 earned" is in the content, at full size. |
| 21 | should-fix | **open, deferred** | 9.3b | Unchanged: the dark skeleton cannot be told from the ground, and the loading profile still reads as an empty screen. Answered as DS-03's token (13.7), listed in the record §7. Not DS-07's to fix, but it is not fixed. |
| 22 | should-fix | closed | Boards 9 to 20 notes | A "Longer strings" note on 9, 10, 14, 16, 18 and 20 and in the shared Settings note. No pseudo-localized frame; the three risky places are fixed (1, 6, 11). |
| 23 | should-fix | closed | 13.5a–d, 13.1, 13.4 | The dialog under the ADR 0115 default is drawn with Untimed checked; 13.4's Standard reads "The timer you set, and the speed bonus". Its largest-text frame fails: new finding 1. |
| 24 | minor | closed | 10.5a–c | "3-day streak, 0 of 3" on the nearest goal. |
| 25 | minor | closed in part, rest answered | 9.1d, 10.1d | No empty line on an earned tile at the largest text. Names still wrap by width (answered). |
| 26 | minor | closed | 10.3d | One screen, the sheet over it, Close in view. |
| 27 | minor | closed | 12.1a–d | Email and Google carry trailing values; under the label at the largest text. |
| 28 | minor | closed | 11.1, 11.2, 18.1–18.4 | "Blocked players" on the screen, the row and the empty state. |
| 29 | minor | closed | 13.3, 13.5, 20.3 titles | The titles name each frame. |

Counts: 27 closed (14 and 25 in part, with the rest answered), 2 open (7 in part, 21 deferred to DS-03).

## 2. New findings

| # | Severity | Frames | Rule | What I saw | Suggested fix |
|---|---|---|---|---|---|
| 1 | blocker | 13.5c | 1.3, A11Y-03, ADR 0115 | The timer dialog under the default at the largest text does not fit the screen. Measured in the DOM: Cancel spans 908 to 964 dp of a 915 dp screen, so it is below the screen's edge, and the dialog's top edge is cut by the top of the phone. 13.2's note says "the options scroll inside the dialog while the title and Cancel stay", and 13.2d does fit (Cancel at 824 to 880); 13.5c has two more lines of supporting text and overflows. This is the one frame drawn for the players ADR 0115 protects. | Cap the dialog at the screen's height less the platform's margins and scroll the supporting line with the options, so the title and Cancel stay, as the note says. Or cut the line to one sentence at this size. |
| 2 | should-fix | 20.3b | 1.7, 4.2 | Under a pending update the results still show "Up next: Daily 5, 5 questions", the primary "Next quiz" and "Challenge a friend", while the description says none of them starts anything: each goes to the takeover. The primary no longer names what happens next, and "Up next" promises a quiz the player cannot play. I rate it should-fix and not blocker because the screen is DS-04's and the state is rare; the PM may rule otherwise. | While an update is pending, hide "Up next", "Next quiz" and "Challenge a friend" and make the results' primary "Update Octoday" (or "Done", to the takeover). Draw it as 20.3b. |
| 3 | should-fix | 14.5a–c, 14.2a–d | 3.1, §6 checklist (siblings) | Switching quiet hours off removes the Times row and the footer jumps up (14.5 note: "focus stays on it as Times leaves the list"). No motion or Reduce Motion is written for the row leaving, the same kind of change finding 4 of round 1 fixed on board 18. And 14.2 shows the opposite: the quiet-hours switch drawn off with Times still in the list, disabled. | Keep Times in the list and disable it when the switch is off, as 14.2 does: no layout shift, no animation to specify, and the kept times stay visible. Or write the row's motion as board 18 does. |
| 4 | minor | 18.1–18.4 notes | 1.11 | "Tokens and components" cites "Toast 13.6". DS-03 13.6 is "Pending sync and the held rank"; Toast is 13.4. An engineer following the reference lands on the wrong component. | "Toast 13.4". |
| 5 | minor | 19.2a–c | Spec §5 principle 2 (feedback); the new player | Update ID is now a button but looks exactly like the Version and Build text rows above it. Only the footer ("Tap it to copy it") says it can be tapped. | A copy icon at the trailing edge, as the link rows carry their open-in-browser icon. |

Counts: 1 blocker, 2 should-fix, 2 minor.

## 3. Rules 1.5, 1.8, §3 and 4.6 on every part-B board

| Rule | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 | 20 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1.5 Reduce Motion written | P | P | P | P | P | P (new 3) | P | P | P | P | P | P |
| 1.8 Haptic named, pressed state | P | P | P | P | P | P | P | F (round-1 7: 16.1's rows) | P | P | P | P |
| 3.1 Four parts | P | P | P | P | P | P (new 3) | P | P | P | P | P | P |
| 3.2 Transform and opacity | P | P | P | P | P | P | P | P | P | P | P | P |
| 3.3 to 3.7 | P | P | P | P | P | P | P | P | P | P | P | P |
| 4.6 40% longer | P | P | P | P | P | P | P | P | P | P | P | P |
| 1.3 Largest text (changed since round 1) | P | P | P | P | F (new 1) | P | P | P | P | P | P | P |

Notes. Settings boards pass 1.5 and 3.1 by reference: their motion is the platform's (switch, dialog, screen transition), with no app token to name. Board 9 names "none" for the gear with its reason. Pressed states stand by reference to DS-03 decision 17, as in round 1. 4.6 passes on the boards' written "Longer strings" notes and on the largest-text frames, which show the same wrapping; no board has a pseudo-localized frame. 3.4: no `celebrate`, `CelebrationLayer` or `milestone` on any part-B board; a badge sheet plays nothing.

## 4. Measured: target sizes (A11Y-07)

Round 1 did not measure these. From the rendered DOM of all 15 files, every element with a button, link, switch, radio, checkbox or slider role inside a phone frame (1,146 elements across 172 frames): none is under 48 dp in either dimension. Spot values: Back and the gear 48 × 48; Settings rows 380 × 56 to 72 (104 at the largest text); switch rows 380 × 72 (the whole row is the target); Unblock and Contact support 48 tall; the quiet-hours time chips 48 or more; dialog options 292 × 56 or more; Cancel and Save 56 tall; Save your progress, Open system settings and Update Octoday 380 × 56. The only smaller boxes are not targets: DS-04's timer ring (40 × 40) and the XP bars.

Spacing (1.6): no two branded targets are closer than 8 dp. Native list rows touch, as the platform lays them out. In 14.4d Cancel and Save are 7 dp apart, inside a native dialog, which 1.6 exempts.

## 5. Sound, and not seen

**Sound, by eye.**

- The fix round's additions: 9.1d, 12.1d, 12.2 (pinned primary), 13.5a, b and d, 14.1 with the quiet-hours switch, 14.2 (pinned primary), 14.4d, 14.5, 14.6 and 14.6d, 16.2d, 16.3d, 17.3, 18.1d, 19.2 and 19.2d, 19.3d, 20.1 with Contact support, 20.2, 20.4.
- Largest text elsewhere: 10.1d (one column, no empty lines), 10.3d, 11.1d, 13.1d, 13.2d, 13.3c, 14.1d, 14.2d, 15.1d, 15.2d (the slider under its label), 16.1d, 17.1d, 19.1d, 20.1d. Nothing clips or overlaps. In 14.2d and 20.1d the pinned button is drawn at the end of the long frame; the notes say it is pinned at the foot.
- Dark and high-contrast twins of boards 9 to 14, 17, 18, 19.1, 19.2 and 20: the same layout in each theme, dark on tonal surfaces and not inverted, borders and filled switches in high contrast, the error colour on Delete account and Delete your data readable in all three. The one weak twin is 9.3b (round-1 21).
- One primary at most on every state (9.5, 12.2, 14.2, 20.x); each sits in the lower half.
- Destructive actions: Sign out a secondary set apart; Delete account and Delete your data in words and colour, each leading to DS-05's confirmation; Unblock with Undo.
- Forced update: no header, tab bar or dismiss; honest copy; a second way out (Contact support); offline the button stays live.

**Not seen by eye, or seen small.**

- At 0.4× only (layout and theme, not fine detail): the light, dark and high-contrast frames of 15.1, 15.2, 16.1, 16.2, 16.3, 17.1, 19.3 and 19.4. Their largest-text frames, where they have one, were read at 1×.
- 10.1d below the first 4,300 px was read at 0.75×; the default-size frames at 0.66×, so a 1 to 2 px fault can have been missed.
- Not checked: the canvas copy (page "Compete, profile and settings (DS-07)", version `1797277257-478b`) against this build; the iPhone layouts (notes only, no frame); contrast by measurement (round 1 measured it; this round judged the twins by eye); `copy.tsv` beyond the Notifications keys; 4.8 (voice); anything only a device shows (TalkBack order, the real time picker, the Custom Tab, the Play Store page).

## 6. Response (designer, fix round 2, part B)

One line per open or new finding, with the PM's rulings of 2026-12-15 applied. All 15 part-B files rebuilt: both probes 0 issues; `states.mjs --check` passes.

- Round 1, 7 (16.1a–d): fixed. Board 16's haptics line: selection on App language and Content languages, the rows that open a screen (DS-03 decision 15); radio buttons and checkboxes keep the platform's own; no sound.
- Round 1, 14 (14.1a–d, 14.2a–d, 14.4a–c, 14.5a–c): fixed. No PM ruling kept the dialog that opened a second dialog, and the round-1 Response was wrong to cite one; it is corrected in `ds-07-critique-part-b.md` and in record decision 29. The quiet-hours dialog is gone. Under the Quiet hours switch, From and To are rows on 14.1, each opening the platform time picker (14.4, titled "Quiet hours from" or "Quiet hours to"). That is 2 taps for one end and 4 for both. 14.4 is now the system's picker, so it has no largest-text frame, as 14.3; the rows at the largest text are 14.1d. `copy.tsv` drops the dialog's keys (Save, the line, Times) and adds the row and picker keys.
- Round 1, 21 (9.3b): answered, not fixed here. The dark skeleton is DS-03 13.7's token. It stays a DS-03 open point (record §7, item 11). DS-07 draws the token as DS-03 gives it.
- New 1, blocker (13.5c; also 13.2d): fixed by the PM's ruling. At the largest text the timer dialog fits 915 dp: the dialog is 24 to 891 dp and Cancel 823 to 879 dp, measured. The title and Cancel stay. The supporting line and the options scroll between them, as 13.2d. 13.5c is cut at one screen, drawn at the top of the scroll with the last options below. Board 13 wraps DS-04's `choiceDialog`, which is not edited.
- New 2 (20.3b): fixed by the PM's ruling, as must-fix. While an update is pending, the results draw no Up next, no Next quiz and no Challenge a friend. The pinned primary is "Update to keep playing", over "An update is ready. Your result is saved.", and it opens the takeover (20.1). Review answers and Share result stay. The notes, the record (decision 31, §7 item 12) and `copy.tsv` match.
- New 3 (14.2a–d, 14.5a–c): fixed. The rows are kept and disabled. When Quiet hours is off, From and To stay in the list, dimmed, with their times (14.5), as on 14.2. Nothing leaves the list, so there is no motion or Reduce Motion to write. 14.5's focus note says so.
- New 4 (board 18 notes): fixed. "Toast 13.4".
- New 5 (19.2a–d): fixed. Update ID has a copy icon at its trailing edge, hidden from the screen reader, as the link rows carry their open-in-browser icon. Its note says so.
