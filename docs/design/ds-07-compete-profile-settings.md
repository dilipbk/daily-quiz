# DS-07: compete, challenges, profile, badges, settings, report, block and forced update

Ticket DS-07, issue #53. UI designer, 2026-12-14. Built from DS-03's tokens and components on the plan in [`docs/plans/DS-07.md`](../plans/DS-07.md), approved with the PM's and the owner's rulings of 2026-12-14 (ADR 0117 for questions 1 to 4; questions 5 to 20 as proposed in the plan). The ticket was built in two runs on one branch: **part A** (boards 1 to 8: Compete, the challenge flow, block and report) and **part B** (boards 9 to 20: profile, badges, Settings, forced update).

The artboards are on the design canvas (https://claude.ai/artifact/SEaVL7SF6RDY9AsFAEK8F6), page **Compete, profile and settings (DS-07)**. 20 boards in 33 files, 370 frames: part A 8 boards in 18 files, 209 frames; part B 12 boards in 15 files, 161 frames.

## 1. How to read the boards

- One board per screen; one row per state; one frame per theme or text size. Frame `2.1b` is board 2, state 1, second frame (dark). A board taller than the canvas's 8000 px is published in parts (`-1`, `-2`, `-3`), frame numbers running on.
- Android, 412 × 915 dp (ADR 0104). Every state has light, dark and high-contrast frames; the default and densest states a largest-text frame (AX5 or 200%, whichever is bigger per type token; bars and the keyboard cap at 1.6×). A dashed line marks one screen on those frames. A sheet at the largest text is drawn at full height, cut at one screen.
- Beside each row: reading order, role, label and state, focus and announcements, haptics and sound, motion and its Reduce Motion version, taps, reach and targets, copy forms, tokens and components. Orange discs on the light frame are the reading order; behind a sheet, menu or alert the screen carries none. Each board's header lists the states not drawn, with the reason.
- Sample data (plan §2): the player Quinn F. (username Quinn, level 6, 14 of 120 XP to level 7, a 12-day streak, best 21, 48 quizzes, 78% accuracy, 7 of 15 badges); opponents Amira K., Sam K., Kenji T.; the quiz "World capitals" (Geography, 8 questions).
- No proposals are drawn: every answer the boards show is ruled (ADR 0117, plan §9).

## 2. Index

| Board (canvas files) | Frames | Requirements |
|---|---|---|
| 1 Compete: Inbox (`ds07-01-compete-inbox-1.dc.html`, `ds07-01-compete-inbox-2.dc.html`) | 1.1 Default: your turn, in progress and waiting: 1.1a, 1.1b, 1.1c, 1.1d, 1.1e<br>1.2 Empty: no challenge yet: 1.2a, 1.2b, 1.2c<br>1.3 Loading: 1.3a, 1.3b, 1.3c<br>1.4 Slow: after 3 s and after 6 s: 1.4a, 1.4b, 1.4c, 1.4d, 1.4e<br>1.5 Couldn’t load: 1.5a, 1.5b, 1.5c<br>1.6 Offline, with the cached list: 1.6a, 1.6b, 1.6c<br>1.7 Two Your turn challenges: one primary: 1.7a, 1.7b, 1.7c | CHL-01, CHL-03, CHL-05, §8.3 (compete)/index, §9.1, §10.1, OFF-03, ADR 0117 (q1), A11Y-01, A11Y-03, A11Y-05, A11Y-07 |
| 2 Compete: History (`ds07-02-compete-history-1.dc.html`, `ds07-02-compete-history-2.dc.html`) | 2.1 Won, lost, draw and expired: 2.1a, 2.1b, 2.1c, 2.1d<br>2.2 Empty history: 2.2a, 2.2b, 2.2c<br>2.3 Loading more at the list’s end: 2.3a, 2.3b, 2.3c<br>2.4 Offline, with the cached list: 2.4a, 2.4b, 2.4c | CHL-01, CHL-03, CHL-05, BDG-01, ADR 0117 (q1, q2), A11Y-01, A11Y-05, A11Y-07 |
| 3 Enter a code (`ds07-03-enter-code.dc.html`) | 3.1 Typing, keyboard up: 3.1a, 3.1b, 3.1c, 3.1d<br>3.2 Checking: 3.2a, 3.2b, 3.2c<br>3.3 Code not found: 3.3a, 3.3b, 3.3c<br>3.4 Offline: 3.4a, 3.4b, 3.4c | CHL-01, CHL-02, SEC-07, DS-02 D3, ADR 0110, q20, A11Y-01, A11Y-07 |
| 4 Send a challenge (`ds07-04-send-challenge-1.dc.html`, `ds07-04-send-challenge-2.dc.html`) | 4.1 The sheet: 4.1a, 4.1b, 4.1c, 4.1d<br>4.2 Creating: 4.2a, 4.2b, 4.2c<br>4.3 Couldn’t create: 4.3a, 4.3b, 4.3c<br>4.4 Offline: 4.4a, 4.4b, 4.4c<br>4.5 The system share sheet (stand-in): 4.5a, 4.5b, 4.5c<br>4.6 Challenge sent: 4.6a, 4.6b, 4.6c<br>4.7 First challenge sent: the save-progress card: 4.7a, 4.7b, 4.7c, 4.7d<br>4.8 Sent: the waiting card on Compete: 4.8a, 4.8b, 4.8c<br>4.9 Rematch and Challenge back: one tap: 4.9a, 4.9b, 4.9c<br>4.10 Rematch or Challenge back couldn’t start: 4.10a, 4.10b, 4.10c | CHL-01, CHL-02, CHL-05, ONB-03, NTF-01, §10.1, ADR 0117 (q1), q14, q15, A11Y-01, A11Y-07 |
| 5 Challenge landing (`ds07-05-challenge-landing-1.dc.html`, `ds07-05-challenge-landing-2.dc.html`, `ds07-05-challenge-landing-3.dc.html`) | 5.1 Default: from a link: 5.1a, 5.1b, 5.1c, 5.1d<br>5.2 Loading: 5.2a, 5.2b, 5.2c<br>5.3 Slow: after 3 s and after 6 s: 5.3a, 5.3b, 5.3c, 5.3d, 5.3e<br>5.4 Offline: the link is kept: 5.4a, 5.4b, 5.4c<br>5.5 Expired: 5.5a, 5.5b, 5.5c<br>5.6 Not available: no such code, or blocked: 5.6a, 5.6b, 5.6c<br>5.7 Your own challenge: 5.7a, 5.7b, 5.7c<br>5.8 Already taken: 5.8a, 5.8b, 5.8c<br>5.9 More options: Report and Block: 5.9a, 5.9b, 5.9c<br>5.10 First launch from a link: 5.10a, 5.10b, 5.10c<br>5.11 Expired: More options: 5.11a, 5.11b, 5.11c<br>5.12 First launch: the challenge has ended, is taken or isn’t available: 5.12a, 5.12b, 5.12c | CHL-01, CHL-02, CHL-03, SEC-07, SOC-03, SAFE-01, ONB-01, ONB-06, DS-02 D6, ADR 0117 (q1, q3, q4), q13, q17, §8.3 challenge/[code], A11Y-01, A11Y-07 |
| 6 Challenge result and comparison (`ds07-06-challenge-result-1.dc.html`, `ds07-06-challenge-result-2.dc.html`, `ds07-06-challenge-result-3.dc.html`) | 6.1 Won: 6.1a, 6.1b, 6.1c, 6.1d<br>6.2 Lost: 6.2a, 6.2b, 6.2c<br>6.3 Draw: 6.3a, 6.3b, 6.3c<br>6.4 The sender’s result, waiting: 6.4a, 6.4b, 6.4c<br>6.5 The opponent’s result, waiting to sync: 6.5a, 6.5b, 6.5c<br>6.6 The comparison: 6.6a, 6.6b, 6.6c, 6.6d, 6.6e<br>6.7 Expired, with no opponent result: 6.7a, 6.7b, 6.7c<br>6.8 The comparison: loading and slow: 6.8a, 6.8b, 6.8c, 6.8d, 6.8e, 6.8f<br>6.9 The comparison: couldn’t load: 6.9a, 6.9b, 6.9c<br>6.10 The comparison: offline, not on this phone: 6.10a, 6.10b, 6.10c<br>6.11 After a rematch: waiting for Sam: 6.11a, 6.11b, 6.11c | CHL-01, CHL-05, RES-01, RES-02, RES-05, BDG-01, ADR 0117 (q2), q14, q16, A11Y-01, A11Y-05 |
| 7 Block (`ds07-07-block-1.dc.html`, `ds07-07-block-2.dc.html`) | 7.1 The menu on the comparison: 7.1a, 7.1b, 7.1c<br>7.2 The confirmation: 7.2a, 7.2b, 7.2c, 7.2d<br>7.3 Blocked: back to Compete, with Undo: 7.3a, 7.3b, 7.3c<br>7.4 Offline: 7.4a, 7.4b, 7.4c | SOC-03, SAFE-02, ADR 0117 (q4), q13, A11Y-01, A11Y-05, A11Y-07 |
| 8 Report (`ds07-08-report-1.dc.html`, `ds07-08-report-2.dc.html`, `ds07-08-report-3.dc.html`) | 8.1 A question: no reason chosen: 8.1a, 8.1b, 8.1c, 8.1d<br>8.2 Choosing a reason: 8.2a, 8.2b, 8.2c<br>8.3 A note typed, keyboard up: 8.3a, 8.3b, 8.3c, 8.3d<br>8.4 Sending: 8.4a, 8.4b, 8.4c<br>8.5 Sent: the acknowledgement: 8.5a, 8.5b, 8.5c<br>8.6 Couldn’t send: kept, sent later: 8.6a, 8.6b, 8.6c<br>8.7 Already reported: 8.7a, 8.7b, 8.7c<br>8.8 A quiz: 8.8a, 8.8b, 8.8c<br>8.9 A player: 8.9a, 8.9b, 8.9c<br>8.10 A player, sent: block them too?: 8.10a, 8.10b, 8.10c<br>8.11 A problem with the app: 8.11a, 8.11b, 8.11c | SAFE-01, SAFE-05, PLAY-05, SOC-03, SAFE-03, ADR 0117 (q4), q10, q11, q12, ADR 0110, A11Y-01, A11Y-07 |
| 9 Profile (`ds07-09-profile.dc.html`) | 9.1 Default: 9.1a, 9.1b, 9.1c, 9.1d<br>9.2 A new player: zeros, badges locked: 9.2a, 9.2b, 9.2c<br>9.3 Loading: 9.3a, 9.3b, 9.3c<br>9.4 Offline, with cached values: 9.4a, 9.4b, 9.4c<br>9.5 Couldn’t load: 9.5a, 9.5b, 9.5c | PRF-01, BDG-01, XP-02, STK-01, §8.3 (profile)/index, q18, OFF-03, A11Y-01, A11Y-03, A11Y-05, A11Y-07 |
| 10 Badges (`ds07-10-badges-1.dc.html`, `ds07-10-badges-2.dc.html`, `ds07-10-badges-3.dc.html`) | 10.1 The grid: unlocked, New, locked and in progress: 10.1a, 10.1b, 10.1c, 10.1d<br>10.2 The sheet: unlocked, with its date: 10.2a, 10.2b, 10.2c<br>10.3 The sheet: in progress: 10.3a, 10.3b, 10.3c, 10.3d<br>10.4 The sheet: locked: 10.4a, 10.4b, 10.4c<br>10.5 No badges yet: 10.5a, 10.5b, 10.5c<br>10.6 Offline: 10.6a, 10.6b, 10.6c | BDG-01, STK-06, ADR 0117 (q2: a draw is not a win), §8.3 (profile)/badges, OFF-03, A11Y-01, A11Y-03, A11Y-05, A11Y-07 |
| 11 Settings (`ds07-11-settings.dc.html`) | 11.1 Signed in: 11.1a, 11.1b, 11.1c, 11.1d<br>11.2 Guest: 11.2a, 11.2b, 11.2c | §7.11, §8.3 settings/index, ONB-08, q7, A11Y-01, A11Y-03, A11Y-07 |
| 12 Settings: Account (`ds07-12-account.dc.html`) | 12.1 Signed in: 12.1a, 12.1b, 12.1c, 12.1d<br>12.2 Guest: 12.2a, 12.2b, 12.2c | §7.11 Account, ONB-04, ONB-08, PRF-02, DS-05 boards 7, 11, 12, 13, A11Y-01, A11Y-07 |
| 13 Settings: Play (`ds07-13-play.dc.html`) | 13.1 Default: 13.1a, 13.1b, 13.1c, 13.1d<br>13.2 The timer dialog: 13.2a, 13.2b, 13.2c, 13.2d<br>13.3 At accessibility text sizes: Untimed by default (a light and b dark at the default size, c largest text, d high contrast): 13.3a, 13.3b, 13.3c, 13.3d<br>13.4 The default-mode dialog: 13.4a, 13.4b, 13.4c<br>13.5 The timer dialog under the default at accessibility text sizes (a light and b dark at the default size, c largest text, d high contrast): 13.5a, 13.5b, 13.5c, 13.5d | §7.11 Play, A11Y-08, D13, PLAY-02, ADR 0115, XP-03, §8.3 settings/timer, A11Y-01, A11Y-03, A11Y-07 |
| 14 Settings: Notifications (`ds07-14-notifications-1.dc.html`, `ds07-14-notifications-2.dc.html`) | 14.1 Permission on: 14.1a, 14.1b, 14.1c, 14.1d<br>14.2 Permission off: 14.2a, 14.2b, 14.2c, 14.2d<br>14.3 The reminder time picker: 14.3a, 14.3b, 14.3c<br>14.4 A quiet-hours time: the platform picker: 14.4a, 14.4b, 14.4c<br>14.5 Quiet hours off: 14.5a, 14.5b, 14.5c<br>14.6 A reminder time inside quiet hours: 14.6a, 14.6b, 14.6c, 14.6d | §7.11 Notifications, NTF-02, NTF-03, NTF-04, NTF-01, DS-02 D4, q6, A11Y-01, A11Y-07 |
| 15 Settings: Accessibility, and Sound and haptics (`ds07-15-accessibility-sound.dc.html`) | 15.1 Accessibility: 15.1a, 15.1b, 15.1c, 15.1d<br>15.2 Sound and haptics: 15.2a, 15.2b, 15.2c, 15.2d | §7.11 Accessibility, §7.11 Sound and haptics, A11Y-12, A11Y-03, A11Y-04, §12.6, A11Y-01, A11Y-07 |
| 16 Settings: Language (`ds07-16-language.dc.html`) | 16.1 The group: 16.1a, 16.1b, 16.1c, 16.1d<br>16.2 The app-language list: 16.2a, 16.2b, 16.2c, 16.2d<br>16.3 The content-language list: 16.3a, 16.3b, 16.3c, 16.3d | §7.11 Language, L10N-03, L10N-11, q8, A11Y-01, A11Y-07 |
| 17 Settings: Privacy (`ds07-17-privacy.dc.html`) | 17.1 Default: 17.1a, 17.1b, 17.1c, 17.1d<br>17.2 Consent off: 17.2a, 17.2b, 17.2c<br>17.3 Guest: 17.3a, 17.3b, 17.3c | §7.11 Privacy, PRIV-04, PRIV-02, ONB-09, PRIV-09, q5, q9, A11Y-01, A11Y-05, A11Y-07 |
| 18 Settings: Blocked players (`ds07-18-blocked-users.dc.html`) | 18.1 The list: 18.1a, 18.1b, 18.1c, 18.1d<br>18.2 Empty: 18.2a, 18.2b, 18.2c<br>18.3 Unblocked, with Undo: 18.3a, 18.3b, 18.3c<br>18.4 Offline: 18.4a, 18.4b, 18.4c | §7.11 Blocked users, SOC-03, SAFE-02, ADR 0117 (q4), q13, OFF-03, A11Y-01, A11Y-07 |
| 19 Settings: Help, and About (`ds07-19-help-about.dc.html`) | 19.1 Help: 19.1a, 19.1b, 19.1c, 19.1d<br>19.2 About: 19.2a, 19.2b, 19.2c, 19.2d<br>19.3 The licences list: 19.3a, 19.3b, 19.3c, 19.3d<br>19.4 A legal page in the in-app browser: 19.4a, 19.4b, 19.4c | §7.11 Help, §7.11 About, SAFE-04, PRIV-09, SAFE-01 (8.11), §21.2 (update ID), A11Y-01, A11Y-07 |
| 20 Forced update (`ds07-20-forced-update.dc.html`) | 20.1 The takeover: 20.1a, 20.1b, 20.1c, 20.1d<br>20.2 Offline: it still shows, from the last config: 20.2a, 20.2b, 20.2c<br>20.3 It waits for a quiz and its results, then takes over (a light: a quiz; b dark: its results; c high contrast: a quiz): 20.3a, 20.3b, 20.3c<br>20.4 Android Back leaves the app: 20.4a, 20.4b, 20.4c | §21.2, /config minAppVersion and updateUrl (ADR 0024), q19, OFF-03, A11Y-01, A11Y-07 |

## 3. How each line is met

The done-when's challenge half, "every challenge state has an artboard", and its settings half, "every settings group of §7.11 has an artboard", are proven by `states.mjs --check` (§6) from the built boards: every state of §12.9's `ChallengeCard` as amended by ADR 0117, and every outcome of opening a challenge, has frames. The second table follows the challenge one.

<!-- states:start -->
| Challenge state | ChallengeCard (10.6) | Landing (board 5) | Result (board 6) |
|---|---|---|---|
| Your turn | 1.1a–e, 1.6a–c, 1.7a–c | 5.1a–d, 5.4a–c, 5.10a–c | n/a |
| In progress | 1.1a–e, 1.6a–c | n/a | n/a |
| Waiting for someone to accept (ADR 0117) | 1.1a–e, 1.6a–c, 4.8a–c | 5.7a–c | 6.4a–c |
| Waiting for a named player | 1.1a–e | n/a | 6.11a–c |
| Won | 2.1a–d | n/a | 6.1a–d, 6.6a–e |
| Lost | 2.1a–d | n/a | 6.2a–c |
| Draw (ADR 0117) | 2.1a–d | n/a | 6.3a–c |
| Expired, received and not played | 2.1a–d | 5.5a–c | n/a |
| Expired, no one accepted | 2.1a–d | n/a | 6.7a–c |
| Taken by someone else (ADR 0117) | n/a | 5.8a–c | n/a |
| Not available by link: no such code, or blocked (by code: 3.3) | n/a | 5.6a–c | n/a |
| Your own challenge | n/a | 5.7a–c | n/a |
<!-- states:end -->

| Requirement | Where |
|---|---|
| CHL-01 | Board 4 (send), board 5 (accept: Play challenge), board 6 (comparison: score, time and each question, 6.6); draw and taken per ADR 0117 (2.1, 6.3, 5.8) |
| CHL-02 | 5.1 is the link's landing; 4.5 the message with the App Link and the code; the web page is DS-08's |
| CHL-03 | Board 1's Inbox, "Ends in" forms (1.1), expired (2.1, 5.5, 6.7); Today's "Your turn" is DS-04 boards 1 and 2 |
| CHL-05 | Rematch and Challenge back are one tap each: cards (2.1), comparison (6.6), the loading they start (4.9), a start that fails (4.10), disabled offline (2.4) |
| SEC-07 | The link and the code open a landing; accepting takes Play challenge (5.1, 3.x) |
| SOC-03, SAFE-02 | Board 7 (block, 7.2's alert); a blocked sender looks like a missing code by code (3.3) and by link (5.6, q13); expired copy names no duration (2.1, 5.5); the list and Unblock, board 18 |
| SAFE-01, PLAY-05 | Board 8: question, quiz, player and app targets with their reasons (q11) and the optional note; Report and Block on the landing (5.9), the expired landing (5.11) and the comparison (7.1) |
| RES-01, RES-02, STK-01 | A challenge's results keep DS-04's streak row and actions, Share result included (6.1 to 6.5, 6.11); the comparison's own loading, slow, error and offline (6.8 to 6.10) |
| SAFE-05 | 8.5's acknowledgement (q10); 8.10 offers to block after reporting a player (q12) |
| ONB-01, ONB-06 | 5.10 (first launch from a link, after the age screen, ADR 0117 q3) |
| BDG-01 | A draw does not count (2.1, 6.3 notes); the badge grid, board 10 |
| A11Y-01, -03, -05, -07 | The notes beside every row; AX frames; won, lost and draw by words and icon; targets measured per board |

The settings half: every group of §7.11 and each of its rows by the frames that draw it. Rows carry `machine.set` in the board sources; `states.mjs --check` fails if a row has no frame or this table differs. The V1 rows are listed and not drawn (q5, q7): profile visibility, data export and Subscription. The Language group is drawn as the MVP's structure with the launch's one language (q8).

<!-- settings:start -->
| §7.11 group | Row | Frames |
|---|---|---|
| Account | (the group) | 11.1a–d, 11.2a–c, 12.1a–d, 12.2a–c |
| Account | Username | 12.1a–d, 12.2a–c |
| Account | Avatar | 12.1a–d, 12.2a–c |
| Account | Email | 12.1a–d |
| Account | Linked sign-in providers | 12.1a–d |
| Account | Sign out | 12.1a–d |
| Play | (the group) | 11.1a–d, 11.2a–c, 13.1a–d |
| Play | Default mode | 13.1a–d, 13.4a–c |
| Play | Timer | 13.1a–d, 13.2a–d, 13.3a–d, 13.5a–d |
| Play | Auto-advance | 13.1a–d |
| Notifications | (the group) | 11.1a–d, 11.2a–c, 14.1a–d |
| Notifications | Per-channel switches | 14.1a–d, 14.2a–d |
| Notifications | Quiet hours | 14.1a–d, 14.4a–c, 14.5a–c |
| Notifications | Reminder time | 14.1a–d, 14.3a–c, 14.6a–d |
| Accessibility | (the group) | 11.1a–d, 11.2a–c, 15.1a–d |
| Accessibility | Dyslexia-friendly font | 15.1a–d |
| Accessibility | High contrast | 15.1a–d |
| Accessibility | Reduce Motion override | 15.1a–d |
| Accessibility | Larger answer buttons | 15.1a–d |
| Sound and haptics | (the group) | 11.1a–d, 11.2a–c, 15.2a–d |
| Sound and haptics | Sound effects | 15.2a–d |
| Sound and haptics | Music | 15.2a–d |
| Sound and haptics | Volume | 15.2a–d |
| Sound and haptics | Haptics | 15.2a–d |
| Language | (the group) | 11.1a–d, 11.2a–c, 16.1a–d |
| Language | App language | 16.1a–d, 16.2a–d |
| Language | Content languages | 16.1a–d, 16.3a–d |
| Privacy | (the group) | 11.1a–d, 11.2a–c, 17.1a–d |
| Privacy | Profile visibility (V1) | V1, not drawn |
| Privacy | Analytics consent | 17.1a–d, 17.2a–c |
| Privacy | Data export (V1) | V1, not drawn |
| Privacy | Delete account | 17.1a–d, 17.3a–c |
| Blocked users | (the group) | 11.1a–d, 11.2a–c, 18.1a–d |
| Blocked users | List | 18.1a–d |
| Blocked users | Unblock | 18.1a–d, 18.3a–c |
| Subscription (V1) | (the group) | V1, not drawn |
| Help | (the group) | 11.1a–d, 11.2a–c, 19.1a–d |
| Help | FAQ | 19.1a–d |
| Help | Contact support | 19.1a–d |
| Help | Community guidelines | 19.1a–d |
| Help | Report a problem | 19.1a–d |
| About | (the group) | 11.1a–d, 11.2a–c, 19.2a–d |
| About | Version | 19.2a–d |
| About | Build | 19.2a–d |
| About | OTA update ID | 19.2a–d |
| About | Licences | 19.2a–d |
| About | Terms | 19.2a–d |
| About | Privacy policy | 19.2a–d |
<!-- settings:end -->

| Requirement | Where |
|---|---|
| PRF-01 | Board 9: avatar, username, level, XP to the next level, current and best streak, quizzes played, accuracy, badges (9.1); a new player's zeros (9.2) |
| BDG-01 | Board 10: the 15 badges in four sections and four tile states (10.1); the sheet unlocked, in progress and locked (10.2 to 10.4); "A draw doesn't count" on the challenge badges' goals (ADR 0117) |
| §7.11 (done-when) | The table above; Settings index board 11; boards 12 to 19 |
| A11Y-08, D13 | 13.1's footer and 13.2's dialog line: speed still earns points under every timer; 13.3 Untimed by default at accessibility sizes (ADR 0115); 13.5 the timer dialog under that default |
| A11Y-12 | 15.1: high-contrast theme (its HC frame shows it on), larger answer buttons, dyslexia-friendly font; the Reduce motion override |
| NTF-02, NTF-03, NTF-04 | 14.1 (three channels in the MVP, spec 1.8's NTF-02 and ADR 0117 q6; the reminder once a day; quiet hours 10:00 PM to 8:00 AM with their own switch); 14.2 permission off (DS-02 D4); 14.3 the platform time picker; 14.4 the platform time picker for From and To; 14.5 quiet hours off; 14.6 a reminder inside quiet hours |
| L10N-03 | 16.1 and 16.2: the device language with an English override (q8) |
| PRIV-04 | 17.1 and 17.2: the analytics switch everywhere, its default per FE-20 and FE-21 (q9) |
| PRIV-02, ONB-09 | 17.1's Delete account leads to DS-05 board 14; a guest's Delete your data (17.3) leads to DS-05 14.2 |
| SOC-03, SAFE-02 | Board 18: the list, Unblock with Undo, empty, offline |
| SAFE-04, PRIV-09 | 19.1 (support contact, community guidelines), 19.2 (terms, privacy policy), 19.4 (the in-app browser) |
| §21.2 forced update | Board 20: the takeover (20.1), offline from the last config (20.2), waiting for a quiz and its results (20.3); "Your progress is saved" (q19); every exit from the results goes to the takeover (20.3); Contact support when the update can't be had (20.1); Android Back leaves the app (20.4) |
| A11Y-01, -03, -05, -07 | The notes beside every row; AX frames on each screen's default and densest state; state in words beside every switch, badge and colour; targets per board |

## 4. Decisions

1. **ADR 0117 (Proposed)** records the owner's answers to q1 to q3 and the PM's ruling on q4, with spec 1.8's amendments (CHL-01, BDG-01, ONB-01, SAFE-01, §12.9).
2. **ChallengeCard's draw state** is drawn in DS-07's frames (2.1, 6.3): an outline StatusTag "Draw" with an equals sign, the title "A draw with Kenji" and "You both scored 940 points". Won keeps the positive tag with a tick; lost takes an outline tag with a flag. DS-03's own board is unchanged (proposed ticket).
3. **Waiting before anyone accepts**: the neutral tag with a clock and "Waiting for someone to accept"; it names the player in place once someone accepts (1.1, 4.8, 5.7).
4. **At the largest text a ChallengeCard puts its action directly under its title**, as the DailyCard does (DS-03 10.1), so a card's button stays near its title at the largest text (1.1d, 2.1d). The avatar drops there: it is decorative.
5. **Report and Block** are in the More options menu (16.4) of the landing and the comparison, not on ChallengeCard (q4): every card reaches one of those screens through its own button (decision 22), so the card keeps DS-03's design. An expired landing keeps More options too (5.11).
6. **The send sheet at the largest text** puts Send challenge directly under its heading, then the line and the quiz paper (4.1d), so the action is on the first screen.
7. **Rematch and Challenge back** start the new quiz at once (4.9): the session's loading with the challenge line, no sheet and no link (q14).
8. **A challenge's results** are DS-04's results with the verdict block on top; Next quiz stays the pinned primary (q16); the streak row (RES-01, STK-01) and the results' actions, Share result included (RES-02), stay as DS-04 draws them; the summary scrolls above the pinned Next quiz. After sending, the sender's results carry the waiting verdict (4.6, 6.4); after a rematch it names the player (6.11).
9. **Block works offline**: it applies on the phone and goes out with the outbox (7.4). A report that can't be sent is kept and sent once (8.6).
10. **Report's note** is the platform text field inside the sheet (ADR 0110); DS-03 16.3 drew the sheet without it. No new component.
11. **Generator:** the boards import DS-04's `lib.mjs` with `out` and `label` (DS-06's commit `9fee9f6`, cherry-picked); nothing in it is edited. `tagProposed`, which `lib.mjs` calls for a row's `proposed` field, is not defined there, so no row uses `proposed`.

12. **Profile visibility is not drawn** (q5): §7.11's Privacy row now reads "(V1, with PRF-04)" in spec 1.8, and ADR 0117's consequences say why.
13. **Settings is a stack over the tabs** with one row per MVP group, each with a live summary (11.1), in three blocks by use. Inside a group, rows have no leading icons; Material list items, switches, slider and dialogs are DS-03 16.5 and 16.6, unrestyled.
14. **At the largest text a switch or slider sits under its label** (16.5) and leading icons drop; Settings text is system type and scales uncapped (2×), like DS-03's dialogs.
15. **The profile shows "Level 6" once**, under the username; the XPBar beside it keeps only "14 of 120 XP to level 7" (9.1). The LevelBadge on the avatar is hidden (12.3).
16. **The badge set** (10.1) is 15 badges: seven streak milestones (STK-06), two perfect scores, four topics, two challenge wins. Names and goals are sample content for BE's catalogue.
17. **Timer at accessibility sizes** (13.3): the row reads "Untimed, at large text sizes" and its footer says how to change it; choosing any option makes it the player's own (ADR 0115).
18. **Notifications with the permission off** (14.2) keep the player's choices, show every switch off and disabled, and offer only "Open system settings" (DS-02 D4).
19. **Unblock has no confirmation**, only Undo (18.3): it is easy to reverse; Block keeps its alert (7.2). Unblock works offline, as Block does.
20. **Contact support shows the address** with no reply-time promise (19.1), in line with q10.
21. **The forced update** has no header, no Back and one action; offline it shows from the last config with the button enabled (20.2); a config that arrives mid-quiz waits for the results to close (20.3).
22. **A ChallengeCard is not a control** (fix round 1, critique A finding 3): each card carries its route as a button read after it: Open challenge (the landing, 5.1, where Play challenge accepts, so 2 taps to play from the Inbox), Continue challenge, See the challenge (5.7 or 5.5), See the comparison, See your result (6.7).
23. **One primary on Compete** (findings 2 and 8): the first challenge the player can play (the Your turn that ends soonest, else In progress) owns the one filled button, pinned above the tab bar in the lower half (747 to 803 of 915 dp); every card button is secondary (1.1, 1.6, 1.7, 7.3).
24. **Enter a code is Compete's header action** (finding 15), so it is above any list; the empty Inbox also keeps it under its primary (1.2).
25. **Blocked and missing look the same per channel** (finding 4, ADR 0117 q13): by code both show the sheet's error (3.3); by link both show 5.6. Expired cards and the expired landing name no duration, so a challenge a block ended reads the same (finding 11).
26. **A sheet taller than the screen never squeezes its button** (finding 1): the sheet body lays out as grid rows at their content height, and `g-compete.mjs` adds a second probe that fails a button whose label overflows it or whose sheet edge cuts it.
27. **Part B fix round 1** (critique B, `ds-07-critique-part-b.md`, each finding answered in its Response section). At the largest text a profile stat's value, a Settings row's trailing value and a quiet-hours time sit under their label (9.1d, 12.1d, 19.2d, 14.1d); Unblock takes its own line (18.1d).
28. **Every primary sits in the lower half**: Save your progress (12.2) and Open system settings (14.2) are pinned at the foot; Update Octoday has Contact support pinned above it (20.1), the way out when the update can't be had (SAFE-04).
29. **Quiet hours has its own switch, then From and To rows** (14.1), so turning it off needs no equal times, and each row opens the platform time picker (14.4): no dialog opens another, 2 taps to change one end, 4 for both. Switched off, From and To stay in the list, disabled, with their times (14.5), as every row does when the permission is off (14.2): no layout shift, so no motion. Correction: fix round 1 kept a quiet-hours dialog that opened the picker and cited a PM ruling for it; there was no such ruling, and fix round 2 removed the dialog (round-2 critique B, Response). The reminder time picker carries only its title (14.3); a reminder inside quiet hours says when it is sent (14.6).
30. **Haptics are named on every board**: `tap` on a screen's primary (Try again, Save your progress, Open system settings, Update Octoday), `selection` on every other row and button, Unblock and Undo included; switches, sliders, dialog options and the time picker keep the platform's own (DS-03 decision 15).
31. **While an update is pending, the results offer only what works** (20.3b): no Up next, Next quiz or Challenge a friend; the pinned primary is “Update to keep playing”, over “An update is ready. Your result is saved.”, and opens the takeover, as Back and the tab bar do. Review answers and Share result stay. Android Back on the takeover leaves the app at once (20.4).
32. **"Blocked players"** is the screen's title and Settings' row (11.1, 18), the glossary's word; §7.11's group name stays in the docs. Badges' "7 of 15 earned" moved from the capped header into the content (10.1, DS-03 decision 21).
33. **Board 14 is published in two parts** (`ds07-14-notifications-1.dc.html`, `-2`): the two new states took it past 8000 px. The single file `ds07-14-notifications.dc.html` is no longer built.
34. **Fix round 2** (`ds-07-critique-round-2-part-a.md` and `-part-b.md`, each answered in its Response section). Compete: Enter a code is a labelled icon button in the header; the pinned primary is read right after its card; at the largest text it stays pinned and 1.1d is drawn as the first screen, the first card whole above it (its section title for the screen reader only, its quiz line dropped, the cards below without the tag that repeats their section title). Rule 4.6 is drawn: 1.1e and 6.6e carry the longest username (20 characters, DS-05's proposed rule) and every other string 40% longer. The send sheet pins Send challenge at its foot at the largest text (4.1d); 3.1d is cut at one screen. The first-launch ended landing has More options (5.12, SAFE-01). The comparison offline disables Try again and loads on reconnect (6.10). The timer dialog fits the screen at the largest text, its line and options scrolling between the title and Cancel (13.5c).

## 5. Copy

Final copy is on the boards, written to design standards §4. Every string, with its i18n key, plural and format forms and frames, is in [`checks/ds-07/copy.tsv`](checks/ds-07/copy.tsv) (DS-04's format; `a11y.*` rows are read by the screen reader only). It holds 443 keys: strings DS-04's `copy.tsv` already has are not repeated, and sample content (quiz questions, a typed note, codes, library names, the system share sheet's own labels) is left out. Sample values are written as placeholders: `{first}`, `{username}`, `{email}`, `{quiz}`, `{topic}`, `{n}`, `{date}`, `{time}`, `{code}`, `{url}`, `{version}`, `{updateId}`, `{marks}`.

Checked by hand against standards §4 (`design:ux-copy` is not installed):

1. Buttons and links name their action with a verb (Play challenge, Send report, Challenge back, Unblock, Open system settings, Update Octoday). No OK, Done, Not now, Submit or Continue alone: sheets end with Close, the first launch's dismissal is Play later (5.10).
2. Facts and the next step: deadlines are stated ("Ends in 2 days"), with no urgency or blame; a draw is a draw, never a loss.
3. Errors say what happened and what to do ("We couldn't create the challenge. Try again."; "We couldn't load your profile" with "Check your connection and try again. Your progress is safe on this phone.").
4. Screen-reader labels carry no role word and no " · " (the audit in §6 checks every frame).
5. Counts and dates show their forms on the boards' "Copy forms" notes; `copy.tsv`'s forms column names the Intl rule.
6. Rows under `challenge.send.*` and `challenge.result.*` that show XP, level and the result grid are DS-04's results strings with challenge sample values; they take DS-04's keys at handoff (DS-11).

## 6. Checks run

- `states.mjs --check` on this record: passes (both tables above; 33 files, 370 frames after fix round 2, parts A and B).
- Layout probe on every board (text outside the phone, clipped text, content taller than a non-AX screen, boards over 8000 px): 0 issues on all 33 files. Fix round 1 adds `g-compete.mjs`'s overflow probe (a label taller than its button, a sheet's button cut by its container) to boards 1 to 8: it caught 3.1d, 4.1d, 8.1d and 8.3d before the fix, and finds 0 after. It runs on boards 9 to 20 too (they build through the same `bd`): 0 issues after part B's fix round.
- Contrast: no colour pair outside DS-03's (`contrast.txt`); `contrast.mjs` not needed.
- Every board looked at by eye in light, dark, high contrast and largest text.
- Finish run, screenshots of the badge sheet (10.4) and Language (16): the in-progress bar on a badge tile drew 0 wide; it now spans the tile (10.1 to 10.6). Language's notes described switches, sliders and dialogs it doesn't have; they now describe its radio and checkbox lists.
- Finish run, accessibility audit by script in headless Chrome over all 318 frames (light, dark, high contrast, largest text), against standards §2 and §4.4: every control has a name with no role word and no " · "; every target is at least 48 × 48 dp; text contrast is at least 4.5:1 (3:1 large) against its real background. Found and fixed: Settings row names joined their summary with " · " (11.1, 13.1, 13.2; now commas); Compete's segmented buttons were 38 dp tall (now a 48 dp target around the 40 dp pill); the drag handle of a sheet with the keyboard shrank to 25 to 45 dp at the largest text (3.1d, 4.1d, 8.1d, 8.3d); two stand-in tags were 3.9:1 on dark (14.3b, 19.4b). After the fixes: 0 failures.
- Finish run, `impeccable` critique (native: design review only, no detector) and `expo-native-ui` Material check, heavy screens first (6, 8, 11 to 17): Settings rows carried an iOS-style trailing chevron on Android, against DS-03 16.5 and standards 1.10 (removed on 11 to 19); Settings' three blocks had no visible break (Material dividers added, 11.1); a waiting card's sample read "You got 6 of 5" (1.x, 2.x; fixed). The comparison, report sheet and dialogs otherwise hold: one primary action per screen, the report's Send stays above the keyboard (8.3), the timer dialog applies on choice (13.2). Points that belong to DS-03 or DS-04 are in §7, unchanged on the boards.
- Copy checked by hand against standards §4 (§5); `copy.tsv` written.

## 7. Open points for the PM

1. DS-03's ChallengeCard board does not show the draw state or the "someone" waiting copy (proposed ticket, ADR 0117 consequences).
2. BE-15: one opponent per challenge set atomically by the first accept; the same answer for a missing code and a blocked sender (q13); the code format (q20).
3. BE-14: the four reason lists (q11).
4. FE-21: sync keeps running under the forced update (q19), so 20.1's "Your progress is saved" holds.
5. FE-20: `settings/timer` (§8.3) is iPhone's menu or goes; Android uses the dialog (13.2, plan §10.5).
6. FE-20 and FE-21: the analytics switch's default per region (17.1, q9); the channel IDs for the three switches (14.1, q6).
7. BE: the badge catalogue (names, goals, thresholds) for the 15 drawn on board 10.
8. DS-03: a disabled filled Button is drawn with a dashed outline (8.1); Material's disabled filled button is a flat 12% container with 38% text. DS-03's own board decides.
9. DS-03 16.3 and ADR 0110: the report's text field and reason dropdown put their label above the outline (8.1 to 8.3); Material's outlined field floats it on the outline.
10. DS-04's result grid wraps 7 + 1 at the largest text (6.6d); a 4 + 4 wrap would read better. DS-04's `g-results.mjs` owns it.
11. DS-03 13.7: the dark skeleton is `#0B0A0E` on `#121116`, 1.05:1 (critique B finding 21, 9.3b), so a loading screen reads as empty in dark. DS-03 owns the token; a dark skeleton step that can be told from the ground is proposed there. The boards keep the token.
12. FE-21: while an update is pending, the results drop Up next, Next quiz and Challenge a friend and show Update to keep playing as the primary (20.3b); Android Back on the takeover leaves the app (20.4).
13. FE-20: the update ID copies on a tap and has a Copy accessibility action (19.2); the quiet-hours switch with From and To kept and disabled when it is off (14.5).

## 8. Not provable here

Real-device checks (TalkBack order, the system share sheet and keyboard, Android's own dropdown and alert at 200% font) wait for FE-16 and FE-17's builds; part B's (the platform time picker, the in-app browser, the system notification settings, the Play Store page from Update Octoday) wait for FE-19 to FE-21's.
