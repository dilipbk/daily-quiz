# DS-07 critique, part B: boards 9 to 20

Independent critique of DS-07 (issue #53), boards 9 to 20: Profile, Badges, Settings and its eight group screens, Forced update. Boards 1 to 8 are another critic's (part A). Branch `design/DS-07-compete-profile-settings` at `0ed87cf`, boards rebuilt from `docs/design/checks/ds-07/b09.mjs` to `b20.mjs` (14 files, 141 frames, the generator's probe: 0 issues).

## 1. The brief (verbatim)

> Independent design critique of DS-07 (issue #53), PART B: boards 9 to 20 (Profile, Badges, Settings, Account, Play, Notifications, Accessibility with Sound and haptics, Language, Privacy, Blocked users, Help with About, Forced update) of the daily-quiz app "Octoday" (Expo mobile app; Android frames first). Another critic does boards 1-8; don't review those.
>
> You are a critic, not the designer. Judge the frames against the rules; don't trust anyone's claims about them.
>
> The boards: branch `design/DS-07-compete-profile-settings`, head `0ed87cf`, generator under `docs/design/checks/ds-07/` (`README.md` says how to build: run each of `b09.mjs` to `b20.mjs` with `pnpm exec node`; they write `out/*.dc.html` and `.json` measurements). Screenshot frames with `OUT=<absolute path to ds-07/out> sh docs/design/checks/ds-04/shot.sh <board-file> W H x y w h [scale]` (needs Google Chrome; read shot.sh for the arguments) and LOOK at them: a critique that only measures is unfinished.
>
> Rules:
> - `docs/design-standards.md` (pass or fail; §6 says how a critique is written and what makes it finished). Cover every rule that applies, including 1.5, 1.8 and §3 (Reduce Motion, haptics, motion notes) and 4.6 (strings 40% longer) on every board, not one.
> - `docs/roadmap.md` row DS-07: done-when, settings half: every settings group of spec §7.11 has an artboard (V1 rows are not drawn by ruling; check that the MVP set is complete).
> - `docs/spec.md` (on the branch, version 1.7) §7.11, PRF-01, BDG-01, A11Y-08, A11Y-12, NTF-02 to NTF-04, L10N-03, PRIV-02, PRIV-04, PRIV-09, ONB-09, SOC-03, SAFE-02, SAFE-04, §21.2, D13 and ADR 0115 (Untimed default at accessibility text sizes), ADR 0117 on the branch.
> - `docs/design/ds-03-design-system.md` (components, tokens; Android rules at ~line 1243) and `docs/design/ds-05-onboarding-account.md` (account and privacy screens these link to).
> - `CLAUDE.md` "Both designers design as mobile designers": one hand, one thumb, two minutes; thumb reach, largest text and the screen reader from the first artboard.
> The record `docs/design/ds-07-compete-profile-settings.md` says what the designer intended; use it to find frames, but judge the frames.
>
> Check at least: every largest-text and densest frame by eye; every §7.11 MVP row present and reachable; native Android controls (switches, dialogs, time picker, lists) per DS-03; thumb reach; screen-reader order and labels; contrast in light, dark, high contrast; the forced-update takeover; destructive actions (sign out, delete account) confirmed and honest.
>
> Write `docs/design/ds-07-critique-part-b.md`: findings numbered, each with severity (blocker / should-fix / minor), frame id(s), the rule or requirement ID, what you saw, a suggested fix. Blockers only for a failed pass-or-fail rule or requirement. End with what you checked and found sound, and which frames you did NOT look at by eye.

## 2. The critic

Claude Fable 5.2 (`claude-fable-5-2`), a subagent in a fresh context and its own worktree (`agent-aeca682b101bc590a`), 2026-12-15. `design:design-critique` and `design:accessibility-review` are not installed in this environment; the critique was done by hand against `docs/design-standards.md`. Severity follows the brief: **blocker** fails a numbered rule or a requirement as written, **should-fix** is standards §6's major, **minor** is an opinion.

## 3. Findings

| # | Severity | Frames | Rule | What I saw | Suggested fix | Designer's answer |
|---|---|---|---|---|---|---|
| 1 | blocker | 9.1d | 1.3, A11Y-03 | At the largest text the stat label and its value share one line and collide: the "t" of "Current" runs under "12 days" (about 18 px of overlap at 1×); "Best streak" and "21 days" touch. The generator's probe reports 0 issues, so it does not catch this. | Stack the value under the label at the largest text, as the Settings rows do (DS-03 16.5), or give the value its own line when the label wraps. | |
| 2 | blocker | 12.2a–c | 1.6 | The guest state's one primary, "Save your progress", has its centre at about 47% of the screen height: the upper half. | Pin it to the foot of the screen, or put the card under the rows so the button lands in the lower half. | |
| 3 | blocker | 14.4a–c | 4.1 | The Quiet hours dialog is the app's own (two rows and two buttons) and its confirm button reads "OK". `copy.tsv` has no key for it either (4.7). | "Save", or drop the dialog (finding 14). The platform time picker's own "OK" (14.3) is the system's and passes. | |
| 4 | blocker | 18.1, 18.3 (notes) | 3.2 | "An unblocked row closes up (height and opacity, base, gentle)": the animation moves height. Rule 3.2 allows transform and opacity only. | Fade the row out (opacity, `fast`), then move the rows below it up with a transform (`base`, `gentle`); Reduce Motion as written. | |
| 5 | blocker | 14.1, 14.2 | NTF-02 | Three switches (Streak reminders, Challenges, Product news). Spec 1.7's NTF-02 still names five channels and says "Each can be switched on or off in Settings" at MVP. The cut is the plan's q6, a PM ruling that neither the spec nor ADR 0117 records (ADR 0117 covers q1 to q5 only). Standards: the spec wins until amended. | Amend NTF-02 in the fold-in, as §7.11's Privacy row was for q5 ("Friends and Events switches arrive with their features"), or draw the two switches. | |
| 6 | blocker | 14.4, 16.2, 16.3, 19.3 | 1.3 | Four screens (the Quiet hours dialog and three routes: App language, Content languages, Licences) have no largest-text frame. 14.4 is the risky one: "From" and a time chip share a row inside a 280 dp dialog, the layout that already squeezes on 18.1d (finding 11). | One largest-text frame each; at 2× put the time under its label in 14.4. | |
| 7 | blocker | 9.5, 10.2–10.4, 12.1, 12.2, 14.2, 20.1; 18.1 | 1.8 | Branded buttons with no haptic named: Try again (9.5), Close (10.2–10.4), Sign out (12.1), Save your progress (12.2), Open system settings (14.2), Update Octoday (20.1 says "None"). The notes on 12, 17 and 19 say only "The platform's own on switches and sliders", and 12 and 19 have neither. On 18 Unblock, a tertiary button, is given `tap`; DS-03 decision 15 gives `tap` to the primary and `selection` to every other tappable. | Name each: `tap` on the primaries (Try again, Save your progress, Update Octoday), `selection` on the rest, or say "none" with the reason. Pressed states stand by reference to DS-03 decision 17. | |
| 8 | blocker | 9.4a–c | 1.9 | Offline, "See all badges" is gone from the profile, so 10.6 (Badges offline) has no way in, while 9.4's own notes say "Taps: As 9.1; every badge sheet works offline". | Put the link back on 9.4, or say why it is removed and drop 10.6. | |
| 9 | blocker | Board 9 | 1.1 | The slow state is neither drawn nor listed under "States not drawn". 9.3's first-visit load can be slow; part A's board 1 draws it (1.4). | One line in the header ("Slow: as 9.3; after 6 s the error of 9.5"), or a row. | |
| 10 | blocker | Board 17 | 1.1, ONB-09 | No guest state. 11.2 tells a guest the Privacy group holds "Analytics, delete your data" and DS-05 14.2 draws the guest's deletion, but board 17's only row is "Delete account, Delete your account and all your progress". The guest's row, its words and its label are not drawn. | Add 17.3 Guest with the row as a guest reads it, leading to DS-05 14.2. | |
| 11 | should-fix | 18.1d | 1.3, 4.6 | At the largest text Unblock sits beside the date, not under the name as the row's note says, and squeezes "Blocked on December 14" into three lines of about 90 px. Nothing clips, but a longer translation of "Unblock" leaves the date no room. | Put Unblock on its own line under the date, trailing edge. | |
| 12 | should-fix | 14.2a–d | 1.6 (reach), CLAUDE.md thumb reach | "Open system settings" is the state's one way forward, drawn as a secondary button at the top of the screen, the hardest place for a thumb, above three dead switches. | Keep the line at the top; pin the button at the foot as the state's primary. | |
| 13 | should-fix | 14.3a–c | 1.10 | The stand-in shows the platform time picker with an app line inside it ("We remind you only on days you haven't played yet.") and in keyboard-entry mode. The platform dialog takes a title at most, and DS-03 16.6 names the dial. An engineer cannot build this with the native picker. | Move the line to the row's supporting text on 14.1; draw the dial, or say that the mode is the system's. | |
| 14 | should-fix | 14.4a–c, 14.1 | 1.1, 1.9 | A dialog that opens a second dialog (3 taps per end, 5 for both). Turning quiet hours off needs two equal times, which nothing on screen says. The values "8:00 AM, after quiet hours" (14.3 note) and "Off" (14.4 note) are described and not drawn. | Two rows on 14.1 ("Quiet hours start", "Quiet hours end"), each opening the picker, and a switch for quiet hours; draw the two described values. | |
| 15 | should-fix | 20.3b | 1.9, §21.2 | The results screen under a pending update still shows Next quiz, Review answers, Share result and Challenge a friend. The row says the takeover comes "when the results close", but not what each exit does. If Next quiz starts a quiz, a player can chain quizzes on a version that "can't connect to our servers", and the "next safe moment" never comes. | Write the rule on 20.3: every exit from results goes to the takeover (or only Review answers stays), and FE-21 gets it. | |
| 16 | should-fix | 20.1a–d, 20.2 | 1.9 (no dead ends), SAFE-04 | One action and no other way out. A player whose phone cannot take the update (an old Android, or a staged rollout that has not reached them yet, ADR 0104) is stuck with no support contact, though SAFE-04 publishes one in the app. | A tertiary "Contact support" under the line (mail, version filled in), or a ruling that says why not. | |
| 17 | should-fix | 20.1 (notes) | 1.10 | "Android Back does nothing here; a second Back may leave the app". Swallowing the first Back is not the platform's behaviour on a root screen. | Back leaves the app at once; the takeover is there on return. | |
| 18 | should-fix | 19.2a–d | A11Y-01, 4.4 | The Update ID's label reads "6f1c9a2e" while the screen shows the full ID, and carries the gesture hint inside the label ("Double-tap and hold to copy"). Copy is a long press only: no path for Switch Access or a keyboard. | Label "Update ID" plus the full value; a "Copy" accessibility action and a plain tap that copies; the hint as a hint, not label text. | |
| 19 | should-fix | 9.3, 9.5, 12.1, 12.2, 14.3, 14.4, 17, 19 | 1.4 | Note blocks copied between rows contradict the frames. 9.3 and 9.5 say "Nothing announces on open" beside a reading order that announces "Loading your profile" and moves focus to the error heading. 12 and 19 describe switches and dialogs they do not have. 14.3 and 14.4 say the dialog "takes focus on its checked option"; neither has one. | Write each row's focus and announcement for that row (the designer already did this for board 16). | |
| 20 | should-fix | 10.1d, 10.3d | 1.3, DS-03 decision 21 | "7 of 15 earned" is a count set in the capped header (about half the body size at the largest text). Decision 21: a count is never capped, or the capped copy says where it reads uncapped. | Move the count into the content above "Streaks", or add the note. | |
| 21 | should-fix | 9.3b | Spec §5 principle 2 (feedback) | Measured on the frame: the dark skeleton is `#0B0A0E` on `#121116`, 1.05:1. The loading profile reads as an empty screen. It is DS-03 13.7's token, so the fix is DS-03's. | Report to DS-03: a dark skeleton step that can be told from the ground. | |
| 22 | should-fix | Boards 9 to 20 | 4.6 | No board records the 40% check: no note, no pseudo-localized frame. By eye nothing at the default size breaks (list rows, dialogs and tiles wrap, as the largest-text frames show). Three places would: 9.1d (finding 1), 18.1d (finding 11) and 14.4's time rows. | A "Longer strings" line per board saying what wraps, and fix the three. | |
| 23 | should-fix | 13.1d, 13.2d, 13.3, 13.4 | ADR 0115, A11Y-08 | 13.3 shows the row under the ADR 0115 default, but not its dialog: which radio is checked, and how the player sees that Untimed is the default and not their choice. 13.1d and 13.2d show "Standard" at the largest text without saying it is a chosen value. 13.4's "Standard: A clock and the speed bonus" is untrue while the Untimed default holds. | One largest-text frame of the timer dialog under the default; a note on 13.1d; "Standard: the speed bonus, with a clock unless Untimed". | |
| 24 | minor | 10.5 | Persona: new player | A new player's grid shows progress on the 30-day streak ("0 of 30") and none on the 3-day one, the nearest goal. | Show the count on the next badge of each section. | |
| 25 | minor | 10.1a–c, 9.1d, 10.1d | Sibling consistency (§6 checklist) | "14-day streak" sits on one line and "50-day streak" on two in the same grid; at the largest text an earned tile keeps an empty line where a locked tile has its goal. | One wrapping rule; drop the empty line or say "Earned". | |
| 26 | minor | 10.3d | Record §1 | The record says a largest-text sheet is "cut at one screen"; 10.3d draws the 4500 px page with the sheet at its end, so the sheet looks anchored to the end of the content. | Draw it over one screen. | |
| 27 | minor | 12.1 | §6 checklist (same component, same job) | Email and Google are text rows that look exactly like the tappable Username and Avatar rows. | Set the value at the trailing edge, as About's Version and Build do (19.2). | |
| 28 | minor | 11, 18 | GLOSSARY ("player") | The screen is "Blocked users"; its summary, footer and empty state say "players". | One word on screen; §7.11's group name can stay in the docs. | |
| 29 | minor | 13.3, 20.3 | Record §1 | Frame letters change meaning: 13.3c is largest text and 13.3d high contrast; 20.3a to c are a quiz in light, results in dark, a quiz in high contrast. | Say so in the row titles or reorder. | |

Counts: 10 blockers, 13 should-fix, 6 minor.

## 4. Verdict per rule, per board

P pass, F fail (finding), n/a. "P (n)" passes with a should-fix.

| Rule | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 | 20 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1.1 States | F (9) | P | P | P | P (23) | P (14) | P | P | F (10) | P | P | P |
| 1.2 Themes | P | P | P | P | P | P | P | P | P | P | P | P (29) |
| 1.3 Largest text | F (1) | P (20) | P | P | P | F (6) | P | F (6) | P | P (11) | F (6) | P |
| 1.4 Screen reader | P (19) | P | P | P (19) | P | P (19) | P | P | P (19) | P | P (18, 19) | P |
| 1.5 Reduce Motion | P | P | P | P | P | P | P | P | P | P | P | P |
| 1.6 Touch and reach | P | P | n/a: no primary | F (2) | n/a | P (12) | n/a | n/a | n/a | P | n/a | P |
| 1.7 One primary | P | P | P | P | P | P | P | P | P | P | P | P |
| 1.8 Feedback | F (7) | F (7) | P | F (7) | P | F (7) | P | P | P (7: notes) | F (7) | P (7: notes) | F (7) |
| 1.9 Flow | F (8) | P | P | P | P | P (14) | P | P | P | P | P | P (15, 16) |
| 1.10 Native chrome | P | P | P | P | P | P (13) | P | P | P | P | P | P (17) |
| 1.11 Tokens, components | P | P | P | P | P | P | P | P | P | P (7) | P | P |
| 1.12 Real copy | P | P | P | P | P | F (3) | P | P | P | P | P | P |
| 1.13 §2 targets | F (1) | P | P | P | P | P | P | P | P | P | P (18) | P |
| 1.14 Indexed | n/a: `screens.md` is DS-09's | | | | | | | | | | | |
| 3.1 Four parts | P | P | P | P | P | P | P | P | P | P | P | P |
| 3.2 Transform, opacity | P | P | P | P | P | P | P | P | P | F (4) | P | P |
| 3.3 to 3.7 | P | P | P | P | P | P | P | P | P | P | P | P |
| 4.1 Verbs | P | P | P | P | P | F (3) | P | P | P | P | P | P |
| 4.2, 4.3 Honest, errors | P | P | P | P | P | P | P | P | P | P | P | P |
| 4.4 Labels | P | P | P | P | P | P | P | P | P | P | P (18) | P |
| 4.5 Count and date forms | P | P | P | n/a | P | P | n/a | n/a | n/a | P | n/a | n/a |
| 4.6 40% longer | F (1) | P (22) | P (22) | P (22) | P (22) | P (6, 22) | P (22) | P (22) | P (22) | P (11) | P (22) | P (22) |
| 4.7 Keys | n/a: handoff (DS-11); "OK" on 14.4 has none (3) | | | | | | | | | | | |
| 4.8 Voice | not judged: DS-01's direction is outside the brief | | | | | | | | | | | |
| §5 New token or component | P: none added; the stat rows, the quiet-hours dialog and the notice card on 14.2 are layouts of existing parts | | | | | | | | | | | |

3.1 passes on the Settings boards by reference: the motion is the platform's (switch, dialog, screen transition), as DS-03 16.5 and 16.6 write it, with no app token to name.

## 5. The checklist (standards §6)

| Line | Verdict |
|---|---|
| Five seconds: what it is for, what to do next | Pass on all twelve. 16.3 (one dimmed checkbox) is thin, but q8 rules it. |
| The primary is the most prominent | Pass where there is one (9.5, 12.2, 20.1). Fails on 14.2: the one way forward is a secondary at the top (12). |
| Matches its siblings | Pass, with 25, 27 and 28. The Settings screens share one row, switch, dialog and footer. |
| Each persona can finish the task | Fails for the large-text and screen-reader player on 9.1d (1), 19.2 (18) and 18.1d (11). |
| Three-minute session untouched | Pass: none of these screens is on the daily path; 20.3 waits for the quiz and its results. |
| No happy-path-only state | Fails on 20.1 (16: no way forward if the update is not available) and 9.4 (8). |

## 6. Checked and found sound

- **§7.11, MVP set complete and reachable.** Account (username, avatar, email, linked sign-in, sign out: 12.1), Play (default mode, timer with four options, auto-advance off: 13.1, 13.2, 13.4), Notifications (switches, quiet hours, reminder time: 14.1; but see 5), Accessibility (all four: 15.1), Sound and haptics (effects, music, volume, haptics: 15.2), Language (app, content: 16), Privacy (analytics consent, delete account: 17), Blocked users (list, unblock: 18), Help (FAQ, contact, guidelines, report: 19.1), About (version, build, update ID, licences, terms, privacy policy: 19.2). Every group is one tap from 11.1, which is one tap from the profile's gear. V1 rows (profile visibility, data export, Subscription) are absent, as ruled. Play carries one extra row, Daily goal, which leads to DS-04 board 6.
- **PRF-01**: avatar, username, level, current and best streak, quizzes played, accuracy, badges, all on 9.1; real zeros and "no answers yet" on 9.2. **BDG-01**: 15 badges in the four kinds; "A draw doesn't count" on both challenge badges (ADR 0117).
- **A11Y-08, D13, ADR 0115**: Untimed, ×1.5 and ×2 are offered; the D13 line is in the footer and the dialog and is true to the rule; 13.3 shows the Untimed default and how to change it. **A11Y-12**: all three switches plus the Reduce motion override; the high-contrast frame shows the theme on.
- **NTF-03, NTF-04**: once a day, only if not played; quiet hours 10:00 PM to 8:00 AM; the footer covers travel and daylight saving. **L10N-03**: device language with an override. **PRIV-04**: the switch, what is collected, the default where consent is required. **PRIV-09**: guidelines (19.1), terms and privacy policy (19.2, 17.1), in the in-app browser (19.4). **SAFE-04**: the address is shown, not only linked. **SOC-03, SAFE-02**: list, Unblock, Undo, offline.
- **Destructive actions.** Sign out is a secondary button set apart from the rows and confirmed by DS-05 13's sheet; a guest gets no Sign out, with the reason. Delete account is named in words as well as the error colour, says "all your progress", and leads to DS-05 14's consequences screen and alert. Unblock has Undo instead of an alert, which fits an action that is easy to reverse.
- **Native Android.** Material switches with the check on the on thumb, list items with no chevrons, single-choice dialogs that apply on choice with Cancel only, radio and checkbox lists, the sheet with its handle, the toast. No iOS dress.
- **Forced update.** No header, tab bar or dismiss; one primary at the foot; honest copy with no blame or version numbers; offline it shows from the last config with the button live; the cross-fade has its Reduce Motion version. Open: 15, 16, 17.
- **Contrast**, sampled from the rendered frames in light, dark and high contrast: secondary text 6.95:1 light and 7.88:1 dark; Delete account 7.24:1 light, 8.97:1 dark, 10.07:1 high contrast; the badge count on a tile 6.16:1 and 6.93:1; the notice on 14.2 14.4:1; the off switch's outline 4.16:1 light and 4.74:1 dark; the slider's inactive track 4.16:1 and 4.52:1. Disabled switches (14.2) are exempt. Only the dark skeleton is weak (21).
- **Largest text** elsewhere: 10.1d, 10.3d, 11.1d, 12.1d, 13.1d, 13.2d, 13.3c, 14.1d, 14.2d, 15.1d, 15.2d, 16.1d, 17.1d, 19.1d, 19.2d and 20.1d wrap without clipping; switches and the slider move under their labels (DS-03 16.5); the timer dialog fits one screen with Cancel in view; the update ID wraps in full.
- **Screen reader.** 125 distinct labels read: none carries a role word or " · "; switch rows read name, line and state as one item; badge tiles read name, state, count and goal as one button; decorative art is hidden; the reading order on each light frame matches its discs.
- **One primary** at most on every state; **Reduce Motion** written on every row.

## 7. Not looked at by eye, and not verified

- Every one of the 141 frames was looked at, at 0.5 to 0.6 scale; only 9.1d was also read at 1×. Finer faults (a 1 to 2 px misalignment, a hairline) can have been missed.
- Board 16's frames were viewed from the top to about 700 dp; the rest of each frame is empty ground in the build and was not viewed.
- 10.5 and 10.6 were viewed at 0.48 scale only.
- Not measured by me: target sizes (A11Y-07). The frames show 48 dp switches and 56 to 72 dp rows, but Unblock, the gear, the time chips and the sheet handle were not measured in the DOM; the designer's audit is the only evidence.
- Not checked: the iPhone layouts (the notes describe them; no frame), the canvas copy of the boards against this build, `copy.tsv` beyond the "OK" lookup, 4.8 (voice), and anything only a device shows (TalkBack order, the real time picker, Custom Tab, the Play Store page).

## 8. Response (designer, fix round 1, part B)

Every finding is fixed or answered on `design/DS-07-compete-profile-settings`; boards 1 to 20 rebuilt, `states.mjs --check` passes, both probes find 0 issues on all 33 files, every file is under 8000 px.

1. Fixed: at the largest text a stat's value takes its own line under its label (9.1d; `stat` in `g-settings.mjs`).
2. Fixed: Save your progress is pinned at the foot, 811 to 867 of 915 dp (12.2a–c).
3. Fixed: the quiet-hours dialog confirms with Save, key `settings.notifications.save` (14.4a–d); the platform picker keeps its own OK (14.3).
4. Fixed: the row fades out (opacity, fast), then the rows below move up by transform (base, gentle); Reduce Motion swaps at once (18.1, 18.3 notes).
5. Fixed by the PM's q6 ruling: spec 1.7's NTF-02 now names three MVP channels, Friends (V1) and Events (V2) arrive with their features; recorded in ADR 0117's consequences and spec Appendix D, version 1.7 (14.1, 14.2 unchanged).
6. Fixed: largest-text frames 14.4d (each time under its label), 16.2d, 16.3d, 19.3d.
7. Fixed: haptics named on every board. `tap` on Try again (9.5), Save your progress (12.2), Open system settings (14.2), Update Octoday (20.1, 20.2, 20.4); `selection` on Close (10.2–10.4), Sign out (12.1), Unblock and Undo (18.1, 18.3), Contact support (20.x) and every other row; the shared Settings note now says so (11 to 19).
8. Fixed: See all badges stays on the offline profile, the way into 10.6 (9.4a–c).
9. Fixed: board 9's header lists the slow state ("as 9.3; after 6 s with nothing cached, 9.5's error").
10. Fixed: 17.3 Guest, "Your progress" with Delete your data, leading to DS-05 14.2 (17.3a–c).
11. Fixed: Unblock takes its own line under the date at the trailing edge (18.1d).
12. Fixed: Open system settings is the pinned primary at the foot; the line stays at the top (14.2a–d).
13. Fixed: the picker carries only its title; the notes say it opens on its dial and the keyboard mode drawn is the system's choice (14.3a–c).
14. Fixed in part: Quiet hours has its own switch (14.1, 14.5), so off needs no equal times; the described values are drawn (14.5 off, 14.6 "11:00 PM, sent at 8:00 AM after quiet hours"). ~~Answered: the dialog stays by the PM's ruling (finding 3); quiet hours are set once, and it keeps both ends together (4 taps for one end, 6 for both, written on 14.1; 14.4 counts the 3 and 5 inside the dialog).~~ Correction (fix round 2): no PM ruling kept the dialog. It is removed: From and To are rows on 14.1, each opening the platform picker (14.4); see `ds-07-critique-round-2-part-b.md`, Response. New states 14.5, 17.3 and 20.4 are neither a default nor a densest state, so they have no largest-text frame (1.3); 14.6, with the longest row line, has one (14.6d).
15. Fixed: while an update is pending every exit from the results goes to the takeover; Review answers and Share result stay (20.3 desc; record §7 FE-21).
16. Fixed: Contact support, pinned above Update Octoday, opens mail to the support address with version and update ID (20.1a–d, 20.2).
17. Fixed: Back leaves the app at once; the takeover is there on return, stated in the notes and drawn as 20.4a–c.
18. Fixed: Update ID is a button labelled with the full ID, a tap copies, a Copy accessibility action, "Double-tap to copy" as the hint; the footer says "Tap it to copy it" (19.2a–d).
19. Fixed: focus written per row on 9.3, 9.5, 14.3, 14.4, 14.5, 19.2; the shared Settings notes now say "where the screen has them" for switches, dialogs and their motion (12, 17, 19).
20. Fixed: "7 of 15 earned" moved from the capped header into the content above Streaks (10.1d, 10.3d, 10.5, 10.6).
21. Answered: DS-03 13.7's token, out of DS-07's scope; added to the record §7 as a DS-03 open point (9.3b unchanged).
22. Fixed: a "Longer strings" note on every board, 9 to 20 (Settings boards through the shared note, with board-specific lines on 9, 10, 14, 16, 18, 20); its three places are fixed by 1, 11 and 6.
23. Fixed: 13.5a–d draws the timer dialog under the ADR 0115 default (Untimed checked, the line says it is the default); 13.1 and 13.2 say 13.1d and 13.2d show a chosen Standard; 13.4's Standard reads "The timer you set, and the speed bonus".
24. Fixed: the new player's grid counts the nearest goal of each track: 3-day streak 0 of 3, each topic 0 of 50, Five wins 0 of 5 (10.5a–c).
25. Fixed in part: an earned tile at the largest text keeps no empty line (no minimum height there; 9.1d, 10.1d). Answered: names wrap by width, as each language will break them; the tiles in a row share the tallest's height (10.1a–c).
26. Fixed: 10.3d is cut at one screen with the sheet over it.
27. Fixed: Email and Google carry their value at the trailing edge, as About's Version does; at the largest text the value sits under the label (12.1a–d).
28. Fixed: the screen, the board title and Settings' row read "Blocked players" (11.1, 11.2, 18.1–18.4); §7.11's group name stays in the docs, and the file name keeps "blocked-users" so the canvas file stays put.
29. Fixed: 13.3 and 13.5 titles name each frame (a light, b dark at the default size, c largest text, d high contrast); 20.3's title names a quiz light, results dark, a quiz high contrast.
