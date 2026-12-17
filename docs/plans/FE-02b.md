# FE-02b The question screen: plan

**Ticket:** FE-02b, issue #171 · **Status:** Plan for approval · **Owner:** Frontend engineer · **Size:** M (the roadmap says L; section 9) · **Branch:** `feat/FE-02b-question-screen` · **ADR:** 0123, screens first (proposed)

**What you get.** On a phone, with the fake server on, you tap "Play today's quiz" on Today. You see a multiple-choice question, tap an answer, see whether it is right, read why, and go on to the next. After the last one you see your score and return to Today.

**Done when (proposed; replaces "each component renders in every state in the gallery"):** from Today, on the fake server, a player answers every `single_choice` question of the Global Daily, sees each result and explanation, reaches the end and returns to Today. It holds on an iOS simulator and an Android emulator, in light and dark, at the largest text size, and with a screen reader.

**Requirements:** PLAY-06, A11Y-01, A11Y-02, A11Y-03, A11Y-04, A11Y-05, A11Y-06, A11Y-07, and in part §9.2, §10.2, §10.4, §11.3, §12.9.

## 1. What the fixtures and boards say

I read the eight questions of the fake Global Daily and ran them through the installed engine.

| Fact | Effect on the plan |
|---|---|
| Three of the eight are `single_choice`: largest ocean, the Python one, symbol W. The rest are the four types that are out of scope | The quiz has 3 questions until FE-04 (question 1) |
| **No prompt, option or explanation holds an image block.** Pictures appear only as `image_choice` options, at `media.example.org`, which serves nothing | The image block leaves this ticket. The expected list had it |
| One of the three prompts holds a **code block** | Code comes in. The expected list didn't have it |
| The only maths is in a `type_answer` question | Maths leaves this ticket |
| No fixture uses bold, links, quotes or lists | They leave this ticket |
| Board 8.3 draws the session with no clock, the Untimed setting. ADR 0115 already makes it the default at the largest text | No timer is needed. This is a drawn state |
| The question card says "Question 1 of 3 · Geography" | No progress row is needed |
| The boards have icons for 8 domains in `ds-04/lib.mjs` and the other 3 in `ds-06/g-explore.mjs` | Copy all 11 into `icon.tsx` |
| The contract has no "get session by id" | The play screen finds the session in the query cache (section 3). No contract change is needed |
| The local API's only seeded daily is for 2027-01-04 | With the real API, Today shows its error state on any other date. Proposed ticket A |

Platform facts (Expo docs, 2026-12-17): `fullScreenModal` falls back to `modal` on Android, where Back closes it. A deep-linked modal needs `unstable_settings.anchor`, or there is nothing behind it. No new third-party dependency.

## 2. What is built

**Today**, behind a new flag `globalDaily` (off by default; the developer menu turns it on):
- Heading, "Play today's quiz", and the offline strip.
- Loading: `Skeleton`. Failure: `ErrorState` with Try again. Both exist.

**The question screen**, `/play/[sessionId]`, full screen with no tab bar:

| Moment | What shows | Board |
|---|---|---|
| Loading, slow, failed, offline | `Skeleton`, then `ErrorState` with Try again and Close | 7.1 to 7.4 |
| Question | Leave quiz (✕), the question card, the answers pinned in the lower half | 8.3, 8.5 |
| Tap, then 150 ms | Press and haptic; the chosen answer goes to ink, the rest dim | 8.8 |
| Result, 600 ms | Tick or cross with a word; the right answer is marked too; one haptic | 8.9, 8.10 |
| Explanation | The panel takes the answers' place; Next question is pinned | 8.12, 8.13 |
| Last question | The button reads "See results" | 8.15 |
| End | "2 of 3 correct" and Back to Today, drawn with `EmptyState` | none (section 4) |

At accessibility text sizes the question and answers are one page that scrolls, and nothing is pinned until Next question (ADR 0115).

**Components, only in the states above:**

| Component | States now |
|---|---|
| `Blocks` | Text and code. Any other block draws its words (alt text, spoken maths, list items), so nothing is ever blank |
| `QuestionView` | Short, long (over 90 characters), with code; any domain's paper |
| `AnswerButton` | Idle, pressed, focused, locked, correct, incorrect, revealed-correct, disabled |
| `ExplanationPanel` | Correct, incorrect; one or more sources. Always open in full |

Where DS-03 and DS-04 differ by a few points (card padding), follow DS-04: it is the later, approved screen. Answers sit 12 apart, as both draw them; DS-04's reach note says 8.

## 3. How it is built

```
apps/mobile/src/
  app/play/[sessionId].tsx            thin route; flag off goes to Today
  app/_layout.tsx                     the modal route, no header, no swipe; the anchor
  app/(tabs)/(today)/index.tsx        TodayScreen, or the placeholder when the flag is off
  features/daily/today-screen.tsx
  features/session/queries.ts         today's session, and the set it points at
  features/session/session-machine.ts
  features/session/play-screen.tsx    loading, error, the question, the end
  features/session/question-screen.tsx
  question-types/index.ts             the renderer map (QT-01)
  question-types/single-choice.tsx
  design-system/components/{blocks,question-view,answer-button,explanation-panel}.tsx
  lib/domains.ts                      domain slug to category token, icon and name
  features/gallery/entries/question.tsx
```

Small edits: `icon.tsx`, `haptics.ts` (`correct`, `wrong`), `flags.ts`, `en.json`, `capture-gallery.sh`, `unistyles.ts` (Menlo on iOS, and its `shortcut:` comment goes from `design-tokens`), `package.json` (`@repo/content-blocks`, for its types). Nothing in `packages/contracts` or `apps/api`.

**Data.**
- Today's query is `createSession` for the local date, which is get-or-create, so a retry is safe.
- The button opens `/play/<id>`. The play screen looks the id up in the cached sessions, then fetches the set by the session's own date and version. A quiz opened at 23:59 therefore survives midnight.
- An id that isn't in the cache shows the error with Close.

**The session machine.** It is the XState machine of ADR 0037 from the first day, with fewer states:

```
presenting --SUBMIT--> locked --150 ms--> revealing --600 ms--> explaining
explaining --NEXT--> presenting (next question) or finished
```

- It holds the questions, the index and one entry per answer: question id, answer, grade. Grading is the engine's `gradeAnswer`.
- The haptic fires on the transition into `revealing`, not from a component (§10.2).
- I ran this machine on xstate 5.33.4 with the three fixture questions: right, wrong and right graded correctly, and a second SUBMIT or NEXT did nothing.

**How it grows into FE-03 without a rewrite.** These states, events and the answer list stay. FE-03 adds:
- `intro` in front, `TIMEOUT` beside `SUBMIT`, `paused` around them, `finishing` where `finished` is;
- two fields per answer, `elapsedMs` and `pausedMs`, which makes it the completion's own shape;
- the snapshot adapter. Nothing is saved before then, so there is no old format to migrate.

**The renderer map.** A type gives two things: its answer zone and the right answer as text. The screen never names a type. The map is partial now; FE-04 makes it `satisfies Record<QuestionType, …>`, so a missing type fails the build (ADR 0020).

**Accessibility.**
- Focus moves to the question heading on each new question, and to the result heading when the explanation opens. That move is what speaks the result: "Incorrect. The answer is Pacific Ocean." (question 3).
- Answer labels carry the result: "Correct, your answer. Pacific Ocean."
- Largest text: the mark moves above the answer, as DS-03 8.1 draws it. Code wraps between tokens.
- Reduce Motion: fades of 150 ms, no rise and no scale.
- Source links are https, at least 48 high, and open in the in-app browser.

## 4. What is throwaway

| Thrown away | Size | When |
|---|---|---|
| The filter that keeps only types with a renderer, marked `shortcut:` | one line | FE-04's last type |
| The end screen on `EmptyState` | about 10 lines, 2 strings | Slice 2 |
| Today's heading and button. Its query, loading and error stay | about 15 lines | Slice 2 |

Two gaps are safe only because the flag is off in production: leaving loses the answers, with no "Leave quiz?" question (nothing is saved, so the board's "Your answers are saved" would be false), and nothing is sent to the API. **The flag stays off until FE-03, FE-04 and FE-07 are in.**

**Departures from the boards, accepted by the PM on 2026-12-17.** For the designer:

| Drawn | Built | Effect |
|---|---|---|
| DS-04, question boards: the four answers are a group named "Answers" | No group name | Only a screen reader could tell, and the question is read just before |
| DS-04 8.8, locked: the chosen answer "changes at once (opacity, fast)" | It fills at once, with no fade | None a player would notice; the board says both |
| DS-03 8.3 and 14.1: the question and explanation cards arrive in `base` (250 ms) on the `gentle` spring | A timed rise of 250 ms | That spring takes about 440 ms to settle, past the 300 ms of §15.2 |

## 5. The gallery

Each component keeps an entry, because ADR 0043's reason holds: an incorrect answer in high contrast is slow to reach by playing. It is kept light:
- One file, about 16 panels, only for states that exist. The answer panels are typed against the state union, so a new state with no panel fails the typecheck.
- The existing test and capture script cover it. No new tooling.
- A later ticket that adds a state adds its panel.

## 6. Order of work

1. `pnpm install`, the flag, the route, both queries, and Today's button opening a bare screen. Run it on a simulator.
2. The machine, test-first.
3. `Blocks` (text), `QuestionView`, `AnswerButton`, the renderer map. **Playable from here.**
4. The result, haptics, focus moves, Next question, the end.
5. `ExplanationPanel` and sources.
6. The code block.
7. Largest text, Reduce Motion, themes; the gallery entries.
8. Captures, the screen-reader pass, `pnpm verify`, `mattpocock-skills:code-review`, then `superpowers:verification-before-completion`.

Each step is its own commit.

## 7. Tests

| Test | Proves |
|---|---|
| `session-machine.test.ts` (fake timers) | The order and times of §10.4; a double tap and a double Next do nothing; no answer in a question's first 250 ms; right, wrong, last question; one haptic per reveal |
| `play-screen.test.tsx`, on the fake server | Today to the end and back: all three questions, the result words, the score. Loading; server errors, then Try again; offline; an unknown id |
| the same file, accessibility | Role, label and state of each answer before and after; focus on the question, then on the result; nothing pinned at font scale 3.2 |
| `answer-button.test.tsx` | The label in every state; a word and an icon with every result; disabled after the reveal; minimum height |
| `explanation-panel.test.tsx` | The heading label; each source is a link that opens the browser |
| `blocks.test.tsx` | Code tokens, an unknown token kind, code with no rendering, and the words of every other block type |
| `today-screen.test.tsx` | Flag off shows the placeholder; loading, error, offline; the button opens the session |
| `domains.test.ts` | Every domain in the fixtures has a colour, an icon and a name |
| `gallery.test.tsx` (exists) | Every panel renders in four themes at both text sizes |

## 8. How each line is proven

| Line | Proof |
|---|---|
| Done-when, the loop | `play-screen.test.tsx`; a screen recording on each platform |
| Themes and largest text (A11Y-03, A11Y-06) | Photos of question, result and explanation: light and dark, default and largest, both platforms. Gallery sheets in four themes. `contrast.mjs` output |
| Screen reader (A11Y-01, A11Y-02) | The label and focus tests; a TalkBack pass on the emulator. VoiceOver needs the owner's phone: a short checklist goes in the report |
| A11Y-04 | Reduce Motion tests; one run with it on. The timer's half of the requirement is FE-03's |
| A11Y-05, A11Y-07 | Word, icon and height tests; one greyscale sheet |
| PLAY-06 | Explanation tests and photos |

**Edge cases.** Empty: the set has no type we can draw, so the error shows. Error, offline, slow: the fake's scenarios. Duplicate: double tap, double Next. Time: midnight between Today and play. Not reachable yet: pause, resume and DST on the clock (FE-03).

## 9. Size

**M, one pull request.** One package, no contract or schema change, no auth or privacy risk. I estimate 130k to 160k tokens for one builder. That is a judgement, not a measurement. FE-02a built many more parts in one pull request. I still recommend the independent review, because this is the first machine and the first real screen.

**If the builder passes about 150k before step 6, stop there and ship steps 1 to 5.** Code then draws as plain text and comes next. Every stopping point from step 4 leaves a playable quiz.

## 10. Where the rest of the old scope goes

"Slice 2" and "slice 3" are section 11.

| Old ticket | Item | Goes to |
|---|---|---|
| FE-02b | Image block (loading, slow, failed, Reload picture) and the `expo-image` wrapper; maths; inline marks and links; quote; list; code's scroll indicator and ↪ mark | FE-04 |
| | `AnswerButton`: pictures, maths and inline code, `selected`, key hints | FE-04 |
| | `AnswerButton`: larger (A11Y-12) | FE-20 |
| | `ExplanationPanel`: Read more and its two-line clamp, rich blocks | FE-04 |
| | `ExplanationPanel`: time's up | Slice 3 (FE-03) |
| | `ExplanationPanel`: Report a problem | FE-16 |
| FE-02c | Duration helper and its Hermes probe, StatusTag, StreakFlame, DailyCard, ResultSummary | Slice 2 (FE-02c) |
| | DailyCard in progress; TimerRing, TimerBar, ProgressSegments | Slice 3 (FE-03) |
| | DailyCard and ResultSummary: waiting to sync, could not sync, rank, XP row | FE-06 |
| | ResultSummary: Daily 5, badge, XP bar; StreakFlame's milestone | FE-12 |
| | ResultSummary: category quiz · challenge | FE-15 · FE-17, as before |
| FE-03 | **Comes here:** `presenting` to `explaining`, the answer rhythm, two haptics, focus moves | FE-02b |
| | Intro, timing, warning and tick, time's up, points, sound, pause, Leave quiz question, snapshot and resume, `finishing`, preloading, auto-advance, Untimed as a real setting | Slice 3 (FE-03) |
| FE-04 | **Comes here:** the renderer map, `single_choice`, the pinned and the scrolling layouts | FE-02b |
| | The other four types, zoom, keyboard, tablet layout, the non-drag path | FE-04 |

## 11. The next two slices

**Slice 2: Today and the result (FE-02c, issue #172, re-scoped). Size L.**
- Today's real card, available, completed and next unlock with the countdown, plus the streak in the header.
- After the last question, the real result screen: score, marks, time and streak, with Back to Today as its one action until FE-12 and FE-16 bring the others.
- The finished result is kept on the phone so the card can show it; FE-07's outbox takes that over.
- Usable result: the whole daily loop, from Today back to Today, looks like the product.

**Slice 3: the timed session (FE-03, re-scoped). Size L, two pull requests.**
- a. The 3-2-1, the ring and bar, the progress row, points, time's up, sound.
- b. Pause, the Leave quiz question, resume after the app is killed, and the card in progress.

I put Today first because it needs no timer, and it replaces the two plainest screens people will see. FE-04 needs only this ticket, so it can run beside either slice. It is now too big for one pull request. I suggest FE-04a (true or false, pictures, all blocks) and FE-04b (typed answers, ordering, keyboard).

**Changes the roadmap rows need** (the PM makes them):

| Row | Change |
|---|---|
| FE-02b | Title "The question screen"; M; the done-when above; spec gains §9.2, §10.2 and §10.4 in part, and A11Y-02 |
| FE-02c | Title "Today and the result"; depends on FE-02b, not FE-02a; spec gains §9.1, DLY-04 in part, and loses §10.3; done-when: "a player finishes the daily on the fake server, sees the result, and Today shows it as completed, then the countdown" |
| FE-03 | Depends on FE-02b, not FE-02b and FE-02c, except the card in progress, which needs FE-02c; gains TimerRing, TimerBar, ProgressSegments and §12.9 |
| FE-04 | Depends on FE-02b, not FE-03; gains the blocks, picture answers and Read more; §11.3. Whichever of FE-03 and FE-04 merges second adds time's up to the new types |
| FE-06 | Dependencies unchanged; keeps the real API, rank, XP and sync states on the screens slice 2 built |
| FE-16, FE-20 | Gain Report a problem; gain the larger answer button |
| Traceability | A11Y-02 gains FE-02b; A11Y-04's timer half moves from FE-02c to FE-03; §11.3 and QT-04 stay open on FE-04; L10N-09 stays on FE-02c; DLY-04 gains FE-02c and FE-03 |

## 12. Questions for the PM

None changes the product, so this is not `NEEDS GRILLING`.

1. **The daily shows 3 questions, not 8, until FE-04. Accept?** Recommended: yes, and the counter says "of 3". The alternative is a "coming soon" card for the other five, which is more to build and to throw away.
2. **`true_false` uses the same tile with two fixed answers. Add it now for a fourth question?** Recommended: no. Your brief leaves it out, and it is a good first commit for FE-04.
3. **How is the result spoken?** DS-04 8.9 announces it at the reveal, then moves focus to a heading that says it again 600 ms later. DS-03 14.1 says it once, through the focus move. Recommended: DS-03's, because the second would cut off the first. The UI designer should confirm.
4. **Is Today and the result the right slice 2?** Recommended: yes. If the owner would rather feel the clock first, slices 2 and 3 can swap; only the card in progress then waits.

## 13. Proposed tickets

- **A. A daily for today in the local seed** (BE, S): the only seeded daily is for 2027-01-04, so a developer on the real API can't play one.
