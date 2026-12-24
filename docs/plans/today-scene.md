# Today as one full-page scene: the plan

**Status:** approved by the owner on 2026-12-23. No issue is open yet, no code is written, and `docs/roadmap.md` is unchanged.
**Builds:** ADR 0137, on ADR 0136. **Design:** the canvas "Octoday home, from zero" (private to the owner), version `1797964311-dcb5` (2026-12-23).
**Changed on 2026-12-23:** the owner asked for the whole Today screen to be built in one go. The first version of this plan split it into seven tickets; this one doesn't.

## 1. In short

- **One ticket builds the new Today: FE-30, size L, one branch, one pull request.** It holds the art and colours, the data, the picture, Play, the seabed, the five player types, every state, the movement, Android's floating bar and every amendment ADR 0137 lists. The old Today is deleted in the same pull request.
- It takes in three open tickets: what is left of FE-26 (#212), FE-28 (#217) and FE-29 (#219).
- Only the real server is separate, because the screen is complete without it: BE-30 (the server's side of the new data), then FE-06 (Today on staging and the device pass).
- The work is ordered in nine steps on the branch. An independent reviewer checks it three times on the way, not once at the end.
- The biggest risks are movement on a cheap Android phone and the size of the pull request. Section 8 says what we do about each.

## 2. What I found

| Fact | What it means for the plan |
|---|---|
| The artwork is only on the canvas. No file in the repository can draw it | Step 1 brings it in (section 6) |
| The live board already moves each arm by a turn and a stretch about the shoulder. It draws an arm's outline once for each state, with one function, `armGeo` | The app can do the same: transforms only, as ADR 0137 decision 10 says |
| On Android, `react-native-svg` paints a whole `Svg` into one bitmap again whenever anything inside it changes (`SvgView.java`). iPhone also redraws the whole view | One big moving `Svg` would repaint the full page on every frame. Each moving part needs its own small `Svg` inside an animated view |
| Octo's shading uses six colours that are not in `tokens.json`. They are mixes of Octo's own steps | The token build works them out, so the app holds no raw colour and no colour maths |
| The API tells the app only the streak, the best streak and the last date played. The five player types also need the days played and whether a Global Daily was ever finished | Step 2 adds them with fake data. The server already stores the dates |
| Three lines on the boards have no data either: "You beat 72% of players yesterday", "one of your topics", and Maya's points before you play | Step 2 adds them too |
| `streak.status` can already be `at_risk`. There it means "not played yet today" | It is not the "At risk" of ADR 0137 decision 9. That one is a new rule in the app |
| Both platforms' tab bars sit over the picture. The installed router gives no way that I could find to read the height of iPhone's bar | Step 5 proves "16 points above the bar" on the simulator before anything else. The first thing to try is a safe-area provider inside the tab. Proven on 2026-12-23: on iPhone 17 Pro (iOS 26.5) it reports 83, the bar included, and Play drawn at 83 + 16 ends exactly 16 points above the bar (`FE-30-evidence/step-5-play-16-above-ios-bar.jpg`) |
| Share, the comparison, Review answers, sending a challenge, Explore and Profile are not built | Section 5 says where each tap goes until they are |
| The username card ("Keep this name") has no place on the new boards or in ADR 0137 | It moves to Profile in this build |
| A finished Daily 5 is played and shown its result, but never sent (issue #219) | Without it the sea would not rise and "That's today done" could not be reached by playing. So FE-29 is part of this build |
| The canvas has 42 boards, and the 32 I downloaded are already 7.6 MB of drawings | The repository gets the drawings, one small file each, not the boards |
| The repository is public today (checked on 2026-12-23) | Pushing the branch publishes the artwork, before any merge. The owner accepts this (section 12) |

## 3. The tickets, as draft roadmap rows

FE-30 holds ADR 0138 (how the scene is drawn) and ADR 0139 (the shape of `GET /me/today`). BE-30's ID is still a proposal.

| ID | Ticket | Owner | Size | Depends on | Spec | Done when |
|---|---|---|---|---|---|---|
| FE-30 | The new Today, whole and in one pull request, on the fake server (ADR 0137, ADR 0136, `docs/plans/today-scene.md`): the scene with Octo's art and movement, the ten `today` tokens, the streak and the picture on the sky, the goal as the sea level, Play and its order, the seabed objects, the five player types, the sync states here and on the result screen, a finished Daily 5 sent through the outbox, Continue as Explore's first row, Android's floating bar on every tab, and the old Today deleted. Takes in FE-26's third part, FE-28 and FE-29 | FE | L | none | §9.1, §9.4, DLY-04, DLY-06, D5-01, XP-03, STK-01 to STK-04, CHL-03, PLAY-07, RES-05, OFF-06, §12.1, §12.2, §12.5, §12.8, §12.9, A11Y-01 to A11Y-07 | One tap on Play opens the first question; every screen on the canvas has a fake scenario and matches the app on the simulator and the emulator, in light, dark and high contrast; at iPhone AX5 and Android 200% Play is whole on the first screen and all text can be read; the reader's order matches the `Reading` board; Octo is still under Reduce Motion; the phone numbers of the plan are met or the agreed fallback is on; no code of the old Today is left; every amendment ADR 0137 lists is made |
| BE-30 | The server's side of Today's data: `GET /me/today` from the stored dates and results | BE | S | FE-30 | STK-01, STK-03, DLY-06 | The endpoint stays inside its query budget; another player's data can't be read; an integration test covers each player type |
| FE-06 | (new scope, issue #68) Today on staging: run the new Today and the Global Daily loop on the real API and hand over the G2 device pass | FE | S | FE-30, BE-30 | DLY-02, DLY-03, DLY-04, DLY-06, RES-05, §9.1 | The loop completes on the simulator and the emulator against staging; the build and checklist for the G2 device pass are with the owner |

**Why these two are apart.** The screen is complete without them: ADR 0128 has every screen built on the fake server first and wired later. Neither changes how Today looks. I found nothing else that must land apart.

**One rule of ADR 0128 gives way.** It says a new data shape lands first, in its own small ticket. Here the shape lands inside FE-30, so BE-30 can't start until FE-30 is merged. FE-30's ADR records the exception.

**Model.** FE-30: Fable 5.2, and Opus 5.6 for the plainer steps 1, 2, 3 and 7. Reviews: Fable 5.2 in a fresh session. BE-30 and FE-06: Sonnet 5.6.

## 4. The one build, step by step

Branch `feat/FE-30-today-scene`, opened early as a draft pull request. Each step is one or a few commits, leaves `pnpm verify` green, and can be read alone. Nothing reaches `main` until all nine are done.

| Step | What it adds | Proven by |
|---|---|---|
| 0 | **The phone test,** on a throwaway branch that is never merged (section 7). Put off: on 2026-12-23 the owner said "dont worry about real phone test now", so step 5 goes ahead without it | Still owed: the measured numbers, in ADR 0138 |
| 1 ✓ | **Art and colours:** the drawings, the script that turns them into data, the ten `today` tokens for 11 subjects and four themes, `motion.idle`, `motion.stagger` | A script compares all 440 `today` values with the `Colours` board; `contrast.txt` holds the new pairs and all pass; three boards drawn again from the data look the same |
| 2 ✓ | **Data and rules:** `GET /me/today` and the opponent's points in `packages/contracts`, with fixtures; one fake player for each type; the player-type rule in `packages/game-rules`; a finished Daily 5 sent through the outbox | Test-first. Any history and date gives exactly one type (property test); the limits of 7 days, 4 of 7 and 30 days are tested on both sides; a Daily 5 is sent once, also after a retry or a restart, counts toward the goal and credits the day once |
| 3 ✓ | **Android's floating bar** on all four tabs, solid on Explore, Compete and Profile | The emulator with both navigation styles and at 200%: the bar keeps one place, nothing hides behind it, it still hides with the keyboard. iPhone is unchanged |
| | **Review 1:** data, rules, sending, tokens, bar | |
| 4 ✓ | **What Play and the seabed hold,** as one pure function; "At risk"; the goal as a sea level | One test for each line of the `Rules` board's order table; Play never repeats an object |
| 5 ✓ | **The still picture and the Global Daily:** scene, Octo, sea, streak, your picture, headline, Play; before, part way, after, later that day; loading, slow, couldn't load, offline. It replaces the old Today | Board beside app, both platforms, three themes |
| 6 ✓ | **The seabed and the five player types;** the finished day, the goal met; Continue on Explore; "Keep this name" on Profile; the old Today's components deleted | The same; and the type holds until the next local date, also over midnight and a time-zone change |
| 7 ✓ | **Results on their way:** waiting to send, not sent with Try now, the rank arriving, the streak corrected, here and on the result screen (DS-04 17.16 to 17.18) | Each state is reached on the fake server; Try now keeps to a running `Retry-After`; each change is said once |
| | **Review 2:** the whole still screen. **The owner tries it** on the simulator | |
| 8 | **Movement and touch:** breathing, blinking, swaying; tapping and pulling Octo; the name of what it holds; things arriving; the sea rising | Every row of the `Rules` board's motion table, with its Reduce Motion version; no React render while Today waits; the phone numbers again, on the real screen |
| 9 | **The full pass and the documents:** every board again at the final commit, the edge cases of the team guide, the amendments of section 9 | Section 7's table, filled in. **Review 3:** the whole diff |

Steps 4 to 9 run in order. Steps 1 to 3 touch different files, so their order is free. ✓ marks a step that is built, with its proof in the pull request; it waits for its review.

**Sessions.** The ticket is too long for one session. Several sessions follow each other on the one branch, one writer at a time. Each ends with a green commit and ticks its step in this file.

**Which board is built in which step.** Every board has a place:

| Boards | Step |
|---|---|
| `Colours`, `Blind` | 1 |
| The order table on `Rules` | 4 |
| `Regular`, `Night`, `Contrast`, `Week`, `WeekContrast`, `Loading`, `LoadError`, `Slow`, `PartWay`, the Regular frames of `After`, `AfterContrast`, `SmallPhone`, `SmallPhones`, `LargestText`, `LargestEnd`, `LargeText`, `AndroidText`, `IPhone`, `Reading`, `Focused`, `Pressed`, `German`; the two offline states of `Offline` | 5 |
| `FirstDay`, `Building`, `Occasional`, `Returning`, `Kinds`, `AfterKinds`, `DailyDone`, `AllDone`, `Seabed`, `Streaks` except the last state, `Words` | 6 |
| The two sending states of `Offline`; the corrected streak | 7 |
| `Main` and the motion table on `Rules` | 8 |

### How the main parts work

**The player type (step 2).**
- The server sends dates, not counts: the dates played in the last 30 days, the number of days played, whether a Global Daily was ever finished, yesterday's score and rank, and the player's topics (empty until BE-10).
- The device can then work out the type at midnight or offline, and "2 of last 7 days" comes from the same dates. The last 7 days include today, as the boards show ("2" before playing, "3" after).
- A separate endpoint, not more fields on `/me/progress`: progress is also stored inside every finished result, and the API is untouched until BE-30. ADR 0131 did the same for the profile.
- The app saves the type with its date and reads it again only on the next date. With no data at all, Today shows the plain headline and no second line.

**Play and the seabed (step 4).** `primaryOf` becomes one pure function that returns what Play, the left place and the right place hold. Its test is the board's table. One query for each part stays, as ADR 0132 decided, so a slow challenge never holds up Play.

**The top of the picture.** The streak and your picture sit on the sky, as part of the scene. There is no header bar on either platform (ADR 0137 decision 6).

**Continue on Explore (step 6).** Today's Continue rows move to Explore as they are, on its empty page. FE-14 then builds Explore around them. Explore's tab is behind the `explore` flag, so Today must not be switched on for players while Explore is off, or an unfinished quiz could be out of reach.

**Largest text.** The page scrolls, and Play stays pinned above the bar with the seabed objects in one column behind it. Play is still read before the seabed objects.

**Details that are easy to miss.**
- A challenge shows points, not correct answers. On screen the bottle says only "Beat Maya"; "Beat Maya's 640 points" is its spoken name. The one visible line with points is "790 points to 640. Your Daily 5 is next", under "You beat Maya".
- "You beat Maya" is drawn in German (`German`). The designer also tried it in English at the largest text on both platforms and it fits, but `LargeText` and `AndroidText` don't show it. German at the largest text is not drawn. The builder checks both.
- On a small phone the sea rises 34 units, not 70, before the goal is met, so its number never meets the words. When the line under the headline wraps to two lines, the picture moves down and Octo shrinks a little more (`SmallPhones`, `Rules`; step 5).
- When the sea covers the page in the light theme, the phone's own clock and battery icons must turn white.
- "You beat Maya" shows once. It needs a played challenge, so until FE-17 it is reached only from a fake scenario.
- If yesterday's result has no rank (fewer than 20 other players, ADR 0121), the line gives the score: "You got 6 of 8 yesterday".
- Coming back from the eight, focus lands on "7 of 8", once.

## 5. Where each tap goes until its screen exists

Today is complete, but some screens it opens are not built. An object shows only when it has somewhere to go. In development it opens the nearest screen we have, and the ticket that builds the real one changes one line.

| Tap | Until then | Real screen |
|---|---|---|
| "7 of 8", "That's today done" | The result screen | FE-16 (Review answers) |
| Play a challenge, "You beat Maya", Challenge | Compete | FE-17 |
| Share | Hidden; its drawing and place are built, and a fake scenario shows them | FE-18 |
| Streak, your picture | Profile | FE-19 |
| Find another quiz | Explore, behind its flag | FE-14 |

**No flag for the new screen.** The old Today is replaced in the same pull request, so there is nothing to switch between. **Players see nothing yet:** `globalDaily` stays off for them, as now.

## 6. How the artwork gets into the app

1. Step 1 saves each drawing once, as one small SVG file, in `docs/design/checks/today/`, with the canvas version it came from. The repository then holds the source, not only a private canvas.
2. A script reads them and writes one data file: each drawing as paths, with colour names (`today.octo`, `cobalt.600`) in place of colour values. It fails on a colour it can't name.
3. The arms are the exception. Eight arms, two resting poses and three grips would be hundreds of long paths, so `armGeo`, one small function, moves into the app. A test compares its output with the canvas.
4. In the app each moving part is its own small `Svg` in an animated view: eight arms, eight held things, the body, the eyes, the sea. The parts that never move share one `Svg`.
5. All 11 subjects are drawn on the canvas already (`Week`), and so are the starfish, both bottles, the shell, the score card and today's eight as an object for Returning.

Not chosen: one full-page picture file for each state (11 subjects, four themes and many states, and no movement), and Rive (V1, §12.8).

## 7. How one large pull request is reviewed and proven

**Three reviews.** The team guide asks for one independent review on an L. One at the end would be too late for a screen this size, so a fresh reviewer, briefed with the ticket, ADR 0137 and the boards but never with the builder's report, reads the branch after step 3, after step 7 and after step 9. Findings are fixed before the next step starts. The third review covers the whole diff at the commit to be merged.

**Made easy to read.** The pull request lists the nine steps with their commits, boards and tests. Screenshots go in `docs/plans/FE-30-evidence/`, as for earlier tickets, made small. The generated art file is marked as generated, so GitHub folds it; the reviewer runs the script and checks that it writes the same file. Deleting the old Today is a commit of its own.

**The owner looks twice:** at the still screen after step 7, while changes are cheap, and at the finished one before the merge.

| What | iOS simulator | Android emulator | A real cheap Android |
|---|---|---|---|
| Every board beside the app, in light, dark and high contrast | yes | yes (L, and platform-specific code) | |
| Largest text: AX5, and 200% at 360 by 640 | yes | yes | |
| Play 16 points above the bar; small and large phone | yes, with the system's real bar | yes, both navigation styles | |
| Reading order, labels, what is said | the accessibility tree; VoiceOver waits for a device | TalkBack | TalkBack, in the owner's pass |
| Reduce Motion: Octo is still, all else fades | yes | yes | |
| No React render while waiting; movement stops when hidden | yes | yes | |
| **Frame rate, start-up time, memory** | no | no: an emulator uses the Mac's processor | **yes** |

**The phone test (step 0).** A bare page with the sea, eight arms and the body moving runs for 60 seconds in a release build on a phone of the Galaxy A14 class (§15.1). It passes with all of these:

- 60 frames a second while Octo idles, and no frame over 50 ms;
- Today can be tapped within 2.0 s of a cold start, for 3 starts in 4 (§15.2). The first picture is still; the movement starts after it;
- memory stays under 300 MB.

Its shapes are plain test shapes, so it doesn't wait for the artwork. Step 5 was to wait for it, because it decides how the scene is drawn; the owner lifted that on 2026-12-23 (section 12), and ADR 0138 keeps the art apart from the drawing so that this can still change. Step 8 measures the real screen again.

§15.2 sets no frame rate for Today, only for the quiz and lists. FE-30 adds it. The PM's notes also record that Reanimated 4.7.1, the version we use, can lose an opacity change on a busy Android phone and that 4.7.2 fixes it. Step 0 checks this and upgrades if so.

**If it fails,** in this order: join parts so fewer move; draw the scene with Skia, already installed, which would amend ADR 0035; keep Octo still on slow phones. The PM brings the owner the measured numbers before that last one.

## 8. The biggest risks

| Risk | What we do |
|---|---|
| **Octo can't move smoothly on a cheap Android phone** | Measure first (step 0), before the scene is drawn. The still screen is whole at step 7, so movement can fall back to a still Octo without redrawing anything |
| **The pull request is so large that faults hide in it.** FE-26's first part alone changed 107 files | Steps that can be read alone, three reviews, generated code marked, board beside app for every state |
| **One problem holds up everything,** because nothing merges until all of it is done | The riskiest work comes first: the phone, the sending, the native bar. If one step gets stuck, the PM brings the owner the choice; nobody splits the ticket quietly |
| **The branch grows old and clashes with other work** | While it is open, no other ticket changes `features/daily`, the tab bars, the design tokens or the fake server. FE-14 waits for it. `main` is merged into the branch after every step |
| **Sending the Daily 5 touches the outbox,** where a fault loses or doubles a result | Its own commit, written test-first, in review 1. A record kept by the present version must still be sent |
| **The server builds to the data shape late,** so a mistake in it shows late | A backend reviewer reads the shape in review 1; BE-30 starts right after the merge |

If the merge turns out wrong, one revert brings the old Today back, and no player has seen either.

## 9. What the ticket amends

All of it lands in FE-30, in step 9, except the tokens, which land in step 1.

| Item in ADR 0137's list | What changes |
|---|---|
| §9.1 | Modules become the scene, Play and the seabed. Also gains the player types, as ADR 0136 asks |
| §9.4 | Continue is Explore's first row while a quiz is unfinished |
| §12.1 and standards 1.10 | No header on Today; Android's bar floats |
| XP-03 | "A ring" becomes "the sea level and its number" |
| §12.2 | In Octo's arms, a colour and an icon; the label on a tap and in the spoken text |
| §12.8, standards 3.3 and 3.6 | Octo's idle is a transform loop at MVP, still under Reduce Motion |
| §12.9 | Adds the scene, Play and the seabed object; removes `DailyGoalRing`, and Today's use of `DailyCard` and `ChallengeCard` |
| `tokens.json` | The ten `today` tokens, `motion.idle`, `motion.stagger` |
| DS-03 | The three new components and the floating bar |

Also: §15.2 gains Today's frame rate. Nothing uses `DailyCard` after this, so I propose to remove it from §12.9 as well. `ChallengeCard` stays for Compete.

## 10. Tickets that change or fall away

| Ticket | Change |
|---|---|
| FE-26 (#212) | Its first two pull requests are merged; the third is step 7. FE-30's pull request closes it |
| FE-28 (#217) | FE-30's pull request closes it: the new layout pins Play above the bar, proven at AX5 on iPhone |
| FE-29 (#219) | Step 2. FE-30's pull request closes it |
| FE-06 (#68) | New scope: Today on staging and the G2 pass. FE-10 and FE-18 then wait for FE-30, not FE-06 |
| FE-12 (#79) | Drop the goal ring, the Daily 5 card on Today and the flame-lighting motion, which the new motion table doesn't have. Keep the XP bar, level, badges, celebrations, the results sequence and Daily 5's prefetch and replay |
| FE-12a, FE-17a | Built, and replaced by FE-30. Mark both rows so |
| FE-14 (#84) | Starts after FE-30 and builds around Explore's first row |
| FE-15 (#85) | "Continue on Today" becomes "on Today's seabed, on Play, or first on Explore" |
| FE-16 (#86) | "7 of 8" on Today opens Review answers |
| FE-17 (#88) | Today shows one challenge, not an inbox; the list is on Compete. "You beat Maya" opens its comparison |
| FE-18 (#89) | Starts from the score card on the seabed too |
| FE-19 (#92) | The streak on Today opens Profile at the current and best streak. "Keep this name" waits there |
| BE-15 (#87) | Sends the opponent's points with a challenge still to play |
| DS-12 (#58) | Its still mascot states should be drawn from the canvas's Octo, so the app has one Octo. The 11 things Octo holds could serve as its 11 domain illustrations; the UI designer decides in DS-12 |
| DS-10 (#57) | The sessions test whether people see that the starfish and the bottle can be tapped (ADR 0137) |
| DS-04 boards 1 to 6 | Replaced as the design for Today, except board 6, the goal picker |

In `docs/traceability.md`, FE-30 joins the rows for DLY-04, D5-01, CHL-03, PLAY-07, XP-03 and STK-04 and replaces FE-26 and FE-29 there, and XP-03's title loses "ring". The PM does this in the fold-in.

## 11. Choices I made, which you can overrule

- **Everything Today needs is inside,** also the Continue row on Explore and sending the Daily 5. Each could land alone, but Today would then have a gap.
- **Tablets:** no board shows one. The picture fills the screen, and the text and buttons stay in the 640-point column of §12.4.
- **Left out:** the league line and the event banner (V1 and V2). ADR 0137 gives them no place, so they need a design when their time comes.

**Open design point:** no board says what Today shows after a challenge the player lost or drew. Only the win is drawn. It needs a design before step 6 builds the challenge headline.

## 12. The owner's decisions, 2026-12-23

1. **ADR 0136 (the five player types) is Accepted.**
2. **A challenge on Today shows points,** because points decide the winner (ADR 0117).
3. **The test phone is not chosen yet** (O-6, issue #114). Steps 1 to 4 go ahead. Step 5 no longer waits for it: later that day the owner said "dont worry about real phone test now". The numbers of section 7 are still owed, from a phone of the Galaxy A14 class with 3 to 4 GB of memory. ADR 0138 lists them and the fallbacks.
4. **"Keep this name" moves to Profile,** by approving this plan. The second place, when a player first sends a challenge, comes with FE-17.
5. **The repository stays public,** so Octo's artwork is published when step 1 is pushed, before the trademark check (O-3). ADR 0101 now says so.
