# DS-05: onboarding and account screens

Ticket DS-05, issue #51. UI designer, 2026-12-13. Built from DS-03's tokens and components, on the plan in [`docs/plans/DS-05.md`](../plans/DS-05.md) as approved and ruled on 2026-12-13.

The artboards are on the design canvas (https://claude.ai/artifact/SEaVL7SF6RDY9AsFAEK8F6), page **Onboarding and account (DS-05)**: 15 boards, 161 frames. The independent critique is in [ds-05-critique.md](ds-05-critique.md).

## 1. How to read the boards

- One board per screen; one row per state; one frame per theme or text size. Frame `2.4b` is board 2, state 4, second frame (dark).
- Frames are Android, 412 × 915 dp, the Galaxy A14 class of spec §15.1 (PM's ruling 12: iPhone frames come with the iOS phase). Branded content is the same on iPhone (§12.1).
- Every state has a light and a dark frame. The default state of each screen, and each state that shows a category, correct or incorrect colour, also has a high-contrast frame (light high contrast). The default and densest states have a largest-text frame: AX5 or 200%, whichever is bigger, per type token; native bars, fields and dialogs cap at 1.6× (DS-03 decision 7). A dashed line marks one screen's height on those frames; the pinned bar sits below it and the content scrolls above it.
- Beside each row: reading order, role, label and state, focus and announcements, haptics and sound, motion with its Reduce Motion version, taps, reach and targets, copy forms and tokens. Orange numbered discs on the light frame match the reading order. Each board's header lists the states that cannot occur, with the reason.
- "PROPOSED" tags mark the two answers drawn ahead of their final ruling: the account merge (9.2, BE-16) and what deletion does to an opponent's view and when (14.1, BE-17).

## 2. Index

This is the screen index for DS-05's frames until `docs/design/screens.md` exists (DS-09).

| Board (canvas file) | Frames | Requirements |
|---|---|---|
| 1 Welcome (`ds05-01-welcome.dc.html`) | 1.1 Default: a Light, b Dark, c High contrast, d Largest text | ONB-01 step 1, ONB-02, ONB-08 |
| 2 Age (`ds05-02-age.dc.html`) | 2.1 Nothing entered: a Light, b Dark, c High contrast, d Largest text<br>2.2 Year entered: a Light, b Dark<br>2.3 Year not valid: a Light, b Dark, c Largest text<br>2.4 Under 13: refused (the under-13 path): a Light, b Dark, c High contrast, d Largest text | ONB-01 step 2, ONB-06, PRIV-01, ADR 0076, ADR 0110 |
| 3 Interests (`ds05-03-interests.dc.html`) | 3.1 Fewer than 3 picked: a Light, b Dark, c High contrast, d Largest text<br>3.2 Three or more picked: a Light, b Dark, c High contrast, d Largest text | ONB-01 step 3, A11Y-05 |
| 4 First quiz (`ds05-04-first-quiz.dc.html`) | 4.1 Question 1, untimed: a Light, b Dark, c High contrast, d Largest text<br>4.2 Getting the quiz: a Light, b Dark<br>4.3 Slow: a Light, b Dark<br>4.4 Could not get the quiz: a Light, b Dark<br>4.5 Offline at first launch: a Light, b Dark<br>4.6 Leaving the first quiz: a Light, b Dark | ONB-01 step 4, ONB-02, PLAY-07, A11Y-02, OFF-06 |
| 5 Celebration (`ds05-05-celebration.dc.html`) | 5.1 Full celebration: a Light, b Dark, c High contrast, d Largest text<br>5.2 Reduce Motion: a Light, b Dark<br>5.3 Waiting to sync: a Light, b Dark<br>5.4 Android 12 and earlier: a Light, b Dark | ONB-01 step 5, RES-01, RES-02, ONB-02 |
| 6 Notification primer (`ds05-06-primer.dc.html`) | 6.1 Primer: a Light, b Dark, c High contrast, d Largest text<br>6.2 The system prompt (Android 13 and later): a Light, b Dark<br>6.3 Declined (the declined-notification path): a Light, b Dark, c Largest text<br>6.4 The re-offer, 30 days or more later: a Light, b Dark, c Largest text<br>6.5 The re-offer when the system permission is blocked: a Light, b Dark | ONB-01 step 6, NTF-01, NTF-03, NTF-04 |
| 7 Save your progress (sign in) (`ds05-07-account.dc.html`) | 7.1 Onboarding, step 7: a Light, b Dark, c High contrast, d Largest text<br>7.2 From a prompt or Settings: a Light, b Dark<br>7.3 Google: choosing the account: a Light, b Dark<br>7.4 Google sign-in failed: a Light, b Dark<br>7.5 Offline: a Light, b Dark, c Largest text<br>7.6 From Welcome: a returning player: a Light, b Dark | ONB-01 step 7, ONB-02, ONB-03, ONB-04, ONB-05 |
| 8 Sign in with email (`ds05-08-email.dc.html`) | 8.1 Entering the email: a Light, b Dark, c High contrast, d Largest text<br>8.2 Not an email address: a Light, b Dark<br>8.3 Link sent: a Light, b Dark, c Largest text<br>8.3s Sending, and sending failed: a Light, a Light, b Dark<br>8.4 Signing in from the link: a Light, b Dark<br>8.5 The link has expired or was used: a Light, b Dark | ONB-04, ONB-05, ONB-08, ADR 0110 |
| 9 Signed in, linked and restored (`ds05-09-linked-restored.dc.html`) | 9.1 Guest linked, progress kept: a Light, b Dark, c High contrast, d Largest text<br>9.2 The account already had progress: a Light, b Dark, c Largest text<br>9.3 Restoring on a new device: a Light, b Dark<br>9.4 Restore failed: a Light, b Dark<br>9.5 No account found (from Welcome): a Light, b Dark | ONB-05, ONB-08, ONB-02, ONB-06 |
| 10 Save your progress prompt (`ds05-10-save-progress.dc.html`) | 10.1 The card on the results: a Light, b Dark, c High contrast, d Largest text<br>10.2 After "Skip for now": a Light, b Dark | ONB-03, ONB-02, RES-02 |
| 11 Username (`ds05-11-username.dc.html`) | 11.1 The generated name: a Light, b Dark, c High contrast, d Largest text<br>11.2 Checking, then available: a Light, a Light, b Dark<br>11.4 Taken, with suggestions: a Light, b Dark, c Largest text<br>11.5 Not allowed by the filter: a Light, b Dark<br>11.6 The check or the save failed: a Light, a Light, b Dark<br>11.7 Offline: a Light, b Dark | ONB-07, ADR 0062, PRIV-07, SAFE-03 |
| 12 Avatar builder (`ds05-12-avatar.dc.html`) | 12.1 Default: a Light, b Dark, c High contrast, d Largest text<br>12.2 Saving failed: a Light, b Dark<br>12.3 Choosing a part: a Light, b Dark, c Largest text | ONB-07, PRF-05 |
| 13 Sign out (`ds05-13-sign-out.dc.html`) | 13.1 The sheet: a Light, b Dark, c High contrast, d Largest text<br>13.2 Signing out: a Light, b Dark | §7.11 Account, ONB-08, ADR 0106 |
| 14 Delete account (`ds05-14-delete-account.dc.html`) | 14.1 What deleting does (signed in): a Light, b Dark, c High contrast, d Largest text<br>14.2 What deleting does (guest): a Light, b Dark<br>14.3 The confirmation alert: a Light, b Dark | ONB-09, PRIV-02, ADR 0106, BE-17 |
| 14 Delete account: deleting and after (`ds05-15-delete-account-outcomes.dc.html`) | 14.4 Deleting: a Light, b Dark<br>14.5 Could not delete: a Light, b Dark<br>14.6 Offline: a Light, b Dark<br>14.7 Deleted: back to Welcome: a Light, b Dark | ONB-09, PRIV-02, ADR 0106, BE-17 |

## 3. How each line is met

| Line | Where |
|---|---|
| Done-when: each step of ONB-01 has an artboard | Step 1: board 1. Step 2: board 2. Step 3: board 3. Step 4: board 4. Step 5: board 5. Step 6: board 6. Step 7: board 7 (7.1) |
| Done-when: the under-13 path | 2.4 a to d |
| Done-when: the declined-notification path | 6.3 a to c (then step 7), with the re-offer in 6.4 |
| ONB-01, first question within 30 s | Taps on boards 1 to 4: 1 + 5 + 4 = 10 to the first question, no network wait in the flow until the quiz itself, which is untimed (spec 1.5). Timed in DS-10 and FE-10, not here |
| ONB-02 | Every board up to Today works as a guest; 7.1 offers "Skip for now"; nothing is gated on sign-in |
| ONB-03 | Board 10, with the three moments' copy |
| ONB-04 | Boards 7 and 8. Sign in with Apple joins Google with iOS (IOS-03) |
| ONB-05 | 9.1, and 9.2 (PROPOSED) |
| ONB-06, PRIV-01 | Board 2; 9.5 keeps the age screen for a new player who tried to sign in |
| ONB-07, PRF-05 | Boards 11 and 12 |
| ONB-08 | 1.1's "Sign in to my account", then 7.6, 9.3, 9.4, 9.5 |
| ONB-09, PRIV-02 | Boards 14 and 15 |
| NTF-01 | Board 6; 4.6 (leaving the first quiz skips the primer) |

## 4. Decisions

1. **The birth year is typed** on the numeric keypad, with no default (ruling 1). The example in the error ("like 1998") is fixed copy, well over the line for every player.
2. **The refusal is an End.** Its one action opens the privacy policy. The idle mascot is used: the sad one is for errors (DS-03 decision 23), and a refusal is not an error.
3. **Step 5's primary is "Set up reminders"**; on Android 12 and earlier it reads "Save your progress" and goes to step 7. Review answers stays as a tertiary; Share and Challenge a friend wait for Today (ruling 8).
4. **Step 7 has no branded primary.** Google's button and "Sign in with email" are equals, and "Skip for now" is a tertiary: the step is optional (ONB-02).
5. **The magic-link copy promises only that a link works once.** How long it lasts is BE-16's choice. "Send a new link" waits 30 s, so a double tap cannot send two.
6. **The username rules on screen** ("3 to 20 letters, numbers or underscores") are a proposal for BE-17 to confirm with the filter (ADR 0062).
7. **The avatar builder is native rows**, one per part, each opening the platform's single-choice dialog (gap G3, ruled). Its preview's label lists the parts in words. The avatar's ground stays neutral (DS-03 decision 31).
8. **Sign out is a sheet** with a destructive button; it ends on Welcome and deletes the device credential (ADR 0106).
9. **Only the primary stays pinned at the largest text size.** Secondary and tertiary actions scroll with the content there, so the content keeps room (critique findings 10 and 12).
10. **Error toasts carry Dismiss** and follow DS-03 13.4's motion. Cancelling Google's sheet is not an error and shows nothing.
11. **Deletion is two steps**: a screen that lists exactly what goes, then the alert. Board 14 is split in two (14 and 15) only because the canvas caps a board at 8000 px.

No new token and no new component (design standards §5). The platform text field is native under ADR 0110 (gap G1); Google's button follows Google's rules (gap G2), and its colours are Google's, not tokens.

## 5. Copy

Final copy is on the boards. The keys below are proposals for DS-11's copy spec (rule 4.7); every string with a number goes through Intl plural rules (L10N-09).

| Key | English |
|---|---|
| `onboarding.welcome.wordmark` | Octoday |
| `onboarding.welcome.title` | Two minutes a day to learn something new. |
| `onboarding.welcome.start` | Start your first quiz |
| `onboarding.welcome.signIn` | Sign in to my account |
| `onboarding.age.title` | What year were you born? |
| `onboarding.age.body` | We ask everyone this before they play. |
| `onboarding.age.field` | Birth year |
| `onboarding.age.next` | Pick your topics |
| `onboarding.age.incomplete` | Enter all four digits of the year. |
| `onboarding.age.invalid` | Check the year. Enter the year you were born, like 1998. |
| `onboarding.age.refused.title` | Octoday isn't for you yet |
| `onboarding.age.refused.body` | Octoday is for people aged 13 and over. Nothing about you has left this phone. |
| `onboarding.age.refused.privacy` | Read our privacy policy |
| `onboarding.interests.title` | Pick at least 3 topics |
| `onboarding.interests.body` | Your first quiz comes from these. You can change them any time. |
| `onboarding.interests.counter` | {picked} picked. Pick {more} more. / {picked} picked |
| `onboarding.interests.start` | Start my quiz |
| `onboarding.firstQuiz.slow` | Still loading |
| `onboarding.firstQuiz.error.title` | We couldn't start your quiz |
| `onboarding.firstQuiz.offline.title` | Your first quiz needs a connection |
| `onboarding.firstQuiz.offline.body` | It starts as soon as you're back online. Your topics are saved. |
| `onboarding.firstQuiz.leave.title` | Leave your first quiz? |
| `onboarding.firstQuiz.leave.body` | Your answers so far are saved. You can finish it from Today. |
| `onboarding.celebration.done` | Your first quiz is done. |
| `onboarding.celebration.streak` | Day 1. Your streak starts today. |
| `onboarding.celebration.next` | Set up reminders |
| `notifications.primer.title` | Want a nudge to play each day? |
| `notifications.primer.body` | We'll send one reminder a day at about {time}, and only if you haven't played yet. Change the time or turn it off any time in Settings. |
| `notifications.primer.allow` | Turn on reminders |
| `notifications.declined.toast` | Reminders are off. Turn them on in Settings. |
| `notifications.reoffer.streak` | Keep your {days}-day streak going |
| `notifications.reoffer.challenge` | Your challenge is on its way. Want a daily reminder to play? |
| `notifications.reoffer.freeze` | Your streak freeze just saved your streak. Want a daily reminder? |
| `account.save.title` | Save your progress |
| `account.save.body` | Sign in so your streak and XP are safe if you change phones. You can do this later in Settings. |
| `account.save.email` | Sign in with email |
| `account.save.skip` | Skip for now |
| `account.google.failed` | Google sign-in didn't work. Try again or use email. |
| `account.offline` | Signing in needs a connection. |
| `account.email.body` | We'll email you a link. Open it on this phone to sign in. |
| `account.email.send` | Email me a link |
| `account.email.invalid` | Check the address. It needs a name, an @ and a domain, like name@example.com. |
| `account.email.sent.title` | Check your email |
| `account.email.sent.body` | We sent a link to {email}. Open it on this phone. The link works once; on another device it asks you to open it here. |
| `account.email.resendIn` | You can send a new link in {seconds}. |
| `account.email.expired.title` | This link has expired |
| `account.linked.toast` | Signed in. Your streak and XP are saved. |
| `account.merged.body` | Your account already had a {days}-day streak and {xp} XP. Today's quiz and its {gained} XP were added to it. |
| `account.restore.error.title` | We couldn't get your progress |
| `account.noAccount.title` | No account uses this email yet |
| `account.prompt.streak` | You're on a 2-day streak. Sign in so it's safe if you change phones. |
| `account.prompt.challenge` | Your challenge is on its way. Sign in so your results stay with you. |
| `account.prompt.badge` | You earned your first badge. Sign in so you keep it. |
| `account.username.helper` | Others see this on challenges. 3 to 20 letters, numbers or underscores. |
| `account.username.taken` | Someone already has this name. Try another, or pick one below. |
| `account.username.refused` | This name can't be used. Try a different one. |
| `account.avatar.saveFailed` | We couldn't save your avatar. Check your connection and try again. |
| `notifications.reoffer.blocked` | Reminders are turned off for Octoday in your phone's settings. |
| `notifications.reoffer.openSettings` | Open Settings |
| `account.signIn.title` | Sign in |
| `account.signIn.body` | Sign in to get your streak, XP and badges back on this phone. |
| `account.email.disabledReason` | Enter your email to go on. |
| `account.email.sendFailed` | We couldn't send the link. Try again. |
| `account.username.disabledReason` | Choose an available name to save. |
| `account.username.checkFailed` | We couldn't check this name. It's checked again when you save. |
| `account.username.saveFailed` | We couldn't save your username. Try again. |
| `common.dismiss` | Dismiss |
| `account.signOut.title` | Sign out of Octoday? |
| `account.signOut.body` | Your progress stays saved to {email}. This phone goes back to the start, and you can sign in again any time. |
| `account.delete.title` | Deleting your account removes |
| `account.delete.final` | This happens at once and can't be undone. |
| `account.delete.alert.title` | Delete your account? |
| `account.delete.alert.body` | Your streak, XP, badges and username go at once. This can't be undone. |
| `account.delete.failed` | We couldn't delete your account. Nothing was deleted. |
| `account.delete.done` | Your account was deleted. |

## 6. Checks run

- Every board was rendered in headless Chrome at its own size. A script checked every frame for text outside its box, text outside the phone, overlapping text (each layer: screen, toast, dialog) and content taller than its screen. The last run found none. Every board is under the canvas's 8000 px limit.
- The same run measured where each pinned primary action starts: between 561 and 831 dp of 915 on every non-largest-text frame, so all sit in the lower half (design standards 1.6). On a 390 × 844 iPhone the same layouts put them at the same distance from the bottom.
- No colour on a phone is outside `tokens.json`, except the platform's own parts (keyboard, system permission dialog, Credential Manager sheet) and Google's button. Board furniture (the ground, captions, notes, orange markers) never ships. No new colour pair was added, so `contrast.mjs` was not re-run.

## 7. Open points for the PM

1. **The experience map's 7 taps to the first question** predate the 3-topic minimum (ONB-01 step 3) and the typed year (ruling 1): the path is now 10 taps (critique findings 1 and 24). The map's count needs updating at the fold-in; DS-10 and FE-10 time the 30 s.
2. **Proposed tickets.** PRIV-04's analytics-consent prompt (ruling 3: FE-20 and FE-21's, not drawn here), with a privacy link on the sign-in screens (critique finding 30). iPhone onboarding and account frames for the iOS phase (ruling 12). A visual avatar part grid, if the prototype sessions ask for it (G3), with DS-12's parts.
3. **§12.9's native list** gains the text field at the fold-in (ADR 0110).
4. **BE-16** settles 9.2 (merging an account that had progress) and how long a magic link lasts; **BE-17** settles 14.1's opponent view and timing, and the username rules shown on 11.1.
5. **DS-07** draws the Settings rows that lead to boards 11 to 15, and the send-confirmation home of the challenge prompt (board 10).

## 8. Not provable here

- Nothing has run on a simulator or an emulator: there is no app code. The themes, the largest text, the screen reader and Reduce Motion are proven on the boards only; FE-10 and FE-11 prove them on devices.
- The 30-second first question is an estimate; DS-10 and FE-10 time it.
- The mascot and avatar parts are stand-ins until DS-12. The system keyboard, permission dialog and Credential Manager sheet are drawn as stand-ins for the platform's own.
