# DS-06: Explore, search, filters and quiz detail

Ticket DS-06, issue #52. UI designer, 2026-12-14. Built from DS-03's tokens and components on the approved plan [`docs/plans/DS-06.md`](../plans/DS-06.md), with the PM's rulings of 2026-12-14.

The artboards are on the design canvas (https://claude.ai/artifact/SEaVL7SF6RDY9AsFAEK8F6), page **Explore (DS-06)**: 12 boards in 19 files, 208 frames. The generator is in [`checks/ds-06/`](checks/ds-06/README.md). The independent critique, and the answer to each finding, are in [`ds-06-critique.md`](ds-06-critique.md).

## 1. How to read the boards

- One board per screen, one row per state, one frame per theme or text size. Frame `4.3b` is board 4, state 3, second frame. Boards taller than the canvas's 8000 px are split into `-1` and `-2` files.
- Frames are Android, 412 × 915 dp, the Galaxy A14 class (§15.1, ADR 0104). iPhone frames come with the iOS phase.
- Every state has a light and a dark frame. DS-04's lib adds a high-contrast frame to every row that has a light one (design standards 1.2), so each state also has one. That is why there are 208 frames, not the plan's 142. The default and the densest state of each screen have a largest-text frame: AX5 or 200%, whichever is bigger, per type token. Only bars cap at 1.6×. A dashed line marks one screen's height.
- Beside each row: reading order, role, label and state, focus and announcements, haptics, motion and its Reduce Motion version, taps, reach and targets, copy forms and tokens. The orange discs on the light frame match the reading order. Each board's header lists the states that can't occur, with the reason.

## 2. Index

This is the screen index for DS-06 until `docs/design/screens.md` exists (DS-09).

| Board (canvas file) | Frames | Requirements |
|---|---|---|
| 1 Explore home (`ds06-01-explore-home-1.dc.html`) | 1.1 Default: 1.1a, 1.1b, 1.1c, 1.1d<br>1.2 Scrolled to the category grid: 1.2a, 1.2b, 1.2c, 1.2d | EXP-01, EXP-02, EXP-04, §8.1, A11Y-01, A11Y-03 |
| 1 Explore home (`ds06-01-explore-home-2.dc.html`) | 1.3 An interest chip picked: 1.3a, 1.3b, 1.3c, 1.3d<br>1.4 A chip with no quiz on any shelf: 1.4a, 1.4b, 1.4c | EXP-01, EXP-02, EXP-04, §8.1, A11Y-01, A11Y-03 |
| 2 Explore home: conditions (`ds06-02-explore-conditions.dc.html`) | 2.1 Loading: 2.1a, 2.1b, 2.1c<br>2.2 Slow: after 3 s and after 6 s: 2.2a, 2.2b, 2.2c, 2.2d, 2.2e<br>2.3 Error: 2.3a, 2.3b, 2.3c<br>2.4 Offline, with the saved copy: 2.4a, 2.4b, 2.4c, 2.4d<br>2.5 Offline, nothing saved: 2.5a, 2.5b, 2.5c | EXP-01, EXP-05, OFF-06, OFF-07, §11.4 |
| 3 Domain (`ds06-03-domain.dc.html`) | 3.1 Default: 3.1a, 3.1b, 3.1c, 3.1d<br>3.2 Loading: 3.2a, 3.2b, 3.2c<br>3.3 Slow: after 3 s and after 6 s: 3.3a, 3.3b, 3.3c, 3.3d, 3.3e<br>3.4 Error: 3.4a, 3.4b, 3.4c<br>3.5 Offline, with the saved copy: 3.5a, 3.5b, 3.5c | EXP-02, EXP-05, §8.2, A11Y-01, A11Y-03 |
| 4 Topic quiz list (`ds06-04-topic.dc.html`) | 4.1 Default: 4.1a, 4.1b, 4.1c, 4.1d<br>4.2 Filters on: 4.2a, 4.2b, 4.2c<br>4.3 No results with filters: 4.3a, 4.3b, 4.3c, 4.3d<br>4.4 Empty topic: 4.4a, 4.4b, 4.4c | EXP-02, EXP-04, EXP-05, §8.2, A11Y-01, A11Y-03 |
| 5 Topic list: first load and paging (`ds06-05-topic-paging-1.dc.html`) | 5.1 Loading: 5.1a, 5.1b, 5.1c<br>5.2 Next page loading: 5.2a, 5.2b, 5.2c<br>5.3 Next page failed: 5.3a, 5.3b, 5.3c<br>5.4 End of the list: 5.4a, 5.4b, 5.4c<br>5.5 Offline: the saved pages, then “Connect to load more”: 5.5a, 5.5b, 5.5c | EXP-05, §11.4 |
| 5 Topic list: slow, error, offline (`ds06-05-topic-paging-2.dc.html`) | 5.6 Slow: after 3 s and after 6 s: 5.6a, 5.6b, 5.6c, 5.6d, 5.6e<br>5.7 Error: 5.7a, 5.7b, 5.7c<br>5.8 Offline, nothing saved: 5.8a, 5.8b, 5.8c | EXP-05, OFF-06, OFF-07, §11.4 |
| 6 Collection (`ds06-06-collection-1.dc.html`) | 6.1 Default: 6.1a, 6.1b, 6.1c, 6.1d<br>6.2 Empty collection: 6.2a, 6.2b, 6.2c<br>6.3 Loading: 6.3a, 6.3b, 6.3c | EXP-01, EXP-05, §8.2, OFF-07 |
| 6 Collection (`ds06-06-collection-2.dc.html`) | 6.4 Slow: after 3 s and after 6 s: 6.4a, 6.4b, 6.4c, 6.4d, 6.4e<br>6.5 Error: 6.5a, 6.5b, 6.5c<br>6.6 Offline, with the saved copy: 6.6a, 6.6b, 6.6c<br>6.7 Offline, nothing saved: 6.7a, 6.7b, 6.7c | EXP-01, EXP-05, §8.2, OFF-07 |
| 7 Search: before results (`ds06-07-search-before-results.dc.html`) | 7.1 Recent searches: 7.1a, 7.1b, 7.1c, 7.1d<br>7.2 Suggestions while typing: 7.2a, 7.2b, 7.2c, 7.2d<br>7.3 Empty: no recent searches yet: 7.3a, 7.3b, 7.3c | EXP-03, §8.2, PRIV, A11Y-01, A11Y-03 |
| 8 Search: results (`ds06-08-search-results-1.dc.html`) | 8.1 Results: 8.1a, 8.1b, 8.1c, 8.1d<br>8.2 A typo still finds it: 8.2a, 8.2b, 8.2c<br>8.3 A category picked: 8.3a, 8.3b, 8.3c | EXP-03, EXP-04, EXP-05, A11Y-01, A11Y-03 |
| 8 Search: no results (`ds06-08-search-results-2.dc.html`) | 8.4 No results, with topics suggested: 8.4a, 8.4b, 8.4c, 8.4d<br>8.5 No results after filters: 8.5a, 8.5b, 8.5c | EXP-03, EXP-04, A11Y-01, A11Y-03 |
| 9 Search: conditions (`ds06-09-search-conditions.dc.html`) | 9.1 Loading: 9.1a, 9.1b, 9.1c<br>9.2 Slow: after 3 s and after 6 s: 9.2a, 9.2b, 9.2c, 9.2d, 9.2e<br>9.3 Error: 9.3a, 9.3b, 9.3c<br>9.4 Offline: 9.4a, 9.4b, 9.4c, 9.4d | EXP-03, EXP-05, OFF-06, §11.4 |
| 10 Filter sheet (`ds06-10-filter-sheet-1.dc.html`) | 10.1 Nothing picked: 10.1a, 10.1b, 10.1c, 10.1d<br>10.2 Some picked: 10.2a, 10.2b, 10.2c, 10.2d | EXP-04, §8.2, A11Y-01, A11Y-03 |
| 10 Filter sheet (`ds06-10-filter-sheet-2.dc.html`) | 10.3 Counting: 10.3a, 10.3b, 10.3c<br>10.4 None match: 10.4a, 10.4b, 10.4c<br>10.5 Offline: 10.5a, 10.5b, 10.5c | EXP-04, §8.2, A11Y-01, A11Y-03 |
| 11 Quiz detail (`ds06-11-quiz-detail-1.dc.html`) | 11.1 New: 11.1a, 11.1b, 11.1c, 11.1d<br>11.2 In progress: 11.2a, 11.2b, 11.2c, 11.2d | PLAY-01, PLAY-02, CHL-01, §8.2, A11Y-01, A11Y-03, A11Y-07 |
| 11 Quiz detail (`ds06-11-quiz-detail-2.dc.html`) | 11.3 Completed: Practice: 11.3a, 11.3b, 11.3c<br>11.4 Long description (the densest): 11.4a | PLAY-01, PLAY-02, CHL-01, §8.2, A11Y-01, A11Y-03, A11Y-07 |
| 12 Quiz detail: conditions (`ds06-12-quiz-detail-conditions-1.dc.html`) | 12.1 Loading: 12.1a, 12.1b, 12.1c<br>12.2 Slow: after 3 s and after 6 s: 12.2a, 12.2b, 12.2c, 12.2d, 12.2e<br>12.3 Error: 12.3a, 12.3b, 12.3c<br>12.4 Not available (taken down): 12.4a, 12.4b, 12.4c | PLAY-01, OFF-01, OFF-06, OFF-07, §11.4 |
| 12 Quiz detail: conditions (`ds06-12-quiz-detail-conditions-2.dc.html`) | 12.5 Starting: 12.5a, 12.5b, 12.5c<br>12.6 Offline, with the saved card: 12.6a, 12.6b, 12.6c, 12.6d<br>12.7 Offline, nothing saved: 12.7a, 12.7b, 12.7c | PLAY-01, OFF-01, OFF-06, OFF-07, §11.4 |

## 3. How each line is met

The done-when is that loading, empty, no-results and offline each have an artboard. `pnpm exec node docs/design/checks/ds-06/states.mjs --check docs/design/ds-06-explore.md` prints this table from the built boards. It fails if a cell is empty without an n/a reason, if a state lacks a light or a dark frame, if a board has a layout issue, or if this table differs.

<!-- states:start -->
| Screen | `loading` | `empty` | `no-results` | `offline` |
|---|---|---|---|---|
| Explore home | 2.1a–c | n/a: every domain has topics (ADR 0114 d11) | 1.4a–c | 2.4a–d, 2.5a–c |
| Domain | 3.2a–c | n/a: every domain has topics (ADR 0114 d11) | n/a: no search or filter of its own | 3.5a–c |
| Topic | 5.1a–c, 5.2a–c | 4.4a–c | 4.3a–d | 5.5a–c, 5.8a–c |
| Collection | 6.3a–c | 6.2a–c | n/a: no search or filter of its own | 6.6a–c, 6.7a–c |
| Search | 9.1a–c | 7.3a–c | 8.4a–d, 8.5a–c | 9.4a–d |
| Filter sheet | 10.3a–c | n/a: the groups are fixed | 10.4a–c | 10.5a–c |
| Quiz detail | 12.1a–c, 12.5a–c | 12.4a–c | n/a: no search or filter | 12.6a–d, 12.7a–c |
<!-- states:end -->

| Requirement | Where |
|---|---|
| EXP-01 | Board 1: the native search bar, interest chips (the filter row, q2), the three collections as shelves, and the category grid in category colours and icons (1.2) |
| EXP-02 | Boards 1, 3, 4: domain, topic, quiz list, each a push. The player's level in a topic is V1 |
| EXP-03 | Boards 7 to 9: quizzes and topics, recent searches (7.1), a typo that still finds (8.2), topics suggested on no results (8.4). Creators are V2 |
| EXP-04 | Board 10 and the category row on board 8: chips in a sheet. No dropdown on any board. Language comes with content languages (q3, L10N-04, ADR 0116) |
| EXP-05 | Board 5: first-page skeleton, next page, a failed next page, end of list, offline end. Virtualization and the cursor are annotated for FE-14 |
| PLAY-01 | Board 11: title, cover (the category paper, since `cover` is null, ADR 0114 d4), domain and topic, question count, duration, difficulty, question types. Play is the primary, Challenge a friend the secondary. No creator and no rating (ADR 0116) |
| PLAY-02 | Board 11: Standard or Relaxed above Play on a first play (radio rows at the largest text, where the Standard line says the clock is hidden, ADR 0115), and Practice as the primary of a completed quiz, with "Timed. Half XP." and no mode choice (q8, PM ruling of 2026-12-15) |
| OFF-06, OFF-07 | Boards 2, 3, 5, 6, 9, 10, 12: the saved copy under the banner. Anything that needs the server says why where it is |
| Design standards 1.6 | The pinned bar on quiz detail starts at 665, 721 or 747 of 915 dp, which is in the lower half. At the largest text only the primary stays pinned, and the page, drawn to its true end, has a bottom inset clear of it (measured in `out/ds06-11-*.json`). The filter sheet's primary sits at 729 to 891 dp at the largest text; Clear filters at 592 to 640 on 4.3a and 671 to 764 on 4.3d, above the tab bar's 809 |

## 4. Decisions

The PM's rulings of 2026-12-14 on the plan's questions:

1. **q1, owner (grilling):** quiz detail shows neither creator nor rating at MVP. Both come in V1 with creator tools. PLAY-01 is amended and the decision is recorded in ADR 0116 (Proposed), with q2, q3 and the Practice ruling.
2. **q2, owner (grilling):** the interest chips are DS-03 11.2's single-select filter row. Picking one filters the collection shelves to that domain. "All" clears it, and the grid stays. The catalogue's quiz already carries its domain (`quizSchema.domain`, and a collection page is a page of quizzes), so **the app filters the shelves itself**: no contract line is needed. If no shelf holds a quiz of the picked domain, the shelves collapse, a line says so, Browse opens that domain and the grid stays (1.4).
3. q3 to q21 as the plan proposed. No language filter while there is one content language (q3). Question types use player words (q4). Duration buckets are 3 and 6 minutes (q5). Filters apply per screen and clear on leaving (q6). Play and Challenge are disabled offline, with the reason and Go to Today (q7). Play modes are on detail, citing PLAY-02 (q8). Challenge's send flow is DS-07's (q9). Collections come before the grid (q10). Recent searches are kept on the device only, the last 8, and "Clear all" has no alert (q11). There is no "did you mean" line (q12). Search offline makes no request (q13). Suggestions start at 2 characters (q14). Tap counts: 3 from a shelf, 5 from the grid (q15). The neutral filter chip is CategoryChip's "All" variant (q16). The lib option is in the first commit (q17). Shelves use M tiles, and S rows at the largest text (q18). Collections are drawn without their rules (q19). Card states need FE-14 to join the player's sessions (q20). Topic and suggestion rows are Material list items (q21).
4. **Drawn here, not in the plan:**
   - At the largest text, only quiz detail's primary stays pinned. Challenge a friend, then the play mode, end the page just above it, so the page keeps most of the screen and the mode comes straight before the primary in focus order.
   - The Filters button is drawn at 48 dp (Button M) rather than S, so it meets its target without padding.
   - Three domain icons DS-04's set lacked (Math & Logic, Technology, Entertainment) are drawn in the same stroke style, in `g-explore.mjs`. DS-12 replaces all of them.

5. **Fix round 1, after the critique of 2026-12-15** (each finding's answer is in the critique's Response):
   - **Practice is the replay (PM ruling, PLAY-02):** a completed quiz shows Practice as its primary, with "Timed. Half XP." and no Standard or Relaxed choice. The choice appears only on a first play (ADR 0116).
   - **The Standard line at accessibility text sizes (ADR 0115):** "No clock at this text size. Faster correct answers still earn bonus points."
   - **Explore's pushes keep the tab bar:** domain, topic and collection are routes in the Explore tab's stack (§8.3), so boards 3 to 6 draw it, and the filter sheet opens over it. Quiz detail is a shared route outside the tabs and has none.
   - **Largest text:** quiz detail's frames are drawn to the true end of the page, with a bottom inset as tall as the pinned bar. The filter sheet opens at its tallest detent inside one screen: its title row and primary stay, and the chip groups scroll between them. On a topic with no results, the mascot is left out and Clear filters comes before the line.
   - **Long titles hyphenate** (Android `hyphenationFrequency` normal) on QuizCard S and CategoryCard, never breaking inside a word. Headless Chrome has no hyphenation dictionary, so the boards place soft hyphens where Android would break.
   - **Offline quiz detail:** Go to Today is the primary. Play quiz stays disabled with its reason, and Challenge a friend is left out until the connection returns.
   - **Search offline** opens with the keyboard down.
   - **"Filters" stays** (PM ruling): it is Material's own label. The PM adds a design standards 4.1 exception in the fold-in.
   - **No trailing chevrons on Android** (PM ruling): list items and QuizCard S rows drop them on every board, as DS-03 says (standards 1.10).
   - **One set of sample data:** Science's six topics add up to its 24 quizzes. The progress and score lines follow each quiz's own question count. The empty topic is Weather, not Space.

## 5. Copy

Every string is in Cut paper's voice, to design standards §4. Every button has a verb ("Play quiz", "Continue quiz", "Practice", "Challenge a friend", "Clear filters", "Show 12 quizzes", "Browse Science", "Go to Today"). Errors say what to do now ("Check your connection, then try again."). Nothing invents scarcity. Plural forms use Intl rules: "1 quiz" / "24 quizzes", "1 question" / "8 questions", "About 1 minute" / "About 3 minutes", "Show 1 quiz" / "Show 12 quizzes", "1 topic, 4 quizzes". The offline lines are "You're offline. Showing Explore as you last saw it.", "Playing this quiz needs a connection. Today's quizzes work offline." and "Search needs a connection. Recent searches are kept for when you're back online." Every string has a key in `checks/ds-06/copy.tsv` (key, string, forms, frames; 130 keys, DS-04's format). Quiz titles, descriptions, topic and category names are catalogue content (ADR 0114), so they have no key. Screen-reader labels use commas, never the visible " · ", which a screen reader reads aloud, and they leave the role to the element (design standards 4.4).

## 6. Checks run

- Every board builds in headless Chrome with 0 layout issues, and every file is under 8000 px.
- `states.mjs --check` passes.
- DS-04's boards were rebuilt after the lib change, and their measurements are byte-identical.
- An accessibility pass, run by hand because `design:accessibility-review` is not installed: a headless-Chrome audit of every phone on every board for an accessible name on each control, targets of at least 48 dp and text contrast against its real background (4.5:1, or 3:1 for large text). It found no missing name and no contrast failure. The only small targets were the play mode's segments, drawn 40 dp tall with the Material 48 dp touch target, now noted on board 11. Reading order, the largest-text frames and the Reduce Motion notes were checked by eye.
- Boards 3 and 9 were looked at in screenshots. Board 3 needed no change. On board 9 the offline row had the keyboard up, as on board 7; the fix round puts it down (critique finding 16). Its notes are now its own, where before they were the list notes, out of order. Its dimmed rows lost their chevrons.
- An `impeccable` critique (native, Assessment A only) and an `expo-native-ui` check of Material fidelity. Changes: the caret sits before the placeholder in an empty search field; the search keyboard shows the Search action, not Done; "Clear all" is dimmed when no filter is picked (10.1); the first reading-order disc no longer falls off the frame on the search and detail headers; list-item labels use commas; the Explore search bar's label drops "search field".
- No new colour pair and no new token: every colour on a phone comes from `tokens.json` through `mkCtx`, so `contrast.mjs` was not re-run.
- Fix round 1 (2026-12-15): every board rebuilt with 0 layout issues and under 8000 px. Board 1 reached 8821 px with 1.2d, so it is split into `-1` and `-2`. `states.mjs --check` passes. Looked at in screenshots: 1.1d, 1.2d, 3.1a, 4.1d, 4.2a, 4.3a, 4.3d, 4.4a, 5.3a, 5.5a, 6.3a, 6.5a, 6.7a, 8.5a, 9.4a, 10.1a, 10.1d, 10.2d, 10.4a, 11.1d, 11.2d, 11.3a, 11.4a, 12.4a, 12.6a and 12.6d. The positions in §3 were measured on the built boards.
- Fix round 2 (2026-12-15, `ds-06-critique-round-2.md` §7): every board rebuilt, 19 files and 208 frames with 0 layout issues, all under 8000 px; `states.mjs --check` passes. Looked at in screenshots: 1.1a to 1.1d, 1.2a to 1.2d, 3.1a to 3.1d, 4.1a, 6.1a, 7.1d, 9.4a to 9.4d, 10.1d, 10.2d and 11.3a. Published to the canvas page "Explore (DS-06)" as version `1797275115-f974`; every `ds06-*` file and `canvas.json` match the build by sha256, and no `ds04-*`, `ds05-*` or `ds07-*` file changed.
- Review fix run (2026-12-15, independent review of PR #167): Explore home's no-results state is drawn as 1.4 (Arts & Literature picked, a domain no shelf holds). DS-04's lib gained `sheet` `maxHeight`, tertiary `trailing` and `keyboard` `action` options, so DS-06 no longer patches its markup; every DS-04 board rebuilt with byte-identical measurements and `ds-04/states.mjs --check` passes. Every DS-06 board rebuilt, 19 files and 211 frames with 0 layout issues; `states.mjs --check` passes. Looked at in screenshots: 1.4a to 1.4c and 10.1a to 10.1d (the only other markup change: Clear all keeps its width). Published to the canvas as version `1797276706-2909`; every `ds06-*` file and `canvas.json` match the build by sha256.

## 7. Open points for the PM

- Proposed ticket: the catalogue's filter predicates for duration, difficulty and question type (ADR 0114 says none is built). A domain filter on collections is **not** needed: see q2.
- Proposed ticket: the rules that fill "New this week", "Trending" and "5-minute quizzes" (q19).
- Proposed ticket: iPhone frames of Explore and detail for the iOS phase.
- For the PD: confirm the player words for the question types (q4).
- Proposed ticket for the PD: an Explore flow in DS-02 (q15; round-1 critique finding 24, round-2 §2).
- Fixed in fix round 1 (PM ruling, 2026-12-15): list items and QuizCard S rows carried a trailing chevron, an iOS idiom. DS-03 already rules it out on Android ("no chevrons or iOS switches on Android", standards 1.10), so every DS-06 board drops it.
- For the PM, from the Material check (DS-03's to decide): Unselected filter chips are filled in light where Material's are outlined. Neither breaks a rule; both are DS-03's to decide.
- Proposed ticket for DS-03: record hyphenation on QuizCard S and CategoryCard titles, (critique finding 8).
- For BE-19: confirm that one endpoint serves both suggestions and results (q14).
- Open point for DS-03 (round-2 critique finding 5, A11Y-06 non-text 3:1): in light and dark, the fills of unselected chips (1.13 to 1.38:1 against the surface), the search bar (1.25 light, 1.05 dark) and some category tiles in light (Sports 1.52, Nature & Animals 2.08, Technology 2.09, Food & Cooking 2.10) fall below 3:1, with no border. Their text passes and high contrast adds a 2 dp border. Suggested: a 1 dp `border` edge on chips and the search bar, settled with the open chip point above. DS-06 draws DS-03's components as they are.
- Open point for DS-03 (round-2 critique finding 6): in dark the skeleton fill is close to the surface, so a loading page reads as blank. Suggested: a lighter dark skeleton fill.

## 8. Not provable here

- The device checks: the native search field not truncating its placeholder at the largest size (16.7), virtualized paging on a real phone, and TalkBack order. These belong to FE-14 and FE-15 on the emulator and the device.
