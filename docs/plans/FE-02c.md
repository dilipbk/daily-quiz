# FE-02c Today and the result: plan

**Ticket:** FE-02c, issue #172 · **Status:** Plan for approval · **Owner:** Frontend engineer · **Size:** L, one pull request (section 9) · **Branch:** `feat/FE-02c-today-and-result` · **ADR:** 0126, how durations are written (section 3)

**What you get.** Today shows the daily card on its category's paper, and your streak in the header. You play, and the last question leads to a real result: the score, a mark for each question, your time and your streak. Back on Today the card says "2 of 3 correct. Done for today." The next time you come to Today it counts down to the next quiz. At midnight the new quiz is there.

**Done when:** a player finishes the daily on the fake server and sees the result, and Today shows it as completed, then the countdown.

**Requirements:** A11Y-01, A11Y-03, A11Y-05, A11Y-06, A11Y-07, L10N-09; in part §9.1, §12.9, DLY-04 and A11Y-04 (the timer's half is FE-03's).

## 1. What I found

| Fact | Effect |
|---|---|
| **Unit formatting is wrong on the iPhone.** On React Native 0.88.1's own Hermes, run in the iOS simulator runtime, `Intl.NumberFormat` writes 7 hours as "25,200s" and 42 minutes as "2,520 seconds" | FE-02's decision D6 can't be used (section 3) |
| `Intl.ListFormat` and `Intl.DurationFormat` are missing there. Percent, dates and plurals work | The marks are read as a plain list with commas |
| **The fake server gives every date the same session**, `session-0001` of 2026-11-21 | Today could never match its result to a date, and midnight would change nothing. The fake must answer for the date asked |
| A session holds no subject and no length. They are in the question set | Today loads the set too. The quiz then opens at once, and still opens if the connection drops |
| The streak comes from `GET /me/progress`, and nothing is sent to the server until FE-07 | The phone adds today's day itself (section 3) |
| Board 4 and DS-04's ruling 1: "completed" shows in the visit that finished the quiz, and the countdown from the next visit | Built as ruled |
| The boards' other parts of Today (Daily 5, goal ring, "Your turn", avatar) and the completed card's two buttons belong to later tickets | Not built. The completed card has no button for now |

## 2. What is built

**Today's card**

| State | What shows | Board |
|---|---|---|
| Loading, slow, failed, offline with nothing saved | As now: `Skeleton`, `ErrorState` | 5.1 to 5.5 |
| Available | "Geography and 2 more subjects", "Today's quiz", "3 questions · about 1 minute", Play today's quiz, the mascot and its fan of cards | 1.1 |
| Completed | "2 of 3 correct", "Done for today", the marks, "1 day in a row" | 3.1 |
| Next unlock | "Next quiz in", "7 hr, 42 min", "Today: 2 of 3 correct · 1 day in a row", See today's result | 4.1, 4.2 |

It counts 3 questions, not 8, until FE-04 draws the other types.

**The header:** the flame and the day count: an outline before you play, solid after. After a streak freeze it adds the tag "Frozen" (the fake server has that player). It isn't a button: the streak screen is V1. If the streak can't load, the header leaves it out and the rest of Today works.

**The result:** "Global Daily", "2 of 3", "67% correct", the marks, the mascot, then two rows, Time and Streak. Back to Today is pinned.

**Components, only in these states:** `DailyCard` (available, completed, next unlock), `ResultSummary` (Global Daily), `StreakFlame` (inactive, lit, frozen), `StatusTag` (neutral), and one shared row of marks. `Mascot` gains a paper's colours. Each gets gallery panels.

## 3. How it works

**The finished result.** One small record per finished daily: session id, date, the date it counts for, subject, marks, time.
- It is saved in the phone's own store (MMKV) at the tap on See results, before the result is drawn.
- It is not in the query cache, so an app update or a cleared cache can't offer the same quiz twice.
- It is emptied when the player changes, beside the cache's own clear. Dates that are over everywhere are dropped at the next save.
- **FE-07 replaces one file**, `finished.ts`: one function saves, one hook reads. Nothing else knows how it is kept.

**One screen, no new route.** `/play/<id>` of a finished session draws its result. The end of a quiz, See today's result and an old link all use that one rule, so a finished daily can't be played again. Spec §8.3's `/results/<id>` can come with FE-12 or FE-16, when the result has more than one way out.

**Completed, then countdown.** Today remembers, in memory only, which result it has already shown. Leaving Today or the app marks it as shown. A killed app has no memory, so it opens on the countdown.

**The clock.** Today wakes once a minute, on the minute, and works out the date and the minutes left from the device's clock and zone. "Minutes left" comes from a new function in `game-rules`, `nextDateAt(instant, timeZone)`, which finds when the local date changes using the existing `localDateOf`.

**The streak.** `optimisticStreak` in `game-rules`: the server's count, plus one if today isn't counted yet. Known limit: two days played in a row with nothing sent still add one, until FE-07 sends them.

**Time.** The session machine gives each answer its `elapsedMs`, the field the completion already has and FE-03 needs.

**Durations (ADR 0126).** They are messages in `en.json`: "{hours} hr, {minutes} min" to see and "7 hours, 42 minutes" to hear. `Intl` still writes the numbers and picks the plurals, and I ran both forms through our message library. The polyfill FE-02 named uses the same unit and list formatting (ECMA-402), so it would need polyfills for those too. A language added in V1 translates these like any other text. The old probe `probeDurationFormat`, which always fails, is removed, so the Hermes checks pass again.

**Parts that come and go (FE-24's finding, pull request 199).** A part drawn only sometimes inside a mounted component can come back in the old theme's colours. So each such part is its own component and mounts afresh: each state of the card, the "Frozen" tag, the snowflake, and the result's streak row.

```
packages/game-rules/src/        local-date.ts (nextDateAt) · streak.ts (optimisticStreak)
packages/contracts/src/fake/    index.ts: a Global Daily session for the date asked
apps/mobile/src/
  features/daily/               today-screen.tsx · use-local-day.ts · streak-header.tsx
  features/session/             finished.ts · result-screen.tsx · queries.ts (progress)
                                session-machine.ts · play-screen.tsx · question-screen.tsx
  design-system/components/     daily-card · result-summary · result-marks · streak-flame
                                status-tag · mascot · icon · index
  lib/                          i18n/duration.ts · storage.ts · api/query-client.ts (clears it)
  app/(tabs)/(today)/_layout.tsx
  features/gallery/             entries/daily.tsx · index.tsx · scripts/capture-gallery.sh
```

No new dependency. No change to a contract or to the API. None of FE-24's four files is touched.

## 4. The hard cases

| Case | What happens |
|---|---|
| **Midnight, Today open** | The card becomes the new day's, and the flame an outline. "Today's quiz is ready." is said once |
| Last minute | "Less than 1 min". No seconds |
| Midnight during a quiz | It can be finished and its result shows. Today then offers the new day's quiz. The streak counts the day it was finished (STK-03) |
| **Another time zone** | The card follows the phone's date. Flying west after midnight goes back to a date that may be finished, so the last few dates are kept, not only the latest |
| **DST** | The countdown is the real time left, so a 23-hour day shows an hour less. Tested where midnight itself is skipped |
| **App killed after finishing** | The result is saved: countdown, with See today's result. Killed on the last explanation, before See results, it isn't: the quiz starts again until FE-03 saves progress |
| App asleep in the background | It works everything out again on return |
| **New guest, sign-out, another scenario** | The result goes with the player. One rare gap: if the guest is replaced during a quiz, that quiz's result counts for the new guest |
| **Cleared cache, app update** | The result stays |
| **Offline** | Completed, countdown and result need no network. The streak is the last one known |
| Double tap on See results | One record: saving the same session again replaces it |
| **Largest text** | Title, then the button, then the rest, then the art. Buttons wrap. The header's count stops at 1.6 times, as DS-04 draws it, because a native bar has a fixed height |
| Reduce Motion | One fade of 150 ms |
| **Theme changed while a part is hidden** | It comes back in the new theme's colours (section 3) |

**Screen reader and the countdown.** The card is read as one item: "Next quiz in 7 hours, 42 minutes. Today: 2 of 3 correct. 1 day in a row." The words change each minute in silence: it is plain text, not a timer, and not a live region. After the result, focus goes to the card and it is read once.

## 5. Departures from the boards

| Drawn | Built | Why |
|---|---|---|
| The date under the title "Today" in the header | The first line of the page | The native header has no second line on both platforms |
| A native bar "Results" with Back | No bar; Back to Today, and Android's Back | One way out until FE-16. The quiz screen has no bar either |
| `StreakFlame` "at risk", with a tag (DS-03) | The plain outline, "Not played yet today." | DS-04, the later board, draws it so |
| Focus moves to the card when midnight removes See today's result | Left to the platform | Checked in the TalkBack pass |

## 6. Order of work

1. The fake server's date, `nextDateAt`, `optimisticStreak`, test-first. ADR 0126 and the duration messages.
2. The record, `elapsedMs`, and a plain result at `/play/<id>`. Run it on a simulator.
3. `ResultSummary` and the marks. **The end is real from here.**
4. `DailyCard` in three states, and the minute clock. **The done-when holds from here.**
5. `StreakFlame`, `StatusTag`, the header.
6. Focus, the midnight announcement, largest text, themes, gallery.
7. Captures, the TalkBack pass, `pnpm verify`, `mattpocock-skills:code-review`, then `superpowers:verification-before-completion`.

Each step is its own commit.

## 7. Tests

| Test | Proves |
|---|---|
| `game-rules`: `local-date`, `streak` | The next date in Kathmandu, +14:00, both clock changes in Los Angeles, and a zone that skips midnight. The streak before, after and on a day already counted |
| `contracts`: `fake.test.ts` | Each date gets its own session, and it parses |
| `duration.test.ts` | Both forms, 0 and 1 of each unit, under a minute, the pseudo-locale |
| `finished.test.ts` | Saved and read back from the store; the same session twice; old dates dropped; a cleared cache keeps it; a new player doesn't have it |
| `session-machine.test.ts` | `elapsedMs` of each answer, without the explanation |
| `play-screen.test.tsx` | The whole done-when: play, result, completed, leave, countdown, See today's result. A finished quiz opens its result. Focus on the score, then on the card |
| `today-screen.test.tsx` (new) | Each card state; the minute; 23:59 to 00:00; a zone change; a fresh start with a saved result; offline; the streak failing alone; no announcement as minutes pass |
| `daily.test.tsx` (new, components) | Role, label and state of each part in each state; a word beside every mark; the reading order at font scale 3.2 |
| `gallery.test.tsx` (exists) | Every panel in four themes at both text sizes |

Once pull request 199 merges, Jest compiles with the React Compiler. A test that changes a mock then unmounts and renders again, instead of only rerendering. I write them that way from the start.

## 8. How each line is proven

| Line | Proof |
|---|---|
| Finishes and sees the result | `play-screen.test.tsx`; a recording on an iOS simulator and an Android emulator |
| Completed, then the countdown | The same; the app killed and reopened on both; an emulator with its clock moved over midnight and its zone changed |
| Themes, largest text | Photos of the three cards and the result: light, dark, default and largest, both platforms. Gallery sheets in four themes. `contrast.mjs` |
| Theme change while a part is hidden | On a simulator and an emulator: change the theme on the countdown, then look at the available card after midnight; change it on the available card, then finish. The same for the streak row and the tag |
| Screen reader | Label and focus tests; a TalkBack pass that stays on the countdown for three minutes. VoiceOver, and a zone change on an iPhone, go in the owner's checklist |
| L10N-09 | `duration.test.ts`; "7 hr, 42 min" photographed on both platforms |

## 9. Size

**L, one pull request.** It crosses three packages, but the changes outside the app are two small functions and one case in the fake server, and they have no use without the screens. If it grows past what one review can hold, the cut is after step 4: the header streak becomes a second pull request.

## 10. Questions

**For the owner**

1. **What does "Time" count?** Either the time the questions were open, or everything from the first question to the last tap, reading the explanations included. Recommended: only the questions. Reading an explanation shouldn't make you look slow, and a challenge between two friends will compare this number. Until FE-03 adds pause, leaving the app in the middle of a question still counts.
2. **Does switching to another app count as leaving Today?** Recommended: yes. You come back to the countdown, not to "Done for today".

**For the PM**

3. **ADR 0126: accept messages for durations, with no polyfill?** Recommended: yes. FE-02's D6 said to stop and ask you here.
4. **"See today's result" on the countdown card.** Your scope doesn't name it and board 4.1 draws it. Recommended: build it. It is one button, and without it a saved result can't be seen again.
5. **"About N minutes"** has no rule. Recommended: 15 seconds a question, rounded, at least 1. That gives the boards' 2 minutes for 8.
6. **When is the mascot calm instead of cheering?** The ruling says "a low score" with no number. Recommended: under half right. The UI designer can change it.

None of these stops steps 1 to 5: each is a small change.

## 11. Proposed tickets

None new. For FE-07's brief: replace `finished.ts`, keep its rule that a change of player empties it, and decide what happens to an unsent result then. For FE-06's: a daily finished on another device arrives as `session.result`, which this card doesn't read yet.
