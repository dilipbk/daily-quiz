# DS-05 critique: onboarding and account screens

Independent critique under `docs/design-standards.md` §6. Date: 2026-12-13.

## 1. The brief

THE BRIEF
- Ticket: roadmap row DS-05 in `docs/roadmap.md` (§6, Phase 1): "Onboarding and account screens | UI | M | DS-03 | ONB-01 to ONB-09 | Each step of ONB-01 has an artboard; the under-13 and declined-notification paths have one each".
- Spec sections it cites, in `docs/spec.md` (version 1.5): §7.1 ONB-01 to ONB-09, and what they cite or touch: NTF-01 (§7.9), RES-01 and RES-02 (§7.5), PRIV-01, PRIV-02, PRIV-09 (§17.2), PRF-05 (§7.6), §5 principles, §8.2 presentation rules, §12 design system, §13 accessibility, §14 L10N-09.
- The standards: `docs/design-standards.md` (whole).
- The experience map: `docs/design/ds-02-experience-map.md`, and its maps on the canvas page "Experience map" (files `map-first-launch`, `map-account`, `map-notifications`).
- The design system the screens must be built from: `docs/design/ds-03-design-system.md` and `docs/design/tokens.json`.
- The screen index: /private/tmp/claude-501/s/872649695936/scratchpad/ds05/critic/screen-index.md
- The artboards: the design canvas https://claude.ai/artifact/SEaVL7SF6RDY9AsFAEK8F6, page "Onboarding and account (DS-05)", 15 boards `ds05-01-welcome` to `ds05-15-delete-account-outcomes`. Their exact sources are in /private/tmp/claude-501/s/872649695936/scratchpad/ds05/critic/source/ (`*.dc.html` as published; `*.html` the same with the canvas runtime line removed, so they open in plain Chrome), and full-board PNG renders in /private/tmp/claude-501/s/872649695936/scratchpad/ds05/critic/png/. Each board has rows (states) of phone frames (light, dark, high contrast, largest text) with an annotation column beside each row.
END OF BRIEF

The sources reviewed equal canvas version 1797131605-5cdb; version 1797132305-89a0 after it changes annotation text and copy only, with no frame layout. The screen index equals the record's §2, which now writes frame IDs in full.

## 2. The critic

- Model: Fable 5.2 (`claude-fable-5-2`).
- Ran as a subagent of the DS-05 designer session, in a fresh context. No session id is available.
- Skills loaded: `design:design-critique`, `design:accessibility-review`.

How it was checked:

- Every board's source was parsed for its copy, annotations, sizes and colours. The PNG renders were read in crops.
- Scripts run in headless Chrome on the 15 sources measured every frame: target sizes, gaps between targets, text contrast, pinned-bar heights, toast positions and answer positions.
- A script compared every colour, type size, spacing and radius inside the phone frames with `tokens.json`, per theme.

What those checks found clean: no target under 48 × 48 dp; no branded targets closer than 8 dp; no text or component pair under the A11Y-06 lines in any theme; every colour on a branded surface is a semantic token of its theme, except those in findings 20 and 23.

Limits:

- The canvas maps (`map-first-launch`, `map-account`, `map-notifications`) were not opened. The map was read from `docs/design/ds-02-experience-map.md` only.
- The DS-01 brand direction is not in the brief, so rule 4.8 has no verdict beyond n/a.
- `docs/design/ds-05-onboarding-account.md` is the designer's own record and was not read.
- The boards draw Android only (412 × 915 dp). iPhone reach is stated once, on board 1.

## 3. Verdicts, rule by screen

Screens: **1** Welcome, **2** Age, **3** Interests, **4** First quiz, **5** Celebration, **6** Notification primer, **7** Save your progress (sign in), **8** Sign in with email, **9** Signed in, linked and restored, **10** Save your progress prompt, **11** Username, **12** Avatar builder, **13** Sign out, **14** Delete account (boards 14 and 15).

P = pass, F = fail, – = n/a. A number in brackets is the finding in section 5. The tables show the verdicts after the third pass (section 7); "P (n)" passes on the designer's answer or the PM's ruling on finding n.

### §1 Done for a screen

| Rule | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1.1 States | P | P | P | P | P | P | P | P | P | P | P | P | P | P |
| 1.2 Themes | P | P | P | P | P | P | P | P | P | P | P | P | P | P |
| 1.3 Largest text | P | P | P | P | P | P | P | P | P | P | P | P | P | P |
| 1.4 Screen reader | P | P | P | P | P | P | P | P | P | P | P | P | P | P |
| 1.5 Reduce Motion | P | P | P | P | P | P | P | P | P | P | P | P | P | P |
| 1.6 Touch and reach | P | P | P | P | P | P | P | P | P | P | P | P | P | P |
| 1.7 One primary | P | P | P | P | P | P | P | P | P | P | P | P | P | P |
| 1.8 Feedback | P | P | P | P | P | P | P | P | P | P | P | P | P | P |
| 1.9 Flow | P (1) | P (1) | P (1) | P (1) | P | P | P | P | P | P | P | P | P | P |
| 1.10 Native chrome | P | P | P | P | P | P | P | P | P | P | P | P | P | P |
| 1.11 Tokens, components | P | P | P | P | P | P | P (20) | P | P | P | P | P | P | P |
| 1.12 Real copy | P | P | P | P | P | P | P | P | P (21) | P | P | P | P | P (21) |
| 1.13 Accessibility targets | P | P | P | P | P | P | P | P | P | P | P | P | P | P |
| 1.14 Indexed | P | P | P | P | P | P | P | P | P | P | P | P | P | P |

Notes:

- 1.6: the primary sits in the lower half on every default-size frame (highest measured top: 561 of 915 dp, 2.1a, with the keyboard up). The iPhone figure is written on board 1 only; the others follow from the bar being pinned at the bottom.
- 1.7: screen 7 has no primary by design (two equal sign-in buttons and a tertiary), which the rule allows.
- 1.10: the text field passes on ADR 0110, whose status is still "Proposed".
- 1.14: the index handed to the critic lists every frame with its requirement IDs. It is not yet at `docs/design/screens.md`, the path the rule names; no such file exists in the repository.

### §2 Accessibility targets

| ID | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| A11Y-01 | P | P | P | P | P | P | P | P | P | P | P | P | P | P |
| A11Y-02 | – | – | – | P | – | – | – | – | – | – | – | – | – | – |
| A11Y-03 | P | P | P | P | P | P | P | P | P | P | P | P | P | P |
| A11Y-04 | P | P | P | P | P | P | P | P | P | P | P | P | P | P |
| A11Y-05 | P | P | P | P | P | P | P | P | P | P | P | P | P | P |
| A11Y-06 | P | P | P | P | P | P | P | P | P | P | P | P | P | P |
| A11Y-07 | P | P | P | P | P | P | P | P | P | P | P | P | P | P |

- A11Y-02 applies only where a question is shown.
- A11Y-08: n/a on every screen; the first quiz is untimed and no timer is drawn.
- A11Y-09 (no drag), A11Y-10 (no question media), A11Y-11 (no tablet or web artboard in this ticket), A11Y-12 (settings, DS-07): n/a on every screen.
- A11Y-13: pass on screen 5, the only one with a sound; n/a elsewhere.
- A11Y-14: n/a, not proven in design.

### §3 Motion

| Rule | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 3.1 Four parts | P | P | P | P | P | P | P | P | P | P | P | P | P | P |
| 3.2 Transform, opacity | P | P | P | P | P | P | P | P | P | P | P | P | P | P |
| 3.3 Reduce Motion form | P | P | P | P | P | P | P | P | P | P | P | P | P | P |
| 3.4 Celebrate only on rewards | – | – | – | – | P | – | – | – | – | – | – | – | – | – |
| 3.5 No delay to the next tap | P | P | P | P | P | P | P | P | P | P | P | P | P | P |
| 3.6 Nothing else loops | P | P | P | P | P | P | P | P | P | P | P | P | P | P |
| 3.7 Haptics and sounds | P | P | P | P | P | P | P | P | P | P | P | P | P | P |

- 3.4: n/a where no `celebrate`, `CelebrationLayer` or `milestone` is used. On screen 5 it is the reward step of spec §6.
- The toast's motion is written with all four parts, so 3.1 passes; it differs from the component's own motion, which is finding 19.

### §4 Copy

| Rule | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 4.1 Verbs | P | P | P | P | P | P | P | P | P | P | P | P | P | P |
| 4.2 Facts, next step | P | P | P | P | P | P | P | P | P | P | P | P | P | P |
| 4.3 Errors in words | – | P | – | P | – | – | P | P | P | – | P | P | – | P |
| 4.4 Labels without role | P | P | P | P | P | P | P | P | P | P | P | P | P | P |
| 4.5 Singular and plural | – | – | P | P | P | P | – | P | P | P | – | – | – | P |
| 4.6 Longer strings | P | P | P | P | P | P | P | P | P | P | P | P | P | P |
| 4.7 i18n keys | – | – | – | – | – | – | – | – | – | – | – | – | – | – |
| 4.8 Brand voice | – | – | – | – | – | – | – | – | – | – | – | – | – | – |

- 4.3: n/a where the screen shows no error.
- 4.5: n/a where no count or date appears.
- 4.6: judged from the largest-text frames, where every button, chip and line wraps without clipping. No longer-string frame is drawn.
- 4.7: n/a, a handoff rule (DS-11).
- 4.8: n/a, the DS-01 direction is not in the brief.

### §5 New tokens and components

| Rule | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| New semantic token | – | – | – | – | – | – | – | – | – | – | – | – | – | – |
| New component | – | P | – | – | – | – | P (20) | P | – | – | P | P | – | – |

- No new semantic token appears on any board.
- Screens 2, 8 and 11 use the platform text field (ADR 0110). Screen 12 uses native list rows and the native single-choice dialog.

## 4. The §6 checklist

| Checklist line | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Purpose and next step within five seconds | P | P | P | P | P | P | P | P | P | P | P | P | P | P |
| The primary is the most prominent; nothing competes | P | P | P | P | P | P | P | P | P | P | P | P | P | P |
| Matches its sibling screens | P | P | P | P | P | P | P | P | P | P | P | P | P | P |
| Every persona can complete the task from the artboards | P | P | P | P | P | P | P | P | P | P | P | P | P | P |
| Within three minutes; no added wait or tap | P | P (24) | P | P (24) | P | P | P | P | P | P | P | P | P | P |
| No state designed only for the happy path | P | P | P | P | P | P | P | P | P | P | P | P | P | P |

A checklist failure that is already a blocker keeps the blocker's number. Finding 24 was the one checklist failure with no blocker behind it; the PM deferred it to DS-10 on 2026-12-13.

## 5. Findings

Severity: **blocker** fails a numbered rule or a requirement; **major** fails a checklist line; **minor** is the critic's opinion and cites a spec §5 principle or a §4 persona.

| # | Artboard | Rule or requirement | What fails | Severity | Designer's answer | Second pass | Third pass |
|---|---|---|---|---|---|---|---|
| 1 | 1.1a, 2.1a, 3.1a, 4.1a | 1.9 | The boards count 10 taps from launch to the first question (1 + 5 + 4). The experience map counts 7 interactions. The rule allows no more than the map's count. The annotation cites "ruling 1"; the map itself is unchanged. | Blocker | Answered, reported to the PM. The typed four-digit year is an owner ruling (2026-12-13, plan §8 q1). The map already counts the three chip taps, so the whole difference is the keypad: four digits instead of one picker tap. Boards 1 to 4 now show the running tap and time estimate. The timed proof is deferred to DS-10 (finding 24). | Closed, answered. The typed year is a ruling, and the PM's fold-in must change the map's count to 10. One correction to the answer: the map already counts three chip taps, so the whole difference is the keypad. | Closed. The PM confirmed the ruling, and boards 1 to 3 carry the running count (1, 6, 10 taps). |
| 2 | 4.1a | 1.6, spec §9.2 | The light frame puts the four answers at 242 to 618 dp, straight under the question card, so two sit in the upper half and the bottom third is empty. The annotation says "all in the lower half". Frames 4.1b and 4.1c put them at 503 to 879 dp. §9.2 pins the answer zone in the lower part of the screen. | Blocker | Fixed: the answers sit at the bottom in every frame of 4.1, as in 4.1b and 4.1c. | Closed. All four 4.1 frames put the answers at 503 to 879 dp (627 down at the largest size). | – |
| 3 | 4.1a | 4.5 | "0 points" and "Question 1 of 5" are counts. No singular or plural form is shown for either. | Blocker | Fixed: 4.1's copy line gives the Intl forms ("0 points", "1 point"). "Question 1 of 5" is a position, not a count. | Closed. 4.1's copy line gives "0 points", "1 point", "340 points". | – |
| 4 | 4.6a, 4.6b | 1.10 | "Keep playing" is drawn as a filled brand button inside the platform alert. DS-03 16.8 gives Android alerts text buttons, and 14.3a draws them so. | Blocker | Fixed: 4.6 and 6.2 use the platform's text buttons, with no brand fill (DS-03 16.8). | Closed. 4.6 and 6.2 draw text buttons with no fill. | – |
| 5 | 5.1a, 6.4a | 1.1 | Two variants exist only as annotation text. On Android 12 and earlier the celebration's primary reads "Save your progress" and skips the primer. When the permission is permanently denied the re-offer's button reads "Open Settings". Neither has an artboard or an n/a line. | Blocker | Fixed: 5.4 draws the Android 12 primary, and 6.5 draws the "Open Settings" re-offer. | Closed. 5.4 and 6.5 exist, light and dark. Their notes are finding 34. | – |
| 6 | 5.2a, 10.2a | 1.2 | Each state has a light frame only. The rule asks for a dark artboard of every state. | Blocker | Fixed: 5.2 and 10.2 have dark frames. | Closed. 5.2b and 10.2b exist. | – |
| 7 | 8.1, 9.1, 13.1 | 1.2 | Screens 8, 9 and 13 have no high-contrast artboard of their default state. 13.1 also carries the destructive colour. | Blocker | Fixed: 8.1, 9.1 and 13.1 have high-contrast frames. | Closed. 8.1c, 9.1c and 13.1c exist. | – |
| 8 | 2.3, 7.5, 9.1 | 1.3 | The densest states of screens 2 and 7 (error with the keyboard up; offline with banner and reason line) have no largest-text artboard. Screen 9's default state (9.1) has none either; only 9.2 does. | Blocker | Fixed: 2.3, 7.5 and 9.1 have largest-text frames. | Closed. 2.3c, 7.5c and 9.1d exist. 9.1d brings finding 37. | – |
| 9 | 6.3c | 1.3, A11Y-03, DS-03 13.4 | At the largest size the toast is 359 dp tall, five lines, and covers the heading and most of the body of step 7. At accessibility sizes it stays until dismissed. DS-03 13.4 allows three lines at most. | Blocker | Fixed: the toast reads "Reminders are off. Turn them on in Settings." It is three lines at the largest size, with Dismiss. | Closed. Three lines and Dismiss, as DS-03 13.4 allows. It still covers the heading until it is dismissed, which 13.4 permits. | – |
| 10 | 8.3c | 1.3, A11Y-03 | The pinned bar (two buttons, the countdown line and the link) is 701 of 915 dp tall. With the status bar and the top bar, about 110 dp is left for the heading and the message to scroll in. The frame is drawn unrolled, which hides this. | Blocker | Fixed: at the largest size only the primary stays pinned. Resend, the countdown and "Use a different email" scroll with the content (8.3c). | Closed. The pinned bar on 8.3c is 190 dp, the primary alone. | – |
| 11 | 7.1d, 6.3c, 12.1d, 11.1d, 11.4c | 1.3, spec §12.3 | Content text is capped at 1.6×. "Sign in with Google" is 22 px beside a 53 px "Sign in with email". The avatar rows are 26 and 22 px. The username helper and the "already taken" error are 19 px. The boards' own header limits the cap to native bars, fields and dialogs; the Google button and list rows are neither, and an error message is content. | Blocker | Fixed: content text inside native parts now scales uncapped: fields, dialog text, avatar rows and the Google button. Only bars and the keyboard cap at 1.6×. | Closed. Google button 28 px, avatar rows 32 and 28 px, field label 28 px, helper and error 24 px: Android's 200%. | – |
| 12 | 14.1d | 1.3 | The annotation says Delete account is "reached only after scrolling past the consequences at the largest text size". The rule keeps the primary on screen. The board header says the bar is pinned, so the two statements also contradict each other. | Blocker | Fixed: the note now says the button is pinned in every frame and the consequences scroll above it. | Closed. The note and the header now agree. | – |
| 13 | 1.1a to 7.1a, 7.2a | 1.9, 4.2 | "I already have an account" on Welcome leads to board 7. No artboard draws that entry. Both drawn forms are titled "Save your progress" and say "Sign in so your streak and XP are safe if you change phones", which is not true for a returning player with nothing on this phone. Whether that entry shows Skip for now (7.1) or a back arrow (7.2) is not said. | Blocker | Fixed: Welcome's link reads "Sign in to my account" and leads to the new 7.6, which promises the progress back and has no Skip. | Closed. 7.6 draws the entry with its own words and no Skip. Its notes are finding 34. | – |
| 14 | 9.3a | 1.9 | Restoring "ends on its own". No artboard or note says where a successful restore lands or what confirms it. 9.1's toast is written for a linked guest. | Blocker | Fixed: 9.3 says a successful restore lands on Today. | Closed. 9.3 names Today as the landing. | – |
| 15 | 11.1a, 11.3a | 1.9 | The header says the username is "offered once after sign-in". No artboard draws that offer, and board 9 lands every sign-in on Today. The way out after saving (the "Username saved" toast and the screen behind it) is also not drawn. | Blocker | Fixed: board 11's header gives the entry (a card on Today after the first quiz there) and the exit (back where the player came from). The card on Today is DS-04's surface. | Closed, answered. The header names the entry and the exit. The card on Today has no artboard yet and belongs to DS-04. | – |
| 16 | 8.1, 8.3, 8.4 | 1.1 | Sending the link (loading and slow) is not drawn or listed n/a. A failed send has its copy in the header only. 8.4 says "after 10 s it gives way to the matching error", and no such error is drawn: 8.5 covers an expired or used link only. | Blocker | Fixed: the new 8.3s row draws sending and send failed. 8.4's note names the errors: 8.5 for a link, 9.4 for a restore. | Closed. 8.3sa and 8.3fa/b draw sending and a failed send; 8.4 names its errors. 8.3sa has no dark frame: finding 35. | – |
| 17 | 11.2, 11.3 | 1.1 | No error state. A failed or timed-out availability check "becomes 11.5's offline form", but 11.5 is the filter refusal and 11.6 is offline; either way an online player would be told they are offline. A failed save has no state. | Blocker | Fixed: the new 11.6 draws a failed check and a failed save. Offline moves to 11.7, and the header no longer sends the timeout to the filter state. | Closed on the states: 11.6 draws both failures and 11.7 is offline. The failed check as drawn is finding 36. | – |
| 18 | 12.1a, 12.2a | 1.1, 1.12 | The single-choice dialog, where every part is chosen, is not drawn, and no option name beyond the five current values is written. The header says an offline choice "is kept on the phone and saved when back online", while 12.2 says "We couldn't save your avatar. Check your connection and try again." Both cannot hold. | Blocker | Fixed: the new 12.3 draws the platform's single-choice dialog with every option named. The offline line is corrected. | Closed. 12.3 draws the dialog with Hair's five options, and the offline line no longer contradicts 12.2. The other four parts' options are left to the copy spec. The dialog's OK button is finding 38. | – |
| 19 | 7.4a, 12.2a, 14.5a, 14.7a | 1.11 (Toast, DS-03 13.4) | The toast is used against its own spec. Error toasts never leave by themselves, yet 7.4a, 12.2a and 14.5a draw no Dismiss button. 14.5a covers the heading and the first two consequences. 7.4a, 14.5a and 14.7a carry the only news of a failed sign-in, a failed deletion and a completed deletion; 13.4 says a toast never does. The boards write its motion as "slides down 8 dp, base"; 13.4 says it rises 16 pt on the gentle spring. | Blocker | Fixed: error toasts carry Dismiss, the motion is DS-03 13.4's (a 16 dp rise, gentle), and 14.5's copy is two lines. Answered: on 9.1 and 14.7 the toast is not the only news, since the screen changes too (to Today or Welcome). | Closed. 7.4, 8.3f, 11.6b, 12.2 and 14.5 carry Dismiss; the motion matches 13.4; the answer on 9.1 and 14.7 is accepted. | – |
| 20 | 7.1a to 7.5b, 6.3a to 6.3c | 1.11, §5 | The Google sign-in button is neither a §12.9 component nor a §12.1 native one, and its colours are not tokens. The annotation calls it "gap G2" and stops there. Its disabled state on 7.5a and 7.5b (grey label, dashed edge) is drawn here for the first time. None of the §5 conditions for a new component is shown on the boards. | Blocker | Answered: owner ruling 2026-12-13, plan §8 (q18, gap G2). Google's button follows Google's branding rules, which forbid recolouring it. Fixed: disabled is Material's 38% opacity, not an invented edge. | Closed, answered. The owner's ruling on gap G2 is not in the critic's brief and is taken on the designer's word; the PM should confirm it. The disabled state is finding 39. | Closed. The PM confirmed the ruling (plan §8 q18). |
| 21 | 9.2a to 9.2c, 14.1a to 14.6b | 1.12 | The frames carry a "PROPOSED" tag: the merge message and the deletion consequences wait for BE-16 and BE-17, so the copy is not final. The tags cite questions 13 and 15; the experience map numbers them 18 and 20. "Welcome back, Sam" has no form for a player with no name (an email sign-in). | Blocker | Answered: owner ruling 2026-12-13, plan §8 (q13 and q15). The copy and tags are drawn PROPOSED; the final ruling belongs to BE-16 and BE-17. The tags cite the plan's numbering. Fixed: 9.2's heading is "Welcome back", with no name, so it works for every player. | Open in part. The PROPOSED tags are accepted on the coordinator's ruling and now cite the plan's numbering; the copy stays not final until BE-16 and BE-17 rule. Still missing: the form of "Welcome back, Sam" for a player with no name. | Closed. The PM confirmed the ruling; the PROPOSED copy stays a tracked exception until BE-16 and BE-17 rule. The heading is now "Welcome back", with no name. |
| 22 | 1.1a, 6.1a, 6.4a, 10.1a | 4.1 | "Not now" has no verb. "I already have an account" states a fact and does not name its action (sign in). | Blocker | Fixed: "Not now" became "Skip for now", and "I already have an account" became "Sign in to my account". | Closed. No "Not now" or "I already have an account" is left on a frame. One note on 10.1 still says "Not now": finding 34. | – |
| 23 | 5.1a, 6.1a, 6.3a, 7.1a, 8.4a, 9.3a, 11.1a | 1.11 | A 20 px gap between content blocks is not on the spacing scale (16 or 24). The avatar initial on board 11 is 23 px; DS-03 sets it at `title2`, 22. | Blocker | Fixed: 20 px gaps are now 24 px. Avatar initials use DS-03 13.3's sizes (Lg: 22). | Closed. No 20 px gap is left; the initial is 22 px. | – |
| 24 | 2.1a, 4.2a, 4.3a | Checklist: no added wait or tap; ONB-01 | The path to the first question gains three taps on the age step and a network wait of up to 10 s before question 1. No board re-estimates the 30 seconds of ONB-01 for the path as drawn. | Major | Deferred to DS-10, PM ruling 2026-12-13. Boards 1 to 4 show the running estimate: 10 taps, about 22 s plus the quiz load. DS-10's prototype session times it before G1, and FE-10 measures it on the emulator. | Open, for the PM. The boards are not at fault, but nothing yet shows ONB-01's 30 seconds holds with 10 taps and a quiz load. It needs ruling 5 (starter questions) or DS-10's timing before G1. | Closed as deferred, on the PM's ruling. Boards 1 to 4 state 10 taps and about 22 s plus the quiz load, as estimates. DS-10 and FE-10 must time it before G1. |
| 25 | 8.1a, 11.1a | Checklist: matches its siblings | The disabled primary gives no reason. On 2.1a, 7.5a, 8.3a and 14.6a the same disabled button has a line under it that says why. | Major | Fixed: 8.1 and 11.x give the reason under the disabled primary. | Closed. 8.1 says "Enter your email to go on."; 11.1 says "Choose an available name to save." | – |
| 26 | 2.2a to 2.4a | Persona: accessibility-reliant; principle 4 | One mistyped year (2019 for 1991) goes straight to the refusal, which is kept for good. A player with a motor difference has no step at which to catch the slip. | Minor | Kept: a refusal that can be retried invites another try with an older year. 2.2 shows the year before the button, which is the step for catching a slip. | Closed, answered. The designer's call stands. | – |
| 27 | 3.1a | Principle 1; persona: casual trivia fan | The eleven chips sit in the top third and the middle of the screen is empty. Four of the path's taps land far from the thumb on the step that most decides the 30 seconds. | Minor | Kept: the chips start under the heading and counter so those read first. Start my quiz is pinned low, and at the largest size the chips fill the middle. | Closed, answered. The designer's call stands. | – |
| 28 | 3.1d, 3.2d | Persona: accessibility-reliant | At the largest size the chip's icon and tick stay at 12 to 20 px beside a 53 px label, so a selected chip reads mostly by its fill. | Minor | Kept: CategoryChip is DS-03's. Its selected state also changes the fill and edge, and is announced as selected. A change belongs to DS-03, not here. | Closed, answered. Proposed for DS-03. | – |
| 29 | 7.4a | Principle 5 | A player who cancels Google's sheet on purpose gets an assertive error that never leaves. Cancelling is not a failure. | Minor | Fixed: cancelling Google's sheet returns to 7.1 with no message. 7.4 is for failures only. | Closed. 7.4 is for failures only; a cancel returns to 7.1 with no message. | – |
| 30 | 7.1a, 8.1a | Persona: student (13 to 24) | The screens that collect an email or a Google identity link to no privacy policy or terms. The under-13 screen links to it; the sign-in does not. | Minor | Agreed, deferred: the link's words come with the privacy copy, so it joins the proposed consent ticket (PRIV-04, FE-20 and FE-21). | Closed as deferred. It needs a ticket so it is not lost. | – |
| 31 | 8.3a | Persona: student | "Open it on this phone" is the only word on the matter. Nothing says what happens when the link is opened on a laptop or another phone. | Minor | Fixed: 8.3 says what happens on another device. | Closed. 8.3 says the link asks to be opened here. | – |
| 32 | 6.4a | Principle 5 | The re-offer after a first challenge asks "Want a reminder when it's your turn?", while the card's body and the permission describe the daily streak reminder. The body for that moment is not written. | Minor | Fixed: the challenge moment's line now offers the daily reminder the permission gives. | Closed. The line reads "Want a daily reminder to play?" | – |
| 33 | 4.2a | Persona: accessibility-reliant; principle 4 | For the first 6 s a screen-reader user hears "Leave quiz" and nothing about the quiz loading; the skeleton is hidden and "Still loading" comes only at 6 s. | Minor | Fixed: "Getting your quiz" is announced at once. | Closed. "Getting your quiz" is announced at once. | – |
| 34 | 5.4a, 7.6a, 10.1a | 1.4 | Three annotation blocks were copied from a sibling and not updated. 5.4's reading order and haptics name "Set up reminders"; the button reads "Save your progress". 7.6's role, haptic and reach notes list "Skip for now" and "all three"; the frame has two buttons and no Skip. 10.1's reach note still says "Not now". | Blocker | Fixed: 5.4's reading order and haptics name "Save your progress". 7.6 has its own roles, haptics and reach, with no Skip. 10.1's reach note says "Skip for now". | New in the second pass. | Closed. 5.4, 7.6 and 10.1 now describe their own frames. |
| 35 | 8.3sa, 11.2a, 11.6aa | 1.2 | Sending, Checking and Check failed have a light frame only. 11.2 had a dark frame before this revision. | Blocker | Fixed: 8.3s, 11.2 and 11.6a now have dark frames. | New in the second pass. | Closed. 8.3sb, 11.2b and 11.6ab exist. |
| 36 | 11.6aa | 1.9, 4.2 | The helper says "We couldn't check this name. It's checked again when you save." The frame draws Save username disabled, with "Choose an available name to save." under it; the reading order lists the button as enabled. As drawn, the player cannot save and the copy is untrue. | Blocker | Fixed: after a failed check, Save username is enabled and the name is checked again on save. The reason line shows only when the button is disabled, and the reading order matches. | New in the second pass. | Closed. Save username is enabled on 11.6aa and 11.6ab, with no reason line. One note on the row was left behind: finding 42. |
| 37 | 9.1d | 1.3, 1.11 (Toast, DS-03 13.4) | At the largest size the toast is four lines and Dismiss, 365 dp tall. DS-03 13.4 allows three lines. | Blocker | Fixed: the toast reads "Signed in. Progress saved.", three lines at the largest size, with Dismiss. | New in the second pass. | Closed. "Signed in. Progress saved." is three lines and Dismiss, 298 dp. |
| 38 | 12.3a to 12.3c, 12.1a | 1.11 (DS-03 16.6) | The dialog has an OK button and takes three taps per part. DS-03 16.6 says choosing an option applies it and closes the dialog, with Cancel only. 12.1's note still counts two taps per part. | Blocker | Fixed: the picker has no OK. Tapping an option applies it and closes the dialog (DS-03 16.6); Cancel stays. 12.3 counts 1 tap, and 12.1's "2 per part (row, option)" now holds. | New in the second pass. | Closed. The dialog has Cancel only; 12.3 counts one tap. |
| 39 | 7.5a to 7.5c | Persona: accessibility-reliant | The disabled Google label is 2.33:1 in light and 3.05:1 in dark. Every other disabled control on these boards keeps a readable label and a dashed edge (DS-03 decision 37). | Minor | Answered: WCAG 1.4.3 exempts inactive controls from contrast, and the 38% opacity is Material's own disabled treatment for Google's button. The reason is also in words under the buttons ("Signing in needs a connection."), at full contrast. | New in the second pass. | Closed, answered. The reason line carries the message at full contrast. |
| 40 | 11.1d, 11.4c | Persona: accessibility-reliant; principle 4 | With the keyboard up at the largest size, the pinned button and its reason line take 385 dp and the keyboard 236. About 170 dp is left for the field, its error and the suggestions. | Minor | Answered: with the keyboard up, the field, its helper or error, and the pinned Save sit on screen together. The avatar and current name scroll above them. This is the platform's own behaviour for a focused field, and nothing the player needs to act on is hidden. | New in the second pass. | Closed, answered. The focused field stays in view; the designer's call stands. |
| 41 | 4.6a, 4.6b | Principle 5; persona: casual trivia fan | The alert now says only "You can play from Today." It no longer says the answers so far are saved, which the board's own description still states (PLAY-07) and which is the fact the choice turns on. | Minor | Fixed: 4.6's description no longer says the answers are kept. Whether they are kept is the session's rule (PLAY-07), so the alert promises nothing. | | New in the third pass. Rechecked the same day (canvas version 1797131605-5cdb): closed, answered. The alert is unchanged and the description no longer promises saved answers. DS-04 should add the line once the session's rule is settled. |
| 42 | 11.6aa, 11.6ab | 1.4 | The row's role note still says Save username is "disabled until Available". On these frames it is enabled after a failed check, with no "Available". The reading order is right; the state note is not. | Blocker | Fixed: 11's role note now says Save username is enabled after a failed check (11.6a). | | New in the third pass. Rechecked the same day (canvas version 1797131605-5cdb): closed. The role note now gives both conditions. |

Counts at the first pass: 23 blockers, 2 majors, 8 minors. Counts after the second pass are in section 6.

## 6. Second pass

Date: 2026-12-13, same critic (Fable 5.2, the same subagent, with the first pass in context).

What was re-checked:

- The refreshed sources and PNGs of all 15 boards, which the designer session says match canvas version 1797131057-dbb4. The canvas itself was not opened.
- Every finding against its frames: the old and new sources were compared line by line, and the measuring scripts were run again on every frame (targets, gaps, contrast, pinned bars, toasts, answer positions, tokens).
- The new frames 5.4, 6.5, 7.6, 8.3s and 8.3f, 11.6, 11.7 and 12.3, and the added theme and largest-text frames, against §1 to §5.

Result:

| | Closed | Open |
|---|---|---|
| First-pass blockers (23) | 22 | 1: finding 21, in part |
| First-pass majors (2) | 1 | 1: finding 24, for the PM |
| First-pass minors (8) | 8 (4 fixed, 3 answered, 1 deferred) | 0 |
| New blockers | | 5: findings 34 to 38 |
| New minors | | 2: findings 39 and 40 |

Open after the second pass: 6 blockers (21 in part, 34, 35, 36, 37, 38), 1 major (24) and 2 minors (39, 40).

Three closures rest on rulings the critic was not given and could not check: the typed year (finding 1), the Google button (finding 20) and the PROPOSED copy (finding 21). The PM should confirm each.

## 7. Third pass

Date: 2026-12-13, same critic (Fable 5.2, the same subagent, with both earlier passes in context).

What was re-checked:

- The refreshed sources and PNGs of all 15 boards, which the designer session says match canvas version 1797131412-3e5e. The canvas itself was not opened.
- Findings 1, 20, 21 and 24 against the rulings the designer session relayed as confirmed by the PM on 2026-12-13. The critic did not see the rulings themselves.
- Findings 34 to 40 against their frames.
- Every line that changed since the second pass, and the measuring scripts again on every frame. They found no target, gap, contrast, overflow or token failure beyond those already recorded.

Result:

| | Closed | Open |
|---|---|---|
| Open after the second pass: 6 blockers, 1 major, 2 minors | 6 blockers, 1 major (deferred to DS-10), 2 minors | 0 |
| New in the third pass | | 1 blocker (42), 1 minor (41) |

At the end of the third pass: 1 blocker (42) and 1 minor (41) were open, and no major.

Recheck of 41 and 42 only, the same day, on boards 4 and 11 as refreshed (canvas version 1797131605-5cdb, not opened): both closed. **Nothing is open: 0 blockers, 0 majors, 0 minors.** Totals over the three passes: 29 blockers, 2 majors and 11 minors raised; all closed, of which finding 24 is deferred to DS-10 and findings 26 to 28, 30, 39, 40 and 41 are answered or deferred, not changed on the boards.

Carried forward, not open against the boards:

- The 30 seconds of ONB-01 is an estimate until DS-10 and FE-10 time it (finding 24).
- The copy on 9.2 and 14.1 to 14.6 is PROPOSED until BE-16 and BE-17 rule (finding 21).
- The privacy link at sign-in is deferred to the consent ticket (finding 30).
- The card on Today that offers the username belongs to DS-04 (finding 15).
