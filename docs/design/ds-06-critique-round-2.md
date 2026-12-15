# DS-06 critique, round 2: Explore, search, filters and quiz detail

Independent critique of the boards at `74cf966` on `design/DS-06-explore-screens` (12 boards, 19 files, 208 frames), 2026-12-15. Round 1 is `ds-06-critique.md`.

## 1. Critic and method

- Fable 5.2, a fresh subagent in its own worktree (`agent-a00827521ad04799a`). It did not use round 1's probe output or the designer's record; the Response lines of round 1 were checked against the frames, not trusted.
- All 19 files were rebuilt (0 layout issues). My own headless-Chrome probe then measured every frame: each control's role, name, state and box; each text run's size and contrast against its real background; fills and borders of controls; clipped boxes; and the Motion, Reduce Motion and Haptics notes of all 60 rows.
- **Looked at by eye: all 208 frames**, as contact sheets cut from full-board screenshots. Light, dark and high-contrast frames at half size; largest-text frames at 0.45 (11.4a at 0.37). At these sizes layout, order, overlap, wrapping and tone are visible; 13 px text is not readable, so small copy was read from the probe.
- Rule 4.6 was measured, not eyeballed: every string made 40% longer (twice as long up to 10 characters) on 1.1a, 1.2a, 2.4a, 3.1a, 4.2a, 5.3a, 6.1a, 7.1a, 7.2a, 8.1a, 8.5a, 10.2a, 10.4a, 10.5a, 11.1a, 11.2a, 11.3a and 12.6a.
- PM rulings taken as given: "Filters" stays (4.1 exception at the fold-in); the language filter deferral is recorded at the fold-in.

## 2. Round-1 findings against the frames

| # | Round-1 severity | Status | Frames looked at | What I saw |
|---|---|---|---|---|
| 1 | blocker | closed | 11.1d, 11.2d | Challenge a friend at y 1591 to 1757, Play quiz pinned at 2252 to 2345 of 2381. Nothing is under the bar. |
| 2 | blocker | closed | 11.4a | Drawn in full, 4037 dp. Description, facts, Challenge a friend, play mode and its line all end above the pinned Play quiz. |
| 3 | blocker | closed | 10.1d, 10.2d | The sheet sits inside one 915 dp screen; the title row and "Show 14 quizzes" stay and the groups scroll between. See new finding 3. |
| 4 | blocker | closed | 4.3d | No mascot; Clear filters comes before the line and is above the one-screen line. |
| 5 | blocker | closed | 4.3a to 4.3c, 8.5a | Clear filters at about y 600, in the lower half, and at the same place as on 8.5a. |
| 6 | blocker | closed by PM ruling | 4.x, 8.x | "Filters" unchanged. Not a finding once the 4.1 exception is in the fold-in. |
| 7 | should-fix | closed | 1.2d | One column to the end of the page; "Entertain-ment" hyphenates; no name breaks inside a word. |
| 8 | should-fix | closed | 1.3d, 2.4d, 3.1d, 8.1d | "Volcanoes and Earth-quakes" hyphenates; no chevron. Same class of break remains elsewhere: new finding 1. |
| 9 | should-fix | closed | boards 3 to 6, 10 | The Explore tab bar is on every domain, topic and collection frame and behind the sheet. Search offline is the exception: new finding 2. |
| 10 | should-fix | closed | 1.1a | Tile label reads "Big Cats, Nature & Animals, about 1 minute. New.", as the tile shows. |
| 11 | should-fix | closed | 11.3a to 11.3c | No Standard or Relaxed choice; "Half XP. Timed, as Standard." above a primary "Practice". See new finding 8 on the wording. |
| 12 | should-fix | closed | 11.1d, 11.4a | "No clock at this text size. Faster correct answers still earn bonus points." This matches D13 and ADR 0115: Untimed hides the clock and keeps the speed bonus. |
| 13 | should-fix | closed | 12.6a to 12.6d | Go to Today is the primary; one disabled Play quiz with its reason above it; no Challenge a friend. |
| 14 | should-fix | not verified | 1.2a to 1.2c | The fix is a note only; I did not read board 1.2's Tokens note. The tiles still show a stroke icon. |
| 15 | should-fix | closed by PM ruling | board 10 | Not a finding once the deferral is recorded. |
| 16 | should-fix | closed | 9.4a to 9.4d | Keyboard down, no caret; focus starts on Back. What is left is new finding 2. |
| 17 | minor | open in part | 1.1a, 4.1a, 6.1a | Science's topics now add up to 24 and the score lines use each quiz's own count. But "Planets by Size" is New on 1.1a, completed ("3 of 5 correct") on 4.1a and in progress ("3 of 5 answered") on 6.1a; "Moon Landings" is in progress on 4.1a and New on 6.1a. |
| 18 | minor | closed | 4.4a | "No quizzes in Weather yet." / "There are 24 in the rest of Science." |
| 19 | minor | closed | 6.3 to 6.7 | No count while loading, slow, failed or offline without a copy; 6.6 keeps it with the saved page. |
| 20 | minor | closed | 7.x, 9.4a | The up button is "Back"; the dimmed recents are "volcanoes", disabled. The "Drag handle" answer was not checked. |
| 21 | minor | closed | 4.3a, 8.5a | No count line; the title appears once. |
| 22 | minor | closed | 11.1d, 11.2d, 11.4a | The page ends Challenge a friend, play mode, then the pinned primary. |
| 23 | minor | closed | 12.4a to 12.4c | No More options menu. |
| 24 | minor | open | all | DS-02 still has no Explore flow; the PD's work, outside this ticket. |

Count: 19 closed on the frames, 2 closed by PM ruling, 2 open (both minor), 1 not verified. No round-1 blocker is open.

## 3. New findings

No new finding fails a numbered rule or a requirement, so none is a blocker.

| # | Severity | Frames | Rule | What I saw | Suggested fix |
|---|---|---|---|---|---|
| 1 | should-fix | 7.1d | 1.3, A11Y-03; low-vision persona (spec §4) | At the largest text "Clear all" shares a row with "Recent searches" and breaks inside the word: "Clea / r all" (measured 138 dp wide, 154 tall). Nothing clips, but it is the same mid-word break round 1 raised as finding 8. | At the largest text put "Clear all" on its own line under the heading, as the shelves do with "See all". |
| 2 | should-fix | 9.4a to 9.4d | §8.3; standards §6 checklist (siblings match; offline gives a way forward) | Search offline has the keyboard down and no tab bar, while 9.1 to 9.3 keep it. The Response to finding 9 says the keyboard is what hides the bar on search; here there is no keyboard. Every other offline state offers "Go to Today"; this one offers only Back (the notes: "None that need the server; Up works"). | Draw the tab bar on 9.4, or add "Go to Today" as on 2.5, 5.8 and 6.7. |
| 3 | should-fix | 10.1d, 10.2d | 1.3; standards §6 checklist (every persona can finish the task) | At the largest text the pinned "Show 14 quizzes" is two lines and 162 dp tall, and the scroll area shows exactly the three Duration chips. The cut falls between groups, so nothing shows that Difficulty and Question types are below. | Let the next group's heading show above the primary, or keep the primary to one line at this size, and say in the notes that the list scrolls. |
| 4 | should-fix | 3.1a to 3.1d, 3.5 against 7.2, 7.3, 8.1, 8.4 | standards §6 checklist (siblings match; five-second read) | With the chevrons gone, a topic row on the domain page is two lines of text with no icon, divider or container, above quiz rows that are cards. In search the same topic row carries a domain icon. On 3.1 the topics no longer look tappable. | Give the domain page's topic rows the leading icon the search rows have, or a divider. |
| 5 | should-fix | 1.1, 1.2, 8.1, 10.x (light and dark) | A11Y-06 (3:1 for UI components) | Measured fill against the surface, no border: unselected chips 1.13 to 1.38:1, the search bar 1.25 (light) and 1.05 (dark), category tiles down to 1.52 (Sports), 2.08 (Nature & Animals), 2.09 (Technology) and 2.10 (Food & Cooking) in light. The text on each passes, so each control can be found; its edge and hit area cannot. High contrast adds a 2 dp border and passes. These are DS-03's components. | Settle it in DS-03 with the open chip point: a 1 dp `border` edge on chips and the search bar in light and dark. |
| 6 | minor | 2.1b, 2.2b, 3.2b, 5.1b, 6.3b, 9.1b, 12.1b | spec §5 principle 2 (a response at once) | In dark the skeleton blocks almost vanish into the surface; a loading page reads as blank. Light and high contrast are clear. | A lighter skeleton fill in dark (DS-03). |
| 7 | minor | 1.1d, 1.3d, 2.4d | spec §5 principle 3; low-vision persona | At the largest text the shelves become rows whose line is "Science · 8 questions · Medium"; the tiles at the default size say "Science · about 3 minutes". The "5-minute quizzes" shelf then shows no duration. | Keep the duration in the row's line on shelves at the largest text. |
| 8 | minor | 11.3a to 11.3c | 4.2; spec §5 principle 1 | "Half XP. Timed, as Standard." names a mode this screen no longer shows, in 13 px type above the button. | "Timed. Half XP." |
| 9 | minor | 11.x, 12.5, 12.6 | A11Y-05 | The fact "8 questions" carries a tick, the mark for correct; on 11.3 the score line with a filled tick sits right under it. | A list or question icon for the count. |
| 10 | minor | 1.2, 12.5 | 3.1 | Two motion notes name no token: "Press: scale 0.98 and a 12% veil" (1.1 says "instant" for the same press) and "The spinner turns." (10.3 cites DS-03 decision 37 for the same spinner). The rule is met in substance. | Add "(instant)" and the decision reference. |

## 4. Verdicts on what round 1 left open

| Rule | Verdict | Basis |
|---|---|---|
| 1.5 Reduce Motion | pass, every board | All 60 rows have a Reduce Motion line. Fades are 150 ms, skeletons are static, pushes use the system cross-fade, the banner appears without sliding. |
| 1.8 Feedback | pass, every board | All 60 rows name their haptics (`selection` on rows, tiles and chips; `tap` on primaries; none on disabled). Rows and tiles write their pressed state; buttons take theirs, and the haptic of secondary and tertiary buttons, from DS-03 13.1. Nothing waits silently: Play shows "Starting" (12.5), the sheet's button a spinner (10.3). |
| §3 Motion | pass, with new finding 10 | Transform and opacity only; the only loops are the skeleton pulse and loading spinners (3.6); no `celebrate` or `milestone`; no animation delays a tap. |
| 4.6 Longer strings | pass on the 18 frames measured | No string leaves the phone, no box clips, no bar leaves the screen. Rows and tiles grow taller; chips wrap; on 11.1a the pinned bar grows and the page still scrolls above it. |
| A11Y-06, text | pass | No text run on any of the 208 frames is below 4.5:1 (3:1 large). |
| A11Y-06, non-text | see new finding 5 | High contrast passes; light and dark rest on DS-03's borderless fills. |
| A11Y-07 | pass | Every control is at least 48 × 48 dp, except the play mode's 40 dp segments, annotated with a 48 dp target (as round 1). |

## 5. Checked and found sound

- **The fix round's additions:** board 1's split (-1, -2) loses no frame; 1.2d; the sheet's pinned layout at every size (primary at 836 to 892 at the default size); offline quiz detail (12.6, 12.7); Practice on 11.3; the Untimed line on 11.1d and 11.4a.
- **Dark and high contrast, by eye:** dark uses tonal surfaces, not inverted light; high contrast adds outlines to cards, chips, the search bar, progress bars and the tab's pill, and adds no colour. Status tags, progress bars and the mascot hold up in all three.
- **Thumb reach, by eye and measured:** Try again, Go to Today, Clear filters, Browse Science and Browse categories all sit in the lower half; Play, Continue and Practice are pinned at the bottom.
- **Empty, error, offline and slow states** (boards 2, 3, 5, 6, 9, 12): each says what happened and offers an action, except search offline (new finding 2). Paging (5.2 to 5.5): next page, failed next page with Try again, the end line and the offline end line are all drawn.
- **Largest text, by eye:** no overlap or clipping on any of the 17 largest-text frames; hyphenation holds on quiz titles and category names.

## 6. Not done

- No frame was skipped by eye, but none was viewed at full size; fine detail (icon strokes, 1 dp edges, text under 14 px) was measured, not seen.
- The canvas page "Explore (DS-06)" (version `1797274002-8bca`) was not compared with the local build.
- Of the notes, only Motion, Reduce Motion and Haptics were read for all 60 rows. Reading order, roles and focus notes were read for 9.4 only; round-1 finding 14's note and the "Drag handle" answer were not checked.
- Rule 4.6 was not measured on largest-text, dark or high-contrast frames.
- iOS frames do not exist yet (Android first), so nothing here speaks for iOS.

## 7. Response

The designer's answers, fix round 2 (2026-12-15), with the PM's rulings. All 19 files rebuilt: 208 frames, 0 layout issues, `states.mjs --check` passes.

- **New 1 (7.1d, "Clear all" breaks mid-word): fixed.** At the largest text "Clear all" sits on its own line under "Recent searches", as "See all" does on the shelves (`b07.mjs`, 7.1 description).
- **New 2 (9.4, search offline has no way out): fixed.** 9.4 now keeps the tab bar, as 9.1 to 9.3 do, so Today is one tap away; the notes list "Tabs" in the reading order. No extra "Go to Today" button: with the tab bar it would be a second route to the same place, and it would sit in the upper half.
- **New 3 (10.1d, 10.2d, no hint of more groups): fixed.** At the largest text the sheet rises to 16 dp below the top and its scroll area fades over the last 40 dp, so the top of the "Difficulty" heading shows above the primary. The Reach note says the list scrolls.
- **New 4 (3.1, 3.5, topic rows look untappable): fixed.** Domain topic rows lead with the 40 dp domain swatch, as the topic rows in search (7.2, 8.1).
- **New 5 (non-text contrast of unselected chips, search bar, category tiles): answered, PM ruling.** These are DS-03 components and DS-06 does not change them. Recorded in `ds-06-explore.md` §7 as a DS-03 open point, with the ratios measured here.
- **New 6 (dark skeleton nearly invisible): answered, PM ruling.** DS-03's skeleton fill; recorded in `ds-06-explore.md` §7 as a DS-03 open point.
- **New 7 (largest-text shelf rows lose the duration): fixed.** Shelf rows at the largest text keep the tile's line and label: "Science · about 3 minutes". It fits: the line is shorter than the row's usual one.
- **New 8 ("Half XP. Timed, as Standard."): fixed.** Now "Timed. Half XP.", and "Timed. No XP." for a replayed daily, on 11.3, in `copy.tsv` and in the record.
- **New 9 (the tick on "8 questions"): fixed.** The question count uses a list icon; the tick is left only for correct.
- **New 10 (motion notes with no token): fixed.** 1.2: "scale 0.98 and a 12% veil of the ink (instant)"; 12.5: "The button's spinner turns (DS-03 decision 37)."
- **Round-1 14 (illustration slot note not verified): answered.** Board 1.2's Tokens note reads: "The 36 dp icon is the illustration slot (EXP-01): DS-12's eleven domain illustrations take its place."
- **Round-1 17 (fixtures disagree): fixed.** One set on every board: Planets by Size and Prime Numbers are completed, Moon Landings is in progress (on board 1 also Ancient Rome in progress and World Capitals completed, each drawn once), the rest are new (1.1, 1.3, 3.1, 4.1, 6.1, 10.x). The notes and description of 4.1 now use Moon Landings' own count ("3 of 6 answered").
- **Round-1 24 (no Explore flow in DS-02): answered.** The product designer's work; proposed as a ticket in `ds-06-explore.md` §7.
