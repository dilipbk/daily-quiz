# FE-26 PR 1 device evidence (2026-12-20)

What PR 1 shows on a simulator and an emulator: Today with its modules, the goal picker, the Daily 5, the loading states (DS-04 5.1 to 5.3) and the username screen (DS-05 board 11). Development build, the fake server's scenarios, Metro from this branch on port 8084.

Devices: Android emulator `FE04b_Phone` (API 36) and iPhone 17 Pro simulator (iOS 26.5). Each state was captured in light, dark and at the largest text size (Android font scale 2.0; iOS accessibility XXXL). File names are `<platform>-<state>-<light|dark|largest>.jpg`.

## Android: every PR 1 state

| State | Scenario | Files |
|---|---|---|
| 1.2 Today, a new player: daily card, More for today, Daily 5, Daily goal | New player | `android-1.2-today-*` |
| Daily goal picker (Compose dialog, radio rows) | New player | `android-6-goal-picker-*` |
| Goal met: the ring full, "Goal met · 60 XP today" | Goal met | `android-6-goal-met-*` (largest: scrolled to the card) |
| Daily 5 played: "Done for today · 4 of 5 correct" | Daily 5 played | `android-d5-played-*` |
| 5.1 skeleton, then "Loading…" at 3 s (cold start, nothing kept) | Slow network | `android-5.1-skeleton-*`, `android-5.1-loading-*` |
| 5.2 "Still loading. Check your connection." and Try again at 6 s | Slow network | `android-5.2-slow-light`, `android-5.2-slow-dark` |
| 5.3 couldn't load: the error card with Try again | Server errors | `android-5.3-error-*` |
| 11.1 username screen, empty field and the rules | New player | `android-11.1-username-*` |
| 11.2 Checking… | Slow network | `android-11.2-checking-*` |
| 11.3 Available, Save enabled | New player | `android-11.3-available-*` |
| 11.4 Taken, with three suggestions | New player ("Sam") | `android-11.4-taken-*` |
| 11.5 Not allowed | New player ("Sam_xx") | `android-11.5-notallowed-*` |
| 11.6a Couldn't check, Save still enabled | Server errors | `android-11.6a-checkfailed-*` |
| 11.7 Offline: notice, field disabled, Save disabled | wifi and data off | `android-11.7-offline-*` |

At font scale 2.0 the skeleton reached "Loading…" but not the 6 s stage within the burst; Jest covers the stages (`today-screen.test.tsx`, "Today while the daily loads"). The floating panel on the left of the username shots is the emulator's keyboard toolbar, not the app.

## iOS: Today, the username screen and the goal dialog

| State | Files |
|---|---|
| 1.2 Today | `ios-1.2-today-*` |
| 11.1 username screen: a chevron-only back button; at the largest size the name takes the whole width | `ios-11.1-username-*` |
| Daily goal dialog (SwiftUI `ConfirmationDialog`, shown as a popover from the card); choosing Serious changed the card to "0 of 100 XP today" | `ios-6-goal-picker-*` |

The other username states share their layout with Android and are covered by `username-screen.test.tsx`.

## Screen readers

**iOS (accessibility tree, as VoiceOver reads it).** Today: streak badge, "Today", the date, the daily card's subjects, title and length, "Play today's quiz", "More for today", "Play Daily 5. 5 questions picked for you, about 1 minute.", "Daily goal. 0 of 50 XP today. Opens the goal choices.", then the tab bar. That follows spec §9.1. The goal dialog reads its title, its body and one button per goal, with the current one marked "(your goal)". Username: back button "Today", "Your username now: QuietFalcon42", "New username", the rules, "Save username".

Found and fixed here: the goal dialog's empty anchor was a blank element after the Daily goal card, and the username screen's back button read "(tabs)".

**Android, TalkBack: partial.** TalkBack 15 was turned on with `settings put secure enabled_accessibility_services`. Its focus landed on the Daily 5 intro heading and on the username field. Swipes can't be sent to TalkBack from here: `adb input` events bypass touch exploration. The order below is the one `uiautomator` lists, which TalkBack follows. Today: Tools, streak, "Play today's quiz", "Play Daily 5. …", "Daily goal. 0 of 50 XP today. Opens the goal choices.", the tabs. Username: "Navigate up", "Your username now: QuietFalcon42", "New username", "Save username". TalkBack was turned off right after.

## Not shown here

- Username card 1.3 on Today: it appears only after the daily is finished, so it wasn't captured on a device. Jest covers it (`today-screen.test.tsx`).
- The dev-only LogBox toast "multiple navigation containers" appears after deep links and was dismissed before each shot.
