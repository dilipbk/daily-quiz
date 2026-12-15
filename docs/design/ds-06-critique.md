# DS-06 critique: Explore, search, filters and quiz detail

Independent critique of the boards at `af9b27e` on `design/DS-06-explore-screens` (12 boards, 18 files, 207 frames), 2026-12-15.

## 1. Brief

Independent design critique of DS-06 (issue #52). Judge the boards against the rules, not the designer's claims. Rules: `docs/design-standards.md`; roadmap row DS-06 ("Loading, empty, no-results and offline states each have an artboard"); spec EXP-01 to EXP-05, PLAY-01 (as amended by ADR 0116), PLAY-02, OFF-06, OFF-07; `docs/design/ds-03-design-system.md` and `ds-04-core-loop.md` for consistency; `CLAUDE.md` "Both designers design as mobile designers". Check at least: the densest and largest-text frames; thumb reach of primary actions; screen-reader order and labels; contrast in light, dark and high contrast; offline and error honesty (OFF-06); tap counts to the first question; consistency with DS-03 and DS-04; copy against standards §4; anything a requirement asks for that no frame shows. `docs/design/ds-06-explore.md` was used only to find frames.

## 2. Critic and method

- Fable 5.2, a fresh subagent in its own worktree (`agent-a6451a8a7682c238c`). `design:design-critique` and `design:accessibility-review` are not installed, so both passes were done by hand.
- All 18 files were rebuilt from the generator (0 layout issues reported). Each built board was then measured with my own headless-Chrome probe: every control's role, name, state and size; every text run's size and contrast against its real background; and every frame's geometry.
- Looked at in screenshots: 1.1a, 1.1b, 1.1c, 1.1d, 1.2a, 1.2b, 1.3a, 1.3d, 2.1a, 2.2a, 2.2d, 2.3a, 2.4a, 2.5a, 3.1a, 4.1a, 4.1d, 4.2a, 4.2c, 4.3a, 4.3d, 4.4a, 5.3a, 7.1a, 7.2a, 7.3a, 8.1a, 8.1d, 8.4a, 8.4d, 9.4a, 9.4b, 10.1d, 10.2a, 10.2c, 10.2d, 10.4a, 10.5a, 11.1a, 11.1c, 11.1d, 11.2a, 11.2d, 11.3a, 11.3c, 11.4a, 12.4a, 12.5a, 12.6a, 12.6c.
- **Not looked at in screenshots, only measured and read as text:** board 6 (collection), 3.2 to 3.5, 5.1, 5.2 and 5.4 to 5.8, 7.1d, 7.2d, 8.2, 8.3, 8.5, 9.1 to 9.3, 9.4d, 12.1 to 12.3, 12.6d, 12.7, 2.4d, 3.1d, 6.1d, and most dark and high-contrast frames. The annotation notes were read in full for board 11 only, and in part for boards 9 and 10; the Reduce Motion, haptic and focus notes of the other boards were not checked line by line.

## 3. Findings

Severity: **blocker** fails a numbered rule or a requirement; **should-fix** fails a checklist line of standards §6 or leaves a requirement unproven; **minor** is opinion, with the principle or persona it rests on.

| # | Severity | Frames | Rule | What I saw | Suggested fix | Designer's answer |
|---|---|---|---|---|---|---|
| 1 | blocker | 11.1d, 11.2d | 1.3 (nothing overlaps), A11Y-03 | At the largest text "Challenge a friend" is drawn under the pinned primary. Measured: 11.1d Challenge at y 1997 to 2163, Play quiz at 2024 to 2117, frame ends at 2153; 11.2d Challenge at 1952 to 2118, Continue quiz at 2024 to 2186. The page has no bottom inset for the pinned bar, so the secondary is never fully visible. | Give the scrolling page a bottom inset equal to the pinned bar's height, and draw the frame to the true end of the page. | |
| 2 | blocker | 11.4a | 1.3 (densest state at the largest text) | The densest frame is cut at 2153 dp while its content runs to about 3820. The play mode, the mode line and Challenge a friend are not in the frame at all, and the description is cut mid-line under the pinned bar. The frame does not prove that the densest state reflows without clipping. | Draw the full page, or add a second frame scrolled to the end, with the inset of finding 1. | |
| 3 | blocker | 10.1d, 10.2d | 1.3 (the primary stays on screen) | The filter sheet at the largest text is drawn 2041 dp tall, with "Show 14 quizzes" at y 1855, the end of the content. A sheet cannot be taller than the 915 dp screen, there is no one-screen line on these frames, and the board's measurements record no pinned element. Nothing shows the primary on screen while the chips scroll. | Draw the sheet at its largest detent inside one screen: the chip groups scroll, the primary is pinned at the bottom, as on quiz detail. | |
| 4 | blocker | 4.3d | 1.3 (the primary stays on screen) | No results at the largest text: "Clear filters" sits at y 1258 of 1403, below the one-screen line. The player sees a heading and half a sentence, and must scroll to act. | Pin "Clear filters", or shorten the state at the largest text (drop the mascot, put the button before the body line). | |
| 5 | blocker | 4.3a | 1.6 (the primary in the lower half) | "Clear filters" spans y 433 to 481 on a 915 dp screen; the half line is 457.5, so the button straddles it. The same state on search (8.5a) puts it at 601. | Place the empty state as 8.5a does. | |
| 6 | blocker | 4.1a to 4.3d, 8.1, 8.2, 8.3, 8.5, 4.1d, 8.1d | 4.1 (a button names its action with a verb) | The button reads "Filters" and "Filters · 2": a noun. The designer's record flags it and waits for a ruling. | "Filter" and "Filter · 2" are a verb and still Material's wording; or the owner adds an exception to 4.1, as was done for "Next question". | |
| 7 | should-fix | 1.1d, 1.3d, 2.4d; 1.2 | 1.3, A11Y-03, EXP-01 | The category grid has no largest-text frame. 1.2 has light, dark and high contrast only, and the largest-text frames of the home stop (cut at about 2200 dp of more than 5000) before the grid. My probe finds "Entertainment" at 55 px breaking inside the word in the hidden part of 1.1d. The grid at 200% is unproven and probably breaks. | Add 1.2d. At the largest text use one column, or let the tile grow so no name breaks inside a word. | |
| 8 | should-fix | 1.1d, 1.3d, 2.4d, 3.1d, 7.2d, 8.1d | 1.3, A11Y-03 | "Volcanoes and Earthquakes" breaks inside the word ("Earthquak / es") in the S row at the largest text: the icon and chevron leave a 272 dp column for 53 px type. Nothing is clipped, but a title that breaks mid-word is hard to read for the low-vision persona (spec §4). | At the largest text drop the trailing chevron and stack the icon above the title, or hyphenate. This is DS-03's QuizCard S, so the fix belongs there. | |
| 9 | should-fix | 3.x, 4.x, 5.x, 6.x against 1.x, 8.x | §8.3 route map, §8.1, standards §6 checklist (siblings match) | Domain, topic and collection are routes inside the Explore tab's stack (§8.3), so NativeTabs keeps the tab bar on them. Their frames have no tab bar, while Explore home and search results have one. The offline states of these screens then need a "Go to Today" button because the tab is gone. | Draw the tab bar on boards 3 to 6 (and decide it for search before results), or record in an ADR that Explore pushes hide it. | |
| 10 | should-fix | 1.1a to 1.3c, 2.4a to 2.4c | A11Y-01 (label), 1.4 | Shelf tiles show "Science · about 3 minutes" but their screen-reader label is "The Solar System, Science, 8 questions, Medium. New." A screen-reader player never hears the duration, the one fact the "5-minute quizzes" shelf is about, and hears two facts a sighted player doesn't see. | Make the label say what the tile shows: "The Solar System, Science, about 3 minutes. New." | |
| 11 | should-fix | 11.3a to 11.3c | PLAY-02, 1.7 | A completed quiz shows the Standard and Relaxed radio group, then "Play again" with "Practice: half XP." PLAY-02 names Practice as a third mode. The frame doesn't say whether the replay is timed, whether Relaxed still means full XP, or what the radio changes. Two readings lead to different products. | Ask the PM for a ruling. If Practice is its own mode, remove the radio group here; if it combines with the other two, say so in the line ("Practice, timed: half XP."). | |
| 12 | should-fix | 11.1d, 11.4a | PLAY-02 (ADR 0115), 4.2 (copy states facts) | At accessibility text sizes the timer setting defaults to Untimed and the clock is hidden, yet the mode line still reads "Timed. Faster correct answers earn bonus points." The row's description admits the difference; the frame's copy doesn't. | A second form of the line for the Untimed setting, for example "Clock hidden. Faster correct answers still earn bonus points." | |
| 13 | should-fix | 12.6a to 12.6d | standards §6 checklist (offline gives a way forward; the primary is the most prominent) | Offline with a saved card: two large disabled buttons (Play quiz, Challenge a friend) fill the thumb zone, and the only action that works, "Go to Today", is a text link under them. | Make "Go to Today" the button. Keep one disabled Play with its reason, and drop the disabled Challenge. | |
| 14 | should-fix | 1.2a to 1.2c | EXP-01, §9.4 | The spec asks for a category grid in "category colors and illustrations". The tiles carry a 24 dp stroke icon and no place for an illustration; DS-12 delivers 11 domain illustrations. | Reserve and annotate the illustration slot on CategoryCard, or have the PM record that the icon is the illustration at MVP. | |
| 15 | should-fix | board 10 | EXP-04, `CLAUDE.md` loop step 2 | EXP-04 lists a language filter at MVP. The boards leave it out on a plan ruling (q3) that is in neither the spec nor an ADR. The frames are reasonable; the record is missing. | The PM amends EXP-04 or adds the ruling to an ADR in the fold-in. | |
| 16 | should-fix | 9.4a to 9.4d | 1.9 (no dead ends), standards §6 checklist | Search offline opens with the keyboard up and a live caret, though the search cannot run. The notes say the Search key "does nothing except repeat the line"; no frame shows a typed query offline. Half the screen is a keyboard for a field that can't answer. | Keep the keyboard down offline, or add the frame for a typed query with its announcement. | |
| 17 | minor | 3.1a, 4.4a, 6.1a, 4.1a against 4.2a, 8.1a | 1.12 (real copy); spec §5 principle 3 | The sample data contradicts itself. Science has "24 quizzes in 6 topics" but the six topics add up to 50. Space is empty in 4.4a, yet "23 more in Science" (it would be 24). "Planets by Size · 5 questions" shows "3 of 8 answered" and "6 of 8 correct". Planets by Size is Medium in 4.1a and Easy in 4.2a. 8.1a lists a History quiz but offers no History chip. | One fixture set, used by every board. | |
| 18 | minor | 4.4a | 4.2; spec §5 principle 5 | "New Space quizzes are on their way." is a promise the app can't know to be true. | "No quizzes in Space yet. There are 24 in the rest of Science." | |
| 19 | minor | 6.3a to 6.5c | 4.2; spec §5 principle 3 | The header shows "12 quizzes" while the collection is loading, and beside "This collection didn't load". | Hide the count until the page has loaded, unless it is passed from the shelf; then say so in the notes. | |
| 20 | minor | 7.x against the rest; 10.x; 9.4 | 4.4; standards §6 checklist (siblings match) | Back is labelled "Navigate up" on search and "Back" everywhere else. The sheet's grabber is labelled "Drag handle". The dimmed recents put state in the label ("volcanoes, unavailable offline") where 4.4 asks for state apart. | "Back" throughout; the platform's own label for the grabber; "volcanoes", disabled, with the reason as a hint. | |
| 21 | minor | 4.3a to 4.3c | spec §5 principle 1 | "No quizzes match" appears twice on one screen: as the count line and as the empty state's title. | Drop the count line in this state. | |
| 22 | minor | 11.1d, 11.2d | 1.4; accessibility-reliant persona (spec §4) | At the largest text the focus order is play mode, Challenge a friend, then the primary; at the default size the primary comes first. Reaching Relaxed takes more than two screens of scrolling. | Keep the play mode directly above the pinned primary in focus order; say in the notes that the order differs. | |
| 23 | minor | 12.4a to 12.4c | spec §5 principle 1 | A quiz that was taken down still shows "More options" (Share quiz, Report a problem). | Hide the menu in this state. | |
| 24 | minor | all | 1.9 | Tap counts are written on the boards (3 from a shelf, 5 from the grid), but DS-02 has no Explore flow to compare them with. | The PD adds the Explore flow to the experience map, as the designer's record already asks. | |

## 4. Verdicts by rule

Screens: Home (boards 1, 2), Domain (3), Topic (4, 5), Collection (6), Search (7 to 9), Sheet (10), Detail (11, 12). A verdict rests on the frames listed in §2; where I only measured, it says "measured".

| Rule | Home | Domain | Topic | Collection | Search | Sheet | Detail |
|---|---|---|---|---|---|---|---|
| 1.1 States | pass | pass | pass | pass (measured) | pass | pass | pass |
| 1.2 Themes | pass | pass (measured) | pass | pass (measured) | pass | pass | pass |
| 1.3 Largest text | fail (7, 8) | fail (8) | fail (4) | pass (measured) | fail (8) | fail (3) | fail (1, 2) |
| 1.4 Screen reader | fail (10) | pass | pass | pass (measured) | pass | pass | pass |
| 1.5 Reduce Motion | not checked | not checked | not checked | not checked | not checked | not checked | pass |
| 1.6 Touch and reach | pass | pass | fail (5) | pass (measured) | pass | pass | pass |
| 1.7 One primary | pass | pass | pass | pass (measured) | pass | pass | pass, see 11 and 13 |
| 1.8 Feedback | not checked | not checked | not checked | not checked | not checked | not checked | pass |
| 1.9 Flow | pass, see 24 | pass | pass | pass (measured) | see 16 | pass | pass |
| 1.10 Native chrome | pass | see 9 | see 9 | see 9 | pass | pass | pass |
| 1.11 Tokens, components | pass (measured) | pass (measured) | pass (measured) | pass (measured) | pass (measured) | pass (measured) | pass (measured) |
| 1.12 Real copy | pass, see 17 | pass, see 17 | fail (6) | pass | fail (6) | pass | pass, see 12 |
| 1.13 A11Y targets | fail (7, 10) | pass | pass | pass (measured) | pass | pass | fail (1) |
| 1.14 Indexed | n/a until DS-09; the record's §2 stands in | | | | | | |
| §2 A11Y-06 contrast | pass | pass | pass | pass | pass | pass | pass |
| §2 A11Y-07 targets | pass | pass | pass | pass | pass | pass | pass, with the note below |
| §3 Motion | not checked beyond board 11's notes | | | | | | |
| §4.1 | pass | pass | fail (6) | pass | fail (6) | pass | pass |
| §4.2 to 4.5 | pass | pass | see 18 | see 19 | see 20 | pass | see 12 |
| §4.6 longer strings | not measured; nothing looked tight at the default size | | | | | | |
| §4.7, §4.8 | pass: `copy.tsv` holds the keys; the voice matches DS-04's | | | | | | |
| §5 New tokens, components | pass: none added; three stop-gap domain icons are declared | | | | | | |

Rows marked "not checked" mean this critique is not finished for those rules (standards §6). They need the notes of boards 1 to 10 and 12 read line by line.

Checklist (standards §6):

- Five-second read: pass on every screen looked at.
- The primary is the most prominent: fail on 12.6 (finding 13); pass elsewhere.
- Siblings match: fail (findings 9, 20; 4.3a against 8.5a in finding 5).
- Every persona can finish the task: fail for the large-text persona on detail and the filter sheet (findings 1 to 4).
- Stays within three minutes: pass. Shelf to first question is 3 taps; nothing adds a wait.
- No happy-path-only state: pass, with findings 13 and 16.

## 5. Checked and found sound

- **Done-when:** loading, empty, no-results and offline each have a frame for every screen that can reach the state; the n/a reasons hold.
- **Contrast:** every text run on every frame of all 18 files, in light, dark and high contrast, measured against its real background: none below 4.5:1, or 3:1 for large text. Non-text contrast (borders, icons) was judged by eye on the frames in §2 only.
- **Targets:** every control on every frame is at least 48 × 48 dp, except the play mode's segments, drawn 40 dp tall inside a 48 dp group and annotated with a 48 dp touch target. No control lacks an accessible name. No text is truncated or clipped at the default size.
- **Thumb reach:** Play quiz at y 759, Continue quiz at 759, Play again at 733, "Show N quizzes" at 835, Try again at 530 to 583, Go to Today at 583 to 587, Browse at 570, all of 915: in the lower half. 4.3a is the one exception (finding 5).
- **OFF-06, OFF-07:** the offline banner is a 34 dp status line under the header, never a modal; the saved copy stays usable under it (2.4, 3.5, 5.5, 6.6, 12.6); where nothing is saved the state says why and offers Today. Slow states name the wait at 3 s and add Try again at 6 s.
- **Error copy (4.3):** every error says what happened and what to do; no code is shown.
- **EXP-02, EXP-03, EXP-05:** domain, topic and quiz list are pushes; recent searches, a typo that still finds, and topics on no results are all drawn; first-page skeleton, next page, failed next page, end of list and the offline end are drawn.
- **EXP-04:** chips in a form sheet and a chip row; no dropdown anywhere.
- **PLAY-01 (ADR 0116):** title, cover band, domain and topic, question count, duration, difficulty and question types are on 11.1; Play is the primary and Challenge a friend the secondary; no creator, no rating.
- **Plurals (4.5):** "1 quiz" and "14 quizzes", "1 topic, 4 quizzes", "about 1 minute" and "about 3 minutes" are on the frames.
- **Consistency with DS-03 and DS-04:** cards, status tags, progress bars, empty states with the static mascot, the ink primary button and the banner match the core loop's; high-contrast frames add outlines rather than new colours.

## 6. Response

The UI designer's fix round 1, 2026-12-15, with the PM's rulings of the same day. Boards rebuilt: 19 files, 208 frames, 0 layout issues; `states.mjs --check` passes.

1. **Fixed** (11.1d, 11.2d): the largest-text frames are drawn to the true end of the page, and the page has a bottom inset as tall as the pinned bar. Measured: Challenge a friend at 1591 to 1757 and Play quiz pinned at 2252 to 2345 on 11.1d; 1952 to 2118 and 2146 to 2308 on 11.2d. Nothing is drawn under the bar. Board 11's notes add a Layout line.
2. **Fixed** (11.4a): drawn in full, 4037 dp. The description, facts, Challenge a friend (3247 to 3413), the play mode and its line all end above the pinned Play quiz (3908 to 4001).
3. **Fixed** (10.1d, 10.2d, and the sheet at every size): the sheet opens at its tallest detent inside one 915 dp screen. The title row and the primary stay, and the chip groups scroll between them. "Show 14 quizzes" sits at 729 to 891.
4. **Fixed** (4.3d): at the largest text the mascot is left out and Clear filters comes before the line, at 671 to 764. That is on the first screen, above the pinned tab bar (809), and in the lower half.
5. **Fixed** (4.3a to 4.3c): the old frame cut the chips group's markup open, which pushed the empty state up. Clear filters now sits at 592 to 640, as on 8.5a.
6. **Answered** (4.1 to 4.3, 8.1 to 8.5): PM ruling: "Filters" and "Filters · 2" stay, as Material's own label. The PM adds a design standards 4.1 exception in the fold-in. Nothing changed.
7. **Fixed** (1.2d added; 1.1d, 1.3d): the grid's largest-text frame is drawn to the end of the page. It is one column, and "Entertain-ment" hyphenates instead of breaking inside the word. Board 1 is split into `-1` and `-2` to stay under 8000 px.
8. **Fixed in the drawing, proposed for DS-03** (1.1d, 1.3d, 2.4d, 3.1d, 7.2d, 8.1d): QuizCard S titles hyphenate ("Earth-quakes"), as Android's `hyphenationFrequency` does. The trailing chevron is gone too (see the PM ruling below), which gives the title 32 dp more. Recording hyphenation on the component is DS-03's work, so it is in the record's §7 as a proposed ticket.
9. **Fixed** (boards 3 to 6, and 10 behind the sheet): domain, topic and collection keep the Explore tab bar (§8.3), and their reading orders end with Tabs. Go to Today stays on the offline states as the way to saved quizzes. Search before results (board 7) has the keyboard up, which covers the tab bar until it is dismissed. Quiz detail is a shared route outside the tabs, so it has no tab bar.
10. **Fixed** (1.1, 1.3, 2.4 tiles): a shelf tile's label says what the tile shows, for example "The Solar System, Science, about 3 minutes. New." (`a11y.quiz.tile`).
11. **Fixed** (11.3a to 11.3c), PM ruling: Practice is the replay of a completed quiz (PLAY-02). The primary is "Practice", with "Half XP. Timed, as Standard." above it and no Standard or Relaxed choice. A replayed daily says "No XP. Timed, as Standard.", and at accessibility text sizes the line says "Half XP. No clock at this text size." (ADR 0115). Both are forms in `copy.tsv`; 11.3 draws only the default, as an AX frame would push the board past 8000 px. The choice appears only on a first play.
12. **Fixed** (11.1d, 11.4a), per ADR 0115: at the largest text the Standard line reads "No clock at this text size. Faster correct answers still earn bonus points."
13. **Fixed** (12.6a to 12.6d): Go to Today is the primary button, at 823 to 879. Play quiz stays disabled with its reason above it. Challenge a friend is left out until the connection returns.
14. **Fixed** (1.2 notes): the 36 dp icon is annotated as the illustration slot, where DS-12's eleven domain illustrations go (EXP-01).
15. **Answered** (board 10): the PM's fold-in records the language-filter deferral. Nothing changed.
16. **Fixed** (9.4a to 9.4d): offline, search opens with the keyboard down and no caret. A tap in the field raises it, and Search then repeats the line.
17. **Fixed** (3.1, 4.2, 4.4, quiz rows everywhere, 8.4): Science's topics add up to 24 (Space 14, Earth science 3, The human body 2, Chemistry 2, Physics 2, Inventions 1). The progress and score lines use each quiz's own question count ("3 of 5 answered", "3 of 5 correct"). 4.2 shows four Easy quizzes of up to 3 minutes. The empty topic is Weather, not Space. On 8.1 the History quiz is replaced by a Geography one, so the chips (All, Science, Geography) cover every result.
18. **Fixed** (4.4a): "No quizzes in Weather yet." / "There are 24 in the rest of Science." The promise is gone.
19. **Fixed** (6.3 to 6.5, 6.7): the header shows no count until the page has loaded. Only the offline copy (6.6), which has the saved page, keeps it.
20. **Fixed in part** (7.x to 9.x, 9.4): search's up button is "Back", as everywhere else. The dimmed recents read "volcanoes", disabled, with "Needs a connection" as a hint. **Answered:** "Drag handle" is the platform's own label (Material 3's `BottomSheetDragHandleDescription`), and the sheet comes from DS-04's lib, which this ticket must not edit.
21. **Fixed** (4.3a to 4.3d, and 8.5a to 8.5c, to keep the siblings matching): the count line is gone in this state. The Filters button stays, and the empty state's title is announced.
22. **Fixed** (11.1d, 11.2d, 11.4a): at the largest text the page ends with Challenge a friend, then the play mode, so the mode comes straight before the pinned primary in focus order. The notes say that this order differs from the default size.
23. **Fixed** (12.4a to 12.4c): no More options menu on a quiz that was taken down. Its line now reads "There are 24 quizzes in Science."
24. **Answered** (all): the Explore flow in DS-02's experience map is the PD's. It is already an open point in the record's §7. Nothing changed here.

**Added by PM ruling, 2026-12-15** (boards 1 to 9, every list item and QuizCard S row): the trailing chevrons are removed. DS-03 says "no chevrons or iOS switches on Android" (standards 1.10), and DS-07 has already removed them from its Settings rows. The record's §7 point on chevrons is closed as fixed. The point on outlined and filled unselected chips stays open for DS-03.
