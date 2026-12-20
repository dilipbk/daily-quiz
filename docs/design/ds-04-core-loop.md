# DS-04: core loop screens

Ticket DS-04, issue #50. UI designer, 2026-12-13. Built from DS-03's tokens and components, on the plan in [`docs/plans/DS-04.md`](../plans/DS-04.md) as approved and ruled on 2026-12-13.

The artboards are on the design canvas (https://claude.ai/artifact/SEaVL7SF6RDY9AsFAEK8F6, version 1797174317-679a), page **Core loop (DS-04)**: 19 boards in 34 files, 475 frames. The independent critiques are in [ds-04-critique.md](ds-04-critique.md) (round 1) and [ds-04-critique-round-2.md](ds-04-critique-round-2.md) (round 2). The boards are built by the generator in [`checks/ds-04/`](checks/ds-04/README.md).

## 1. How to read the boards

- One board per screen; one row per state; one frame per theme or text size. Frame `7.3b` is board 7, state 3, second frame (dark). A board taller than the canvas's 8000 px limit is split into parts, one file each; the frame numbers run on across the parts.
- A row that holds two moments (for example 5.2: after 3 s and after 6 s) has a light and a dark frame for each; the row's description names them.
- Frames are Android, 412 × 915 dp, the Galaxy A14 class of spec §15.1 (ADR 0104). Branded content is the same on iPhone; each board notes where its primary sits on a 390 × 844 iPhone (rule 1.6). iPhone chrome comes with the iOS phase. Board 16's tablet frames are drawn at 1280 × 800 dp and shown at 67.5%.
- Every state has a light and a dark frame. Every row also has a high-contrast frame (light high contrast; design standards 1.2). The default and densest states have a largest-text frame: AX5 or 200%, whichever is bigger, per type token; chrome caps at 1.6× (DS-03 decision 7). A dashed line marks one screen's height on those frames; the bar under it is pinned and the content scrolls above it. A largest-text question frame is one page that scrolls, with nothing pinned and no timer: at accessibility text sizes the timer setting is Untimed by default (ADR 0115, owner, 2026-12-14). Its points are scored as Standard, speed bonus included (D13, §10.5).
- Beside each row: reading order, role, label and state, focus and announcements, haptics and sound, motion with its Reduce Motion version, taps, reach and targets, copy forms and tokens. Each board's header lists the states that are not drawn, with the reason.
- The session boards draw the machine states of spec §10.2. Rows 7.1 to 7.9 and board 14 hold the states that do not depend on the question type; boards 8 to 12 hold `presenting`, `locked`, `revealing` and `explaining` once per type. The table in §3 maps each state and type to its frames.
- Sample content: one Global Daily of 8 questions across five domains, holding all five types, so every board shows the same quiz; Daily 5 at 5 questions proves any count.

## 2. Index

This is the screen index for DS-04's frames until `docs/design/screens.md` exists (DS-09). One line per canvas file.

| Board (canvas file, size in px, frames) | Frames | Requirements |
|---|---|---|
| 1 Today: daily available (`ds04-01-today-available.dc.html`, 2244 × 7381, 11 frames) | 1.1 Default: a returning player: 1.1a Light, 1.1b Dark, 1.1c High contrast, 1.1d Largest text<br>1.2 A new player’s first Today (empty): 1.2a Light, 1.2b Dark, 1.2c High contrast<br>1.3 With the username card: 1.3a Light, 1.3b Dark, 1.3c High contrast<br>1.4 Largest text: “Your turn” opened: 1.4a Largest text | §9.1, DLY-04 (available), DLY-01, DLY-02, XP-03, STK-01, A11Y-01, A11Y-03, A11Y-07 |
| 2 Today: daily in progress (`ds04-02-today-in-progress.dc.html`, 2244 × 6760, 13 frames) | 2.1 Daily in progress: 2.1a Light, 2.1b Dark, 2.1c High contrast<br>2.2 The densest Today: 2.2a Light, 2.2b Dark, 2.2c High contrast, 2.2d Largest text<br>2.3 The densest Today, scrolled to its end: 2.3a Light, 2.3b Dark, 2.3c High contrast<br>2.4 At 00:00: the unfinished daily closes: 2.4a Light, 2.4b Dark, 2.4c High contrast | §9.1 (items 2, 3, 6), DLY-04 (in progress), §10.6, PLAY-07, A11Y-01, A11Y-03, A11Y-07 |
| 3 Today: daily completed (`ds04-03-today-completed.dc.html`, 2244 × 7085, 16 frames) | 3.1 Completed, in the visit that finished it: 3.1a Light, 3.1b Dark, 3.1c High contrast, 3.1d Largest text<br>3.2 Result waiting to sync, rank held: 3.2a Light, 3.2b Dark, 3.2c High contrast<br>3.3 Synced: the rank arrives: 3.3a Light, 3.3b Dark, 3.3c High contrast<br>3.4 Couldn’t sync yet: 3.4a Light, 3.4b Dark, 3.4c High contrast<br>3.5 Streak corrected after validation: 3.5a Light, 3.5b Dark, 3.5c High contrast | §9.1, DLY-04 (completed), DLY-05, DLY-06, RES-05, OFF-03, OFF-06, STK-02, XP-03, A11Y-01, A11Y-03, A11Y-05 |
| 4 Today: next unlock (`ds04-04-today-next-unlock.dc.html`, 2244 × 5253, 10 frames) | 4.1 Default: the countdown, and the primary moves down: 4.1a Light, 4.1b Dark, 4.1c High contrast, 4.1d Largest text<br>4.2 The last minute before 00:00: 4.2a Light, 4.2b Dark, 4.2c High contrast<br>4.3 00:00 arrives while Today is open: 4.3a Light, 4.3b Dark, 4.3c High contrast | §9.1, DLY-04 (next unlock), DLY-02, STK-03, A11Y-01, A11Y-03, A11Y-07 |
| 5 Today: conditions (`ds04-05-today-conditions.dc.html`, 2696 × 7623, 19 frames) | 5.1 Loading: 5.1a Light, 5.1b Dark, 5.1c High contrast<br>5.2 Slow: after 3 s and after 6 s: 5.2a Light · 3 s, 5.2b Dark · 3 s, 5.2c Light · 6 s, 5.2d Dark · 6 s, 5.2e High contrast<br>5.3 Today’s quiz could not load: 5.3a Light, 5.3b Dark, 5.3c High contrast, 5.3d Largest text<br>5.4 Offline, with today’s quizzes on the phone: 5.4a Light, 5.4b Dark, 5.4c High contrast, 5.4d Largest text<br>5.5 Offline, with nothing prefetched: 5.5a Light, 5.5b Dark, 5.5c High contrast | §9.1, §15.2, DLY-07, OFF-01, OFF-06, OFF-07, EXP-05, A11Y-01, A11Y-03, A11Y-04 |
| 6 Daily goal picker (`ds04-06-daily-goal-picker.dc.html`, 2244 × 1534, 4 frames) | 6.1 The goal choices: 6.1a Light, 6.1b Dark, 6.1c High contrast, 6.1d Largest text | XP-03, §9.1 (item 5), §12.1, A11Y-01, A11Y-03, A11Y-07 |
| 7 Session: start and end (part 1 of 2) (`ds04-07-session-start-end-1.dc.html`, 2696 × 4877, 16 frames) | 7.1 loading: a new or a restored session: 7.1a Light, 7.1b Dark, 7.1c High contrast<br>7.2 loading: slow, at 3 s and at 6 s: 7.2a Light · 3 s, 7.2b Dark · 3 s, 7.2c Light · 6 s, 7.2d Dark · 6 s, 7.2e High contrast<br>7.3 error: the session could not load: 7.3a Light, 7.3b Dark, 7.3c Largest text, 7.3d Light · trying again, 7.3e High contrast<br>7.4 error: offline, and the quiz is not on the phone: 7.4a Light, 7.4b Dark, 7.4c High contrast | §10.2 loading, error; §9.2, §10.6, PLAY-07, OFF-06, A11Y-01, A11Y-02, A11Y-03, A11Y-04 |
| 7 Session: start and end (part 2 of 2) (`ds04-07-session-start-end-2.dc.html`, 3148 × 6047, 20 frames) | 7.5 intro: 3, 2, 1: 7.5a Light · “3”, 7.5b Light · “2”, 7.5c Light · “1”, 7.5d Dark · “3”, 7.5e High contrast · “3”, 7.5f Largest text, Standard chosen · “3”<br>7.6 intro with Reduce Motion: 7.6a Light, 7.6b Dark, 7.6c High contrast<br>7.7 finishing: after the last question: 7.7a Light · OK, 7.7b Dark · OK, 7.7c Light · QUEUED, offline, 7.7d Dark · QUEUED, offline, 7.7e High contrast<br>7.8 abandoned: back on Today, the card in progress: 7.8a Light, 7.8b Dark, 7.8c High contrast<br>7.9 reconnecting (Tier A, V2): reference only: 7.9a Light, 7.9b Dark, 7.9c High contrast | §10.2 intro, finishing, abandoned, reconnecting; §9.2, §10.6, DLY-04, RES-05, OFF-06, PLAY-07, A11Y-02, A11Y-04, A11Y-13 |
| 8 Session: single_choice, presenting (part 1 of 5) (`ds04-08-single-choice-1.dc.html`, 2244 × 5261, 13 frames) | 8.1 presenting: the clock running: 8.1a Light, 8.1b Dark, 8.1c High contrast, 8.1d Largest text<br>8.2 presenting: the last 5 seconds: 8.2a Light, 8.2b Dark, 8.2c High contrast<br>8.3 presenting: Untimed: 8.3a Light, 8.3b Dark, 8.3c High contrast<br>8.4 presenting: Extended time, ×1.5: 8.4a Light, 8.4b Dark, 8.4c High contrast | §9.2, §10.2, §10.3, §10.4, §10.5, A11Y-01, A11Y-02, A11Y-03, A11Y-04, A11Y-05, A11Y-07, A11Y-08, A11Y-10, A11Y-13 |
| 8 Session: single_choice, presenting, with long text and pictures (part 2 of 5) (`ds04-08-single-choice-2.dc.html`, 2696 × 7594, 12 frames) | 8.5 presenting: a long question: 8.5a Light, 8.5b Dark, 8.5c High contrast, 8.5d Largest text<br>8.6 presenting: a question with a picture: 8.6a Light, 8.6b Dark, 8.6c High contrast<br>8.7 presenting: the picture is slow, then fails: 8.7a Slow · Light, 8.7b Slow · Dark, 8.7c Failed · Light, 8.7d Failed · Dark, 8.7e High contrast | §9.2, §10.2, §10.3, §10.4, §10.5, A11Y-01, A11Y-02, A11Y-03, A11Y-04, A11Y-05, A11Y-07, A11Y-08, A11Y-10, A11Y-13 |
| 8 Session: single_choice, locked and revealing (part 3 of 5) (`ds04-08-single-choice-3.dc.html`, 2244 × 5356, 14 frames) | 8.8 The tap, then locked: 8.8a Pressed · Light, 8.8b Locked · Light, 8.8c Locked · Dark, 8.8d Locked · High contrast<br>8.9 revealing: correct: 8.9a Light, 8.9b Dark, 8.9c High contrast, 8.9d Largest text<br>8.10 revealing: incorrect: 8.10a Light, 8.10b Dark, 8.10c High contrast<br>8.11 revealing: time ran out: 8.11a Light, 8.11b Dark, 8.11c High contrast | §9.2, §10.2, §10.3, §10.4, §10.5, A11Y-01, A11Y-02, A11Y-03, A11Y-04, A11Y-05, A11Y-07, A11Y-08, A11Y-10, A11Y-13 |
| 8 Session: single_choice, explaining (part 4 of 5) (`ds04-08-single-choice-4.dc.html`, 2244 × 5049, 7 frames) | 8.12 explaining: correct, the explanation collapsed: 8.12a Light, 8.12b Dark, 8.12c High contrast, 8.12d Largest text<br>8.13 explaining: incorrect, the explanation open: 8.13a Light, 8.13b Dark, 8.13c High contrast | §9.2, §10.2, §10.3, §10.4, §10.5, A11Y-01, A11Y-02, A11Y-03, A11Y-04, A11Y-05, A11Y-07, A11Y-08, A11Y-10, A11Y-13 |
| 8 Session: single_choice, explaining, at the end and with auto-advance (part 5 of 5) (`ds04-08-single-choice-5.dc.html`, 1792 × 3851, 9 frames) | 8.14 explaining: after time ran out: 8.14a Light, 8.14b Dark, 8.14c High contrast<br>8.15 explaining: the last question: 8.15a Light, 8.15b Dark, 8.15c High contrast<br>8.16 explaining: auto-advance on: 8.16a Light, 8.16b Dark, 8.16c High contrast | §9.2, §10.2, §10.3, §10.4, §10.5, A11Y-01, A11Y-02, A11Y-03, A11Y-04, A11Y-05, A11Y-07, A11Y-08, A11Y-10, A11Y-13 |
| 9 Session: true_false (`ds04-09-true-false.dc.html`, 2244 × 7214, 20 frames) | 9.1 presenting: 9.1a Light, 9.1b Dark, 9.1c High contrast, 9.1d Largest text<br>9.2 locked: 9.2a Light, 9.2b Dark, 9.2c High contrast<br>9.3 revealing: correct: 9.3a Light, 9.3b Dark, 9.3c High contrast, 9.3d Largest text<br>9.4 revealing: incorrect: 9.4a Light, 9.4b Dark, 9.4c High contrast<br>9.5 revealing: time ran out: 9.5a Light, 9.5b Dark, 9.5c High contrast<br>9.6 explaining: 9.6a Light, 9.6b Dark, 9.6c High contrast | §9.2, §10.2, §10.3, §10.4, A11Y-01, A11Y-02, A11Y-03, A11Y-05, A11Y-07 |
| 10 image_choice: presenting and locked (part 1 of 2) (`ds04-10-image-choice-1.dc.html`, 2696 × 7494, 18 frames) | 10.1 Presenting: four pictures: 10.1a Light, 10.1b Dark, 10.1c High contrast, 10.1d Largest text<br>10.2 Presenting: three pictures: 10.2a Light, 10.2b Dark, 10.2c High contrast<br>10.3 Presenting: pictures loading, then slow: 10.3a Light, loading, 10.3b Dark, loading, 10.3c Light, after 2 s, 10.3d Dark, after 2 s, 10.3e High contrast<br>10.4 Presenting: one picture failed: 10.4a Light, 10.4b Dark, 10.4c High contrast<br>10.5 Locked: 10.5a Light, 10.5b Dark, 10.5c High contrast | §7.4, §9.2, §10.2, §10.3, §10.4, QT-01, QT-05, A11Y-01, A11Y-02, A11Y-03, A11Y-05, A11Y-07, A11Y-10 |
| 10 image_choice: revealing and explaining (part 2 of 2) (`ds04-10-image-choice-2.dc.html`, 2244 × 6357, 13 frames) | 10.6 Revealing: correct: 10.6a Light, 10.6b Dark, 10.6c High contrast, 10.6d Largest text<br>10.7 Revealing: incorrect: 10.7a Light, 10.7b Dark, 10.7c High contrast<br>10.8 Revealing: timed out: 10.8a Light, 10.8b Dark, 10.8c High contrast<br>10.9 Explaining: 10.9a Light, 10.9b Dark, 10.9c High contrast | §7.4, §9.2, §10.2, §10.3, §10.4, QT-01, QT-05, A11Y-01, A11Y-02, A11Y-03, A11Y-05, A11Y-07, A11Y-10 |
| 11 type_answer: presenting and locked (part 1 of 2) (`ds04-11-type-answer-1.dc.html`, 2244 × 5235, 14 frames) | 11.1 Presenting: empty: 11.1a Light, 11.1b Dark, 11.1c High contrast, 11.1d Largest text<br>11.2 Presenting: typing: 11.2a Light, 11.2b Dark, 11.2c High contrast, 11.2d Largest text<br>11.3 Presenting: at the 256-character cap: 11.3a Light, 11.3b Dark, 11.3c High contrast<br>11.4 Locked: 11.4a Light, 11.4b Dark, 11.4c High contrast | §7.4, QT-03, QT-05, §9.2, §10.2, §10.3, §10.4, ADR 0084, ADR 0110, A11Y-01, A11Y-02, A11Y-03, A11Y-05, A11Y-07 |
| 11 type_answer: revealing and explaining (part 2 of 2) (`ds04-11-type-answer-2.dc.html`, 2696 × 6044, 18 frames) | 11.5 Revealing: correct: 11.5a Light, 11.5b Dark, 11.5c High contrast, 11.5d Largest text<br>11.6 Revealing: correct by an accepted alias, or with a forgiven typo: 11.6a Light, alias, 11.6b Dark, alias, 11.6c Light, typo, 11.6d Dark, typo, 11.6e High contrast<br>11.7 Revealing: incorrect: 11.7a Light, 11.7b Dark, 11.7c High contrast<br>11.8 Revealing: timed out with text typed: 11.8a Light, 11.8b Dark, 11.8c High contrast<br>11.9 Explaining: 11.9a Light, 11.9b Dark, 11.9c High contrast | §7.4, QT-03, QT-05, §9.2, §10.2, §10.3, §10.4, ADR 0084, ADR 0110, A11Y-01, A11Y-02, A11Y-03, A11Y-05, A11Y-07 |
| 12 ordering: presenting (part 1 of 3) (`ds04-12-ordering-1.dc.html`, 2244 × 6846, 16 frames) | 12.1 presenting: the starting order: 12.1a Light, 12.1b Dark, 12.1c High contrast, 12.1d Largest text<br>12.2 presenting: a row picked up (drag): 12.2a Light, 12.2b Dark, 12.2c High contrast<br>12.3 presenting: tap a row, then tap its place: 12.3a Light, 12.3b Dark, 12.3c High contrast<br>12.4 presenting: “Move up” and “Move down” (screen reader, switch, keyboard): 12.4a Light, 12.4b Dark, 12.4c High contrast<br>12.5 presenting: the last 5 seconds: 12.5a Light, 12.5b Dark, 12.5c High contrast | §10.2 (presenting, locked, revealing, explaining), §7.4 QT ordering, §9.2, §10.3, §10.4, A11Y-01, A11Y-02, A11Y-03, A11Y-05, A11Y-07, A11Y-09 |
| 12 ordering: locked and revealing (part 2 of 3) (`ds04-12-ordering-2.dc.html`, 2244 × 6151, 14 frames) | 12.6 locked: the order is being checked: 12.6a Light, 12.6b Dark, 12.6c High contrast<br>12.7 revealing: correct: 12.7a Light, 12.7b Dark, 12.7c High contrast, 12.7d Largest text<br>12.8 revealing: incorrect, first each row is marked: 12.8a Light, 12.8b Dark, 12.8c High contrast, 12.8d Largest text<br>12.9 revealing: incorrect, then the right order is shown: 12.9a Light, 12.9b Dark, 12.9c High contrast | §10.2 (presenting, locked, revealing, explaining), §7.4 QT ordering, §9.2, §10.3, §10.4, A11Y-01, A11Y-02, A11Y-03, A11Y-05, A11Y-07, A11Y-09 |
| 12 ordering: time ran out, and explaining (part 3 of 3) (`ds04-12-ordering-3.dc.html`, 2696 × 5225, 12 frames) | 12.10 revealing: time ran out: 12.10a Light, 12.10b Dark, 12.10c High contrast<br>12.11 explaining: after an incorrect order: 12.11a Light, 12.11b Dark, 12.11c High contrast, 12.11d Largest text<br>12.12 explaining: after a correct order, and after a timeout: 12.12a Correct, light, 12.12b Correct, dark, 12.12c Time’s up, light, 12.12d Time’s up, dark, 12.12e High contrast | §10.2 (presenting, locked, revealing, explaining), §7.4 QT ordering, §9.2, §10.3, §10.4, A11Y-01, A11Y-02, A11Y-03, A11Y-05, A11Y-07, A11Y-09 |
| 13 OrderingRow: states (part 1 of 2) (`ds04-13-ordering-row-1.dc.html`, 1792 × 4586, 12 frames) | 13.1 States while the player can move rows: 13.1a Light, 13.1b Dark, 13.1c High contrast<br>13.2 The same states at the largest text size: 13.2a Light, largest text, 13.2b Dark, largest text, 13.2c High contrast, largest text<br>13.3 States after “Check answer”: 13.3a Light, 13.3b Dark, 13.3c High contrast<br>13.4 After “Check answer”, at the largest text size: 13.4a Light, largest text, 13.4b Dark, largest text, 13.4c High contrast, largest text | QT (ordering, §7.4), §12.9 (new component), A11Y-01, A11Y-03, A11Y-05, A11Y-07, A11Y-09, A11Y-11, design standards 5 |
| 13 OrderingRow: lists, long text, Reduce Motion (part 2 of 2) (`ds04-13-ordering-row-2.dc.html`, 2244 × 5529, 15 frames) | 13.5 Three rows: the shortest list: 13.5a Light, 13.5b Dark, 13.5c High contrast, 13.5d Largest text<br>13.6 Six rows: the longest list: 13.6a Light, 13.6b Dark, 13.6c High contrast, 13.6d Largest text<br>13.7 Long text: 13.7a Light, 13.7b Dark, 13.7c High contrast, 13.7d Largest text<br>13.8 Reduce Motion: pressed and picked up: 13.8a Light, 13.8b Dark, 13.8c High contrast | QT (ordering, §7.4), §12.9 (new component), A11Y-01, A11Y-03, A11Y-05, A11Y-07, A11Y-09, A11Y-11, design standards 5 |
| 14 Pause (`ds04-14-pause.dc.html`, 2244 × 4858, 13 frames) | 14.1 paused: back from the background, on a timed question: 14.1a Light, 14.1b Dark, 14.1c High contrast<br>14.2 paused: a restored session, opened by Continue quiz: 14.2a Light, 14.2b Dark, 14.2c High contrast<br>14.3 paused: while the explanation was open: 14.3a Light, 14.3b Dark, 14.3c High contrast<br>14.4 paused: with the Untimed setting: 14.4a Light, 14.4b Dark, 14.4c High contrast, 14.4d Largest text | §10.2 paused; §10.3, §10.6, DLY-04, PLAY-07, A11Y-01, A11Y-02, A11Y-03, A11Y-04, A11Y-08 |
| 15 Exit: Leave quiz (`ds04-15-exit.dc.html`, 2244 × 4946, 14 frames) | 15.1 Leaving the Global Daily: 15.1a Light, 15.1b Dark, 15.1c High contrast, 15.1d Largest text<br>15.4 Leaving the Global Daily after 00:00: 15.4a Light, 15.4b Dark, 15.4c High contrast, 15.4d Largest text<br>15.2 Leaving another session that can be resumed: a challenge: 15.2a Light, 15.2b Dark, 15.2c High contrast<br>15.3 Leaving a practice replay: 15.3a Light, 15.3b Dark, 15.3c High contrast | PLAY-07, §10.2 (QUIT_REQUESTED, abandoned), §10.3, §10.6, §9.2 (Esc), DLY-04, CHL-03, DLY-03, A11Y-01, A11Y-03, A11Y-11 |
| 16 Session with accessibility settings (`ds04-16-session-accessibility.dc.html`, 2244 × 6581, 15 frames) | 16.1 Dyslexia-friendly font: 16.1a Light, 16.1b Dark, 16.1c High contrast<br>16.2 Larger answer buttons: 16.2a Light, 16.2b Dark, 16.2c High contrast<br>16.3 Reduce Motion: the timer in its last 5 seconds: 16.3a Light, 16.3b Dark, 16.3c High contrast<br>16.4 A screen reader is running: 16.4a Light, 16.4b Dark, 16.4c High contrast<br>16.5 Tablet, landscape, with a hardware keyboard: light: 16.5a Light · 1280 × 800 dp, shown at 67.5%, 16.5b High contrast<br>16.6 Tablet, landscape, with a hardware keyboard: dark: 16.6a Dark · 1280 × 800 dp, shown at 67.5% | A11Y-12, A11Y-04, A11Y-01, A11Y-02, A11Y-11, A11Y-07, §9.2, §10.3, DS-03 8.4, 9.1, 9.2 |
| 17 Results sequence (part 1 of 4) (`ds04-17-results-1.dc.html`, 2244 × 6222, 13 frames) | 17.1 Settled: the result of a Global Daily (RES-01 step 7, the actions): 17.1a Light, 17.1b Dark, 17.1c High contrast, 17.1d Largest text<br>17.2 Step 1: the celebration, scaled to the result: 17.2a Light, 17.2b Dark, 17.2c High contrast<br>17.3 Step 2: score and accuracy: 17.3a Light, 17.3b Dark, 17.3c High contrast<br>17.4 Step 3: the XP bar fills: 17.4a Light, 17.4b Dark, 17.4c High contrast | RES-01, RES-02, RES-05, §9.3, DLY-03, DLY-06, XP-01, XP-02, STK-01, STK-06, BDG-01, A11Y-02, A11Y-03, A11Y-04 |
| 17 Results sequence (part 2 of 4) (`ds04-17-results-2.dc.html`, 1792 × 6008, 15 frames) | 17.5 Step 4: the streak update: 17.5a Light, 17.5b Dark, 17.5c High contrast<br>17.6 Reduce Motion: the whole result at once: 17.6a Light, 17.6b Dark, 17.6c High contrast<br>17.7 A perfect score: the full celebration, reward 1 of 3: 17.7a Light, 17.7b Dark, 17.7c High contrast<br>17.8 A level up: reward 2 of 3: 17.8a Light, 17.8b Dark, 17.8c High contrast<br>17.9 A badge: reward 3 of 3 (RES-01 step 6): 17.9a Light, 17.9b Dark, 17.9c High contrast | RES-01, RES-02, RES-05, §9.3, DLY-03, DLY-06, XP-01, XP-02, STK-01, STK-06, BDG-01, A11Y-02, A11Y-03, A11Y-04 |
| 17 Results sequence (part 2 of 4, continued) (`ds04-17-results-2b.dc.html`, 2244 × 6300, 5 frames) | 17.10 Settled, with the rewards in their rows: 17.10a Light, 17.10b Dark, 17.10c High contrast, 17.10d Largest text<br>17.20 With the save-progress card: largest text: 17.20d Largest text | RES-01, RES-02, RES-05, §9.3, DLY-03, DLY-06, XP-01, XP-02, STK-01, STK-06, BDG-01, A11Y-02, A11Y-03, A11Y-04 |
| 17 Results sequence (part 3 of 4) (`ds04-17-results-3.dc.html`, 2696 × 7347, 20 frames) | 17.11 A streak milestone: 14 days (the next day’s result): 17.11a the milestone, 1 of 2 · Light, 17.11b the milestone, 1 of 2 · Dark, 17.11c the badge, 2 of 2 · Light, 17.11d the badge, 2 of 2 · Dark, 17.11e High contrast<br>17.12 Rewards with Reduce Motion: 17.12a Light, 17.12b Dark, 17.12c High contrast<br>17.13 A low score: 0 of 8: 17.13a Light, 17.13b Dark, 17.13c High contrast<br>17.14 Daily 5: no rank: 17.14a Light, 17.14b Dark, 17.14c High contrast<br>17.15 A Practice replay of the daily: no XP, no streak: 17.15a Light, 17.15b Dark, 17.15c High contrast<br>17.16 Waiting to sync: the rank is held (RES-05): 17.16a Light, 17.16b Dark, 17.16c High contrast | RES-01, RES-02, RES-05, §9.3, DLY-03, DLY-06, XP-01, XP-02, STK-01, STK-06, BDG-01, A11Y-02, A11Y-03, A11Y-04 |
| 17 Results sequence (part 4 of 4) (`ds04-17-results-4.dc.html`, 2696 × 6285, 18 frames) | 17.17 The result synced: the rank arrives in place: 17.17a Light, 17.17b Dark, 17.17c High contrast<br>17.18 Couldn’t sync yet: 17.18a Light, 17.18b Dark, 17.18c Trying now · Light, 17.18d High contrast<br>17.19 Offline with nothing to play next: “Back to Today”: 17.19a Light, 17.19b Dark, 17.19c High contrast<br>17.20 With the save-progress card: 17.20a Light, 17.20b Dark, 17.20c High contrast, 17.20e Light, scrolled to the end, 17.20f Dark, scrolled to the end<br>17.21 Leaving the results: back lands on Today: 17.21a Light, 17.21b Dark, 17.21c High contrast | RES-01, RES-02, RES-05, §9.3, DLY-03, DLY-06, XP-01, XP-02, STK-01, STK-06, BDG-01, A11Y-02, A11Y-03, A11Y-04 |
| 18 Review answers (part 1 of 2) (`ds04-18-review-1.dc.html`, 2244 × 5231, 8 frames) | 18.1 Default: the top of the list: 18.1a Light, 18.1b Dark, 18.1c High contrast, 18.1d Largest text<br>18.2 An incorrect answer with pictures, and an accepted spelling: 18.2a Light, 18.2b Dark, 18.2c High contrast, 18.2d Largest text | RES-03, RES-02, DLY-03, PLAY-02, PLAY-05, A11Y-01, A11Y-03, A11Y-05, A11Y-10 |
| 18 Review answers (part 2 of 2) (`ds04-18-review-2.dc.html`, 3148 × 4870, 15 frames) | 18.3 An ordering answer: 18.3a Light, 18.3b Dark, 18.3c High contrast<br>18.4 An ordering answer out of place, and a question that ran out of time: 18.4a Light · question 5, 18.4b Light · question 7, 18.4c Dark · question 5, 18.4d Dark · question 7, 18.4e High contrast · question 5, 18.4f High contrast · question 7<br>18.5 The end of the list: play again for practice: 18.5a Light, 18.5b Dark, 18.5c High contrast<br>18.6 Every answer correct: 18.6a Light, 18.6b Dark, 18.6c High contrast | RES-03, RES-02, DLY-03, PLAY-02, PLAY-05, A11Y-01, A11Y-03, A11Y-05, A11Y-10 |
| 19 Share (`ds04-19-share.dc.html`, 2696 × 7665, 23 frames) | 19.1 Default: the Global Daily, 6 of 8: 19.1a Light, 19.1b Dark, 19.1c High contrast, 19.1d Largest text<br>19.2 Daily 5: five squares: 19.2a Light, 19.2b Dark, 19.2c High contrast<br>19.3 The picture is not ready, or could not be made: 19.3a Light · making the picture, 19.3b Dark · making the picture, 19.3c Light · could not be made, 19.3d Dark · could not be made, 19.3e High contrast<br>19.4 After “Share result”: the system share sheet: 19.4a Light, 19.4b Dark, 19.4c High contrast<br>19.5 Offline: 19.5a Light, 19.5b Dark, 19.5c High contrast<br>19.6 The picture itself, at 8 and at 5: 19.6a Light, 19.6b Dark, 19.6c High contrast, 19.6d Light, 19.6e Dark | DLY-05, RES-02, RES-05, OFF-06, A11Y-01, A11Y-03, A11Y-05, L10N-09 |

Not drawn, with the reason on each board: `reconnecting` beyond its one reference frame (Tier A arrives in V2); RES-01 step 5, the league (V1); an empty state for the session, results, review and share (they exist only for a session that has content); loading for results, review and share (their content is on the phone); `selected` on touch (a tap submits at once; board 16 draws the hardware-keyboard path); offline for boards 8 to 13 (questions and pictures are preloaded with the session, §10.7).

## 3. How each line is met

The done-when, "each state of spec §10.2 has an artboard", is proven by this table. `states.mjs` builds it from the boards' own row data and fails if a cell is empty (§6).

<!-- states:start -->
| §10.2 state | `single_choice` | `true_false` | `image_choice` | `type_answer` | `ordering` |
|---|---|---|---|---|---|
| `presenting` | 8.1a–d, 8.2a–c, 8.3a–c, 8.4a–c, 8.5a–d, 8.6a–c, 8.7a–e | 9.1a–d | 10.1a–d, 10.2a–c, 10.3a–e, 10.4a–c | 11.1a–d, 11.2a–d, 11.3a–c | 12.1a–d, 12.2a–c, 12.3a–c, 12.4a–c, 12.5a–c |
| `locked` | 8.8a–d | 9.2a–c | 10.5a–c | 11.4a–c | 12.6a–c |
| `revealing` | 8.9a–d, 8.10a–c, 8.11a–c | 9.3a–d, 9.4a–c, 9.5a–c | 10.6a–d, 10.7a–c, 10.8a–c | 11.5a–d, 11.6a–e, 11.7a–c, 11.8a–c | 12.7a–d, 12.8a–d, 12.9a–c, 12.10a–c |
| `explaining` | 8.12a–d, 8.13a–c, 8.14a–c, 8.15a–c, 8.16a–c | 9.6a–c | 10.9a–c | 11.9a–c | 12.11a–d, 12.12a–e |
| `loading` | 7.1a–c, 7.2a–e (every type) |||||
| `error` | 7.3a–e, 7.4a–c (every type) |||||
| `intro` | 7.5a–f, 7.6a–c (every type) |||||
| `paused` | 14.1a–c, 14.2a–c, 14.3a–c, 14.4a–d (every type) |||||
| `finishing` | 7.7a–e (every type) |||||
| `abandoned` | 7.8a–c (every type) |||||
| `reconnecting` | 7.9a–c (every type) |||||
<!-- states:end -->

`error` is not a §10.2 row (plan question 3); it is drawn on 7.3 and 7.4 and goes into §10.2 at the fold-in (§4.4).

| Line | Where |
|---|---|
| Done-when: each §10.2 state has an artboard | The table above: 4 type-dependent states × 5 types, and 7 shared states, each with frames |
| The 5 MVP types in every state | Boards 8 (`single_choice`), 9 (`true_false`), 10 (`image_choice`), 11 (`type_answer`), 12 (`ordering`) |
| DLY-04 | One board per card state: available (1), in progress with the answers so far and Continue quiz (2), completed (3), next unlock with the countdown (4) |
| DLY-05 | Board 19: the image (score, result grid, category colours, no question or answer text; 19.6) and the text version (symbol grid and link; 19.1) |
| RES-01 | Board 17, one frame per step in the spec's order: 1 at 17.2 (no reward) and 17.7 to 17.9, 17.11 (rewards); 2 at 17.3; 3 at 17.4; 4 at 17.5; 5 n/a (V1); 6 at 17.9 and 17.10; 7 at 17.1. Reduce Motion: 17.6 and 17.12 |
| RES-02 | 17.1: Next quiz the one primary; Share result, Review answers, Challenge a friend |
| RES-03 | Board 18 |
| RES-05 | 3.2 to 3.4 on Today; 17.16 to 17.18 on the results; 7.7c and 7.7d (`QUEUED`) |
| §9.1 | Boards 1 to 5: module order, collapsing modules (1.2, 4.2), the Continue module (2.2, 2.3), each module loading and failing alone (5.3) |
| §9.2 | Board 8: header, zones, timer ring and bar, warning, result card with Next question pinned. The answer zone measured on 8.1a: top of the first answer at 503 of 915 dp, 412 dp or 45% of the screen (46% on a 390 × 844 iPhone with 80 pt tiles); 220 dp, 24%, on `true_false` (9.1a). Board 16 for the keyboard and the tablet |
| §10.3, §10.4 | Boards 8 and 14: the warning at 5 s, the tick at 3, 2, 1, the pause; the rhythm and its durations written beside `locked` and `revealing` |
| A11Y-01 to -05, -07, -08, -10, -13 | Annotation layer on every row; largest-text frames; board 16 |
| A11Y-09 | Board 12 (12.2 drag, 12.3 tap then place, 12.4 Move up and Move down) and board 13 |
| A11Y-11 | 16.5 and 16.6 (tablet, key hints, focus ring), in part (plan question 10) |
| A11Y-12 | 16.1 (dyslexia-friendly font), 16.2 (larger answer buttons) |
| Today, session and results at the largest text size | Largest-text frames on boards 1 to 6, 7 to 12, 14, 15, 17, 18, 19 (see the index) |

Pinned primaries measured: Next question and See results 380 × 56 dp, top at 823 of 915 dp (board 8); Check answer's top at 611 of 915 dp, directly above the keyboard (board 11). Answer tiles are 380 × 88 dp.

## 4. Decisions

### 4.1 Rulings on the plan's questions

All 16 were ruled "as proposed" by the PM on 2026-12-13. Questions 5, 8 and 14 are owner rulings of 2026-12-13. Not reopened here.

| # | Question | Ruling | Drawn |
|---|---|---|---|
| 1 | When does the completed card become next unlock? | Completed until the player leaves Today; from the next visit that day, the compact countdown card that keeps the score | 3.1; 4.1 to 4.3 |
| 2 | Where is the daily goal chosen, and its default? | Casual by default; the goal ring opens a single-choice dialog; the Settings row is DS-07's | 6.1 |
| 3 | §10.2 sends `FAILED` to `error`, which has no row | Try again returns to `loading`; Close returns to where the session was opened. §10.2 gains the row at the fold-in | 7.3, 7.4 |
| 4 | Does a timed question keep counting while the exit alert is open? | No: the alert pauses the session as the background does; the question is covered and the pause time is logged | Board 15 over the pause cover of board 14 |
| 5 | What plays for a finished quiz with no reward, and for a low score? (owner) | The full CelebrationLayer only for a perfect score, a streak milestone, a level up or a badge; the mascot's celebrate pose with the score for any other finished quiz; the idle mascot, never the sad one, for a low score | 17.2; 17.7 to 17.9, 17.11; 17.13 |
| 6 | Validation changes the XP or streak shown | XP settles without comment; a changed streak gets one plain line on Today, no alert | 3.5 |
| 7 | Does the timer wait for slow question media? | Yes, up to 5 s, in its paused state; then the alt text and "Reload picture" | 8.7; 10.3, 10.4 |
| 8 | A timeout sends `answer: null` (ADR 0084), even with work on screen (owner) | A timeout is no answer. The reveal says "Time's up" and shows the answer, with no blame | 8.11, 8.14, 9.5, 10.8, 11.8, 12.10, 12.12, 18.4 |
| 9 | `reconnecting` is Tier A only (V2) | One reference frame, light and dark, tagged "Tier A, V2" | 7.9 |
| 10 | Tablet landscape and keyboard hints (A11Y-11) | One tablet-landscape `presenting` frame here; the full pass is DS-09's or a new ticket | 16.5, 16.6 |
| 11 | Which quiz does Next quiz start? | The other daily if unplayed today; otherwise a quiz from the player's interests; offline with neither, the button reads "Back to Today" | 17.1, 17.19 |
| 12 | DS-01's three carried choices | No answer letters on phones; the answer zone at about half, not §9.2's 55% (measured 45%); Today's header as the native header with the streak and avatar as bar items | 8.1a; boards 1 to 5 |
| 13 | Does a tap on a choice submit at once? | Yes; `selected` only on the hardware-keyboard path. `type_answer` and `ordering` have "Check answer" | 8.8, 9.2, 10.5; 11.2, 12.1; 16.5 |
| 14 | A Global Daily on screen at 00:00 (owner) | It may be finished; once left, it cannot be resumed; BE-06 decides the credited date | 15.1 (note and the `exit.body.dailyClosed` line) |
| 15 | "Next question" and "Next quiz" have no verb (rule 4.1) | Keep the spec's words; rule 4.1 gains an exception at the fold-in | 8.12, 17.1 |
| 16 | CelebrationLayer "off" has no setting | Not a state; "off" stays Reduce Motion with sound and haptics off | 17.6, 17.12 |

### 4.2 New component: `OrderingRow`

Approved by the PM. For DS-11 and spec §12.9. It passes design standards §5: no §12.9 component does the job (an AnswerButton is a choice, not a position), the spec names the type (§7.4), it is used on two screens (session, board 12; review, board 18), and board 13 draws it in every state × light, dark, high contrast × default and largest text.

One row of an `ordering` question (3 to 6 rows, §7.4).

**Anatomy.** A tile on the category tint: the place number in a 28 dp outlined box, the row's text (`headline`, wraps, never cut), and at the end a grip, or a result mark after "Check answer". Radius `lg` (16), number box `sm` (8). Padding 8 vertical, 12 start, 16 end; gap 12. Minimum height 64 dp; rows 8 dp apart; full width.

| State | Look | Tokens |
|---|---|---|
| idle | white tile, grip | `answer.idle.bg`, `answer.idle.text`, `answer.idle.mark`; a 2 dp `border` edge in high contrast |
| pressed | idle plus a 12% veil of its ink, scale 0.98 | no fill token (as AnswerButton) |
| keyboard focus | idle plus a 3 dp ring, 3 dp outside | `focus.ring` |
| picked up (drag) | 3 dp ink edge, scale 1.02, turn −1°, the float shadow | `answer.selected.bg`, `answer.selected.border` |
| selected to place (tap) | 3 dp ink edge, "Tap a place" under the text, no grip | `answer.selected.*` |
| drop target | not a row: a dashed outline in the place the picked-up row would take | `border.strong`, `text.secondary` |
| disabled | dashed edge, dimmed | `answer.disabled.*`, `border.strong` |
| locked | solid ink, no grip | `answer.locked.*` |
| correct | success fill, tick | `answer.correct.*` |
| incorrect | error fill, cross | `answer.incorrect.*` |
| revealed | outline, tick: a row moved to its right place | `answer.revealed.*` |

No new token.

**Largest text.** The text scales uncapped and wraps; the number box caps at 1.6×; the grip is dropped (as buttons drop icons, DS-03 13.2); result marks stay. Words break only when one word is wider than the row.

**Accessibility.** A list ("Your order") of list items. Label "{item}, {place} of {count}", plus the state ("Picked up", "Selected to move", "Correct place", "Incorrect place, belongs at {place}", "Correct order"). The number, grip and marks are hidden. A11Y-09 is met three ways: drag; tap a row, then tap its new place; the accessibility actions "Move up" and "Move down" (the first row has only "Move down", the last only "Move up"). After a move one line is announced ("Tokyo, moved up. Now 1 of 4."). With a hardware keyboard: Space picks, arrows move, Space places, Enter checks. After "Check answer" the rows are dimmed and the actions are removed. Target: the whole row, at least 380 × 64.

**Motion.** Press: scale 0.98 and veil (`instant`, `snappy`). Pick up: scale, turn, shadow (`instant`, `snappy`); the row follows the finger. Rows giving way slide (`fast`). Drop settles (`fast`, `snappy`). Results fade in (`fast`), marks scale 0.6 to 1 (`snappy`); a row moving to its right place slides (`base`, `gentle`). Reduce Motion: veil only; ink edge only; rows change place at once under one 150 ms fade.

**Haptics.** `selection` on pick up, select, each place passed (at most one per 100 ms) and each action. `correct` or `wrong` come from the screen, once.

**Departures (FE-04b, 2026-12-20).** As built, ordering has no dashed drop target while a row is dragged, no fade when rows move under Reduce Motion, and no `selection` haptic. Each is a departure the PM accepted; a later ticket may build them.

### 4.3 Designer decisions

Choices the builders made beyond the plan. **PM** marks one that adds to the spec or departs from it; each is also in §7 where it needs a ruling.

Today (boards 1 to 6)
1. Board 1's whole-row module card is labelled by its action ("Play Daily 5"). Kept by PM ruling.
2. The densest Today is taller than one screen, so board 2 has a third row (2.3) scrolled 250 dp to show the Continue module (§9.1 item 6) in light and dark.
3. The Continue module's heading is "Pick up where you left off"; "Continue" alone is a button word (rule 4.1).
4. Next unlock: the primary goes to "Your turn" first, then a session to continue (DS-03 10.1). With neither, there is no primary (4.2). **PM**: see §7.
5. The last minute reads "Less than 1 min", with no seconds (no urgency, §5 principle 5). The countdown updates once a minute.
6. At 00:00 the card changes in place once any press has ended, so a tap never lands on a control that just moved. Announced once: "Today's quiz is ready." (4.3)
7. Offline with nothing prefetched, the banner reads "You're offline. Connect to get today's quizzes.", because DS-03's line would be false; the card shows its error state with Try again (5.5).
8. Each Today module loads and fails alone: a failed daily leaves Daily 5 and the goal ring usable (5.3).
9. The streak correction (ruling 6) is one line in the completed card, for one visit: "Your streak is 11 days. It was updated when this result synced." (3.5)
10. "Your turn" collapses offline (5.4). **PM**: an assumption; see §7.
11. The goal dialog has one supporting line, "XP from every quiz counts toward your goal.", and each choice shows "20 XP a day" (6.1).

Session frame (boards 7, 14, 15, 16)
12. One pause cover for every pause: the background, a restored session, a pause during `explaining`, and behind the Leave quiz alert. Header kept; question and answers hidden and out of the accessibility tree; Resume quiz pinned. A layout of Mascot idle, title1, body and Button L, not a component.
13. The timer starts when the cover's fade ends, so no second is spent under the cover. "Keep playing" in the alert resumes directly.
14. `finishing` has no screen of its own: it is the last explanation with See results busy. `OK` and `QUEUED` look the same; offline adds the banner (7.7c, 7.7d). The difference shows on the results.
15. `error` has no header: Try again (primary, pinned) and Close (tertiary); Android back does what Close does. Leaving from `loading` or `error` needs no confirmation.
16. The 3-2-1 cannot be skipped and is announced once ("Today's quiz. 8 questions. The first one starts in 3 seconds."). It is not shown for Untimed, Relaxed or a restored session. **PM**: the plan named Untimed and resumed only; Relaxed is added.
17. Leave quiz is not destructive in any MVP session, because answers are kept (PLAY-07): "Keep playing" first and focused; the scrim and Android back equal "Keep playing". The one exception is a Global Daily still on screen after 00:00 (ruling 14): "This quiz closed at midnight. If you leave now, you can't continue it." with a destructive "Leave quiz" (15.1 note).
18. Larger answer buttons use TimerBar alone, with the seconds in a fixed 24 dp slot at the bar's end (16.2; DS-03 9.2 left it to DS-04).
19. On a tablet, a hint line under the answers ("Press 1 to 4 to choose, Enter to answer, Esc to leave.") shows only while a hardware keyboard is attached (16.5, 16.6).
20. The session ground is `question.ground`, the category tint (DS-03 9.4), on every session board.

`single_choice` and `true_false` (boards 8, 9)
21. The clock stops at the tap; the ring holds its seconds through `locked`, `revealing` and `explaining`. The paused mark is kept for a paused session and the media wait.
22. "Time's up" is a status line above the answers in `revealing` and the result heading in `explaining`, in the text colour with a clock, not the error colour. The progress segment takes the incorrect mark, because the result grid has two marks.
23. Slow media (ruling 7): the question and answers show at once, "Still loading" after 2 s, and the answers stay tappable throughout. The wait is logged as pause time.
24. Auto-advance (8.16) is one line of text with no on-screen countdown (rule 3.6); Next question stays. It waits for the tap after an incorrect answer or a timeout, and also while a screen reader runs or Read more is open. **PM**: the last two conditions add to §10.4.
25. Points at the reveal follow §10.5 with sample difficulty multipliers (1.0 for question 1, 0.9 for question 2): 135 after question 1, 271 after question 2. The combo is not drawn apart from the number.
26. `true_false` uses the same tile, height and place as the lower two of four; nothing is stretched.
27. At the largest text in `presenting`, the question and answers scroll as one column and nothing is pinned; in `explaining`, Next question is pinned.

`image_choice` and `type_answer` (boards 10, 11)
28. Picture options are labelled "Flag 1" to "Flag 4", with alt text that describes without naming, because a label that names the country gives the answer away (A11Y-10). **PM**: proposed as an editorial rule (§7).
29. In `explaining`, `image_choice` keeps the right picture (96 × 72) beside the answer line, because "The answer is Flag 1" alone does not say which flag it was (10.9). A layout, not a component.
30. Result captions are one or two words: "Correct", "Incorrect", "Correct answer". DS-03 8.1's longer forms ("Correct, your answer") stay as the screen-reader labels; the long form wrapped in a 184 dp tile.
31. Tiles the reveal does not name take the disabled look (dashed edge), as DS-03 8.1's "dimmed". Image tiles are 12 dp apart (DS-03 8.2).
32. `type_answer`: the keyboard stays up through `locked` and the reveal, so nothing moves for those 650 to 850 ms; it closes as the explanation arrives.
33. A typed answer's result is the AnswerButton's result tile holding the typed text, read as text, not as a control. An accepted alias or typo gets one line under the tile ("The full answer is Vincent van Gogh." / "Accepted with a typo. It's spelled Vincent van Gogh."); both score in full.
34. Timeout with text typed (ruling 8): the text stays in the read-only field with "Not checked. Time ran out first." and the answer (11.8).
35. The 256 cap: a count under the field for the last 20 characters; at 0 the line also says the limit. Supporting text, not an error (11.3).
36. The field has autocorrect, suggestions and auto-capitals off; the action key is Done and submits. With a screen reader on, the field is not focused by itself, so focus can go to the question first (A11Y-02).

`ordering` (boards 12, 13)
37. "Check answer" is live from the start: checking an untouched order is a wrong answer, not an error. **PM**: the spec does not say.
38. Graded as a whole (§7.4 names no part score); the reveal still marks each row.
39. The incorrect reveal has two steps inside §10.4's 500 to 700 ms: each row marked in the player's order (about 300 ms), then the misplaced rows slide to the right order and take the `revealed` outline (12.8, 12.9).
40. A word stands above the list during `revealing` ("Correct", "Incorrect", "Time's up"), because rows carry marks, not words (A11Y-05).
41. Timeout (ruling 8): the right order in the `revealed` state, "Time's up" in ink, the player's rows not marked (12.10). A row held at the deadline drops back first.
42. `locked` keeps the button's look for its 150 ms and ignores taps; the rows turn to ink. In `revealing` the pinned bar is empty but keeps its height.
43. A row lifts on movement, with no long press; tap and drag are told apart by movement.
44. Largest-text frames in dark and high contrast exist on board 13 only (rule 5.3).

Results (board 17)
45. One primary, Next quiz, pinned at every size in every result (RES-02, DS-03 14.2). Share result and Review answers are secondary, Challenge a friend tertiary.
46. A line above Next quiz names what it starts: "Up next: Daily 5, 5 questions" (ruling 11). **PM**: new copy, not in DS-03 14.2.
47. With no named reward, step 1 is only the mascot's change to its celebrate pose: no layer, sound or haptic (ruling 5). The rows and copy are the same for 0 of 8 as for 6 of 8.
48. The CelebrationLayer fills the area above the pinned bar and the summary starts after it (DS-03 14.4). Rewards play one at a time with "1 of 3"; order drawn: perfect score, level up, streak milestone, badge.
49. Summary rows are a list, each with a leading icon, a label and a value; the rank and the badge are rows of the same list. The icon column drops at the largest text size.
50. The streak row and the rank row share step 4. The rank is not a RES-01 step; it fades in when the server answers.
51. A Practice replay of the daily shows Time and one line, "Practice doesn't earn XP or change your streak.", and offers Review answers and Next quiz only (17.15). **PM**: RES-02 lists the four actions with no exception for Practice.
52. The results have the native top app bar, "Results", with the back button (map D2). Back, the gesture and Esc land on Today (17.21).
53. Sample numbers follow the spec: 6 of 8 earns 22 XP, 8 of 8 earns 36, 0 of 8 earns 10 (XP-01); level 5 spans 100 XP, level 6 spans 120 (XP-02); day 14 is a milestone and grants a freeze (STK-06, §6.3).

Review and share (boards 18, 19)
54. The review has no primary; it is a reading screen (rule 1.7). "Play again for practice" is a secondary button at the end, with its terms in one line under it (DLY-03).
55. Nothing is collapsed in the review: there is no next step to keep close.
56. One list per answer. A correct answer is one row ("Your answer"); an incorrect one adds "Correct answer". An `ordering` answer out of place stays one list, each wrong row saying "Belongs at N"; the session's second step is not repeated.
57. A timed-out question shows a dashed row "No answer" with no choice mark, in AnswerButton's disabled tokens, so it cannot read as a fifth option. The panel says "Time's up" (ruling 8).
58. Each question is a heading that carries its result ("Question 3 of 8, Geography. Incorrect. …"); the panel's own result line is hidden from the reader in the review.
59. The summary opens the list: score, result grid and one line naming the questions to look at ("Questions 3 and 7 were incorrect."). No filter or jump control.
60. An accepted alias or typo shows what the player typed as the correct row and "Full answer: Vincent van Gogh" in the panel.
61. The share sheet shows the portrait image, the text version in a sunken box, one line saying what is sent and that neither spoils the quiz, and one primary, "Share result". No "Copy text": the system sheet has Copy.
62. The sheet never waits for the picture: a skeleton holds its place after 100 ms; "Share result" tapped early sends the picture if it arrives within 3 s, the text alone if not. Both times are proposals.
63. If the image cannot be made, the primary becomes "Share as text" (map D7); no retry.
64. No "Shared" toast: the app cannot know what the receiving app did. Focus returns to the button that opened the sheet.
65. Image grid: portrait has one row up to 5 squares, then two rows (72 dp squares at 8); square has one row. Both formats are made; the sheet previews portrait. Which one a receiving app gets is FE-18's (proposed: portrait).
66. A result waiting to sync is shared as it stands: the percentile is on neither the image nor the text.

No new token. ADR 0115 records the accessibility-size and phone rulings.

### 4.4 For the PM's fold-in

Done in the PM's fold-in commit on this branch:

- Spec §10.2 gains an `error` row (ruling 3): Try again returns to `loading`; Close returns to where the session was opened.
- Design standards 4.1 gains an exception for the spec's "Next question" and "Next quiz" (ruling 15).
- ADR 0115 to accept. The owner kept its Android threshold (font scale ≥ 1.5) on 2026-12-14. The spec's version line for the PLAY-02, §9.1, §9.2 and Appendix D amendments is the PM's.

## 5. Copy

Every string on the boards has a key in [`checks/ds-04/copy.tsv`](checks/ds-04/copy.tsv): 286 keys, with the string, its forms and the frames it appears on. Where one string has the same role on one screen, it has one key; where it appears on two screens (for example "Review answers" on Today, the results and the review title), each screen keeps its own key so translators get the context. Every number goes through Intl plural and number rules (L10N-09).

Strings that carry a number or a date, with their singular and plural forms (rules 4.5 and 4.7). Where English has no plural form, both columns show the number in place.

| Key | English | Singular | Plural |
|---|---|---|---|
| `today.date` | Sunday, December 13 | Sunday, December 13 | a date: no plural |
| `today.daily.meta` | {count} questions · about {minutes} minutes | 1 question · about 1 minute | 8 questions · about 2 minutes |
| `today.daily.subject` | {domain} and {count} more subjects | {domain} and 1 more subject | {domain} and 4 more subjects |
| `today.daily.progress.title` | Question {at} of {total} | Question 1 of 8 | Question 3 of 8 |
| `today.daily.progress.answered` | {count} of {total} answered | 1 of 8 answered | 5 of 8 answered |
| `today.continue.meta` | {domain} · question {at} of {total} | {domain} · question 1 of 8 | {domain} · question 3 of 8 |
| `a11y.today.continue` | Continue {title}. {domain}, question {at} of {total}. | Continue {title}. {domain}, question 1 of 8. | Continue {title}. {domain}, question 3 of 8. |
| `a11y.today.daily.progress.marks` | {correct} correct, {incorrect} incorrect | 1 correct, 0 incorrect | 2 correct, 1 incorrect |
| `today.daily.done.score` | {correct} of {total} correct | 1 of 1 correct | 6 of 8 correct |
| `today.daily.done.streak` | {count} days in a row | 1 day in a row | 12 days in a row |
| `today.daily.done.rank` | Better than {percent} of players today | Better than 1% of players today | Better than 72% of players today |
| `today.daily.unlock.today` | Today: {score} · {streak} | Today: 1 of 1 correct · 1 day in a row | Today: 6 of 8 correct · 12 days in a row |
| `today.daily.unlock.countdown` | 7 hr, 42 min ({duration}) | 1 hr, 1 min | 7 hr, 42 min |
| `a11y.today.daily.unlock` | Next quiz in {duration} | Next quiz in 1 hour, 1 minute | Next quiz in 7 hours, 42 minutes |
| `today.daily.unlock.lastMinute` | Less than 1 min | Less than 1 min (read "less than 1 minute") | no plural |
| `today.daily5.meta` | {count} questions picked for you | 1 question picked for you | 5 questions picked for you |
| `a11y.today.daily5` | Play Daily 5. {count} questions picked for you, about {minutes} minute. | Play Daily 5. 1 question picked for you, about 1 minute. | Play Daily 5. 5 questions picked for you, about 1 minute. |
| `today.challenge.meta` | {domain} · {count} questions · ends in {days} days | {domain} · 1 question · ends in 1 day | {domain} · 8 questions · ends in 2 days (zero: ends today) |
| `a11y.today.streak.notPlayed` | Streak: {count} days. Not played yet today. | Streak: 1 day. Not played yet today. | Streak: 12 days. Not played yet today. (zero: 0 days) |
| `a11y.today.streak.played` | Streak: {count} days. Played today. | Streak: 1 day. Played today. | Streak: 12 days. Played today. |
| `sync.streak.updated` | Your streak is {count} days. It was updated when this result synced. | Your streak is 1 day. … | Your streak is 11 days. … |
| `goal.progress` | {done} of {goal} XP today | 1 of 20 XP today | 30 of 50 XP today (XP has no plural) |
| `goal.met` | Goal met · {done} XP today | Goal met · 1 XP today | Goal met · 30 XP today |
| `a11y.goal.met` | Daily goal. Goal met. {done} XP today. Goal: {goal} XP. | … 20 XP today. Goal: 20 XP. | … 30 XP today. Goal: 20 XP. |
| `goal.picker.perDay` | {xp} XP a day | 20 XP a day | 50 XP a day, 100 XP a day |
| `session.question.counter` | Question {at} of {n} · {category} | Question 1 of 8 · {category} | Question 3 of 8 · {category} |
| `a11y.session.question` | Question {at} of {n}. {category}. {text} | Question 1 of 8. … | Question 3 of 8. … |
| `a11y.session.progress` | Question {at} of {n}. {correct} correct, {incorrect} incorrect. | Question 2 of 8. 1 correct, 0 incorrect. | Question 3 of 8. 2 correct, 1 incorrect. |
| `a11y.session.points` | {points} points | 1 point | 135 points; 1,240 points |
| `a11y.session.timer.left` | {secs} seconds left | 1 second left | 14 seconds left |
| `a11y.session.timer.paused` | Paused, {secs} seconds left | Paused, 1 second left | Paused, 30 seconds left |
| `a11y.session.timer.fiveLeft` | 5 seconds left | fixed: 5 seconds left | 5 seconds left |
| `a11y.session.timer.extended` | Extended time, {factor} times as long | Extended time, 2 times as long | Extended time, 1.5 times as long |
| `session.timer.extended.mark` | ×{factor} | ×2 | ×1.5 |
| `session.intro.lead` | {count} questions. The first one starts in | 1 question. It starts in | 8 questions. The first one starts in |
| `session.intro.timer` | Starts in {count} seconds | Starts in 1 second | Starts in 3 seconds |
| `session.keys.hint` | Press 1 to {count} to choose, Enter to answer, Esc to leave. | two options: Press 1 or 2 to choose, Enter to answer, Esc to leave. | Press 1 to 4 to choose, Enter to answer, Esc to leave. |
| `session.image.optionLabel` | Flag {n} | Flag 1 | Flag 4 (authored per question) |
| `a11y.answer.position` | {label}, {position} of {total} | Saturn, 1 of 4 | Saturn, 2 of 4 |
| `session.type.charsLeft` | {count} characters left. An answer can be up to 256 characters. | 1 character left | 20 characters left; at 0: 0 characters left. An answer can be up to 256 characters. |
| `a11y.session.type.charsLeftAnnounce` | {count} characters left | 1 character left | 20 characters left |
| `a11y.session.ordering.row` | {item}, {place} of {count} | Tokyo, 1 of 4 | Tokyo, 2 of 4 |
| `a11y.session.ordering.row.incorrect` | Incorrect place, belongs at {place} | Incorrect place, belongs at 1 | Incorrect place, belongs at 3 |
| `a11y.session.ordering.announce.placed` | {item}, now {place} of {count}. | Tokyo, now 1 of 4. | Tokyo, now 2 of 4. |
| `a11y.session.ordering.announce.movedUp` | {item}, moved up. Now {place} of {count}. | Tokyo, moved up. Now 1 of 4. | Tokyo, moved up. Now 2 of 4. |
| `a11y.session.ordering.announce.movedDown` | {item}, moved down. Now {place} of {count}. | Tokyo, moved down. Now 2 of 4. | Tokyo, moved down. Now 4 of 4. |
| `exit.body.challenge` | Your answers are saved. You can continue until this challenge ends in {count} days. | … ends in 1 day. | … ends in 2 days. (zero: ends today) |
| `pause.line.untimed` | You're on question {at} of {total}. | You're on question 1 of 8. | You're on question 3 of 8. |
| `pause.line.timed` | You're on question {at} of {total}. The timer is stopped at {count} seconds. | … stopped at 1 second. | … stopped at 12 seconds. |
| `pause.line.restored` | You're on question {at} of {total}. Your answers are saved, and the timer is stopped at {count} seconds. | … stopped at 1 second. | … stopped at 12 seconds. |
| `pause.line.explaining` | You've answered question {at} of {total}. Its explanation is waiting for you. | You've answered question 1 of 8. … | You've answered question 3 of 8. … |
| `results.score` | {correct} of {total} | 1 of 1 | 6 of 8 |
| `results.accuracy` | {percent} correct | 100% correct | 75% correct (de: 75 %) |
| `a11y.results.heading` | {kind}. {correct} of {total}. {percent} correct. | Global Daily. 1 of 1. 100% correct. | Global Daily. 6 of 8. 75% correct. |
| `results.row.xp.gain` | +{xp} XP | +1 XP | +22 XP (spoken "plus 22 XP") |
| `results.xp.level` | Level {level} | Level 2 | Level 6 |
| `a11y.results.reward.level` | Level {level}. | Level 2. | Level 6. |
| `results.xp.toNext` | {xp} of {range} XP to level {next} | 1 of 20 XP to level 2 | 70 of 100 XP to level 6 |
| `results.row.streak.value` | {count, plural, one {# day} other {# days}} | 1 day | 13 days |
| `results.reward.streak.title` | {count, plural, one {# day} other {# days}} in a row | never shown: milestones start at 3 | 14 days in a row |
| `a11y.results.reward.streak` | Streak milestone: {count} days. {body} | never shown: milestones start at 3 | Streak milestone: 14 days. … |
| `results.row.time.value` | {duration} | 58 sec (spoken "1 second" for 1) | 1 min, 40 sec (spoken "1 minute, 40 seconds") |
| `results.row.rank.value` | Better than {percent} of players today | Better than 1% of players today | Better than 72% of players today |
| `results.reward.count` | {index} of {total} | 1 of 3 | 2 of 3 |
| `results.reward.perfect.body` | {correct} of {total} correct | 1 of 1 correct | 8 of 8 correct |
| `a11y.results.reward.perfect` | Perfect score. {correct} of {total}. | Perfect score. 1 of 1. | Perfect score. 8 of 8. |
| `results.next.upNext` | Up next: {title}, {count, plural, one {# question} other {# questions}} | Up next: {title}, 1 question | Up next: Daily 5, 5 questions |
| `badge.streak14.name` | 14-day streak | 14-day streak ("{count}-day streak") | 14-day streak |
| `badge.streak14.how` | Play 14 days in a row. | "Play {count} days in a row." | Play 14 days in a row. |
| `review.subtitle` | {quiz} · {date} | Today's quiz · Sunday, December 13 | a date: no plural |
| `review.item.counter` | Question {n} of {total} · {category} | Question 1 of 1 · Science | Question 1 of 8 · Science |
| `a11y.review.item.heading` | Question {n} of {total}, {category}. {result}. {question} | Question 1 of 1, … | Question 3 of 8, Geography. Incorrect. … |
| `review.summary.score` | {right} of {total} correct | 1 of 1 correct | 6 of 8 correct; 0 of 8 correct |
| `review.summary.incorrect` | Questions {list} were incorrect. | Question 3 was incorrect. | Questions 3 and 7 were incorrect. |
| `review.summary.unanswered` | Questions {list} had no answer. | Question 7 had no answer. | Questions 6 and 7 had no answer. |
| `review.order.belongs` | Belongs at {place} | Belongs at 1 | Belongs at 3 |
| `a11y.review.order.row` | {item}, {place} of {total}, {result} | Tokyo, 1 of 4, correct place | Tokyo, 2 of 4, incorrect place, belongs at 3 |
| `share.image.score` | {right} of {total} | 1 of 1 | 6 of 8 |
| `share.image.streak` | {count}-day streak | 1-day streak | 13-day streak (zero: line left out) |
| `share.image.date` | {date} | Dec 13, 2026 | a date: no plural |
| `share.text.header` | Octoday {kind}, {date} | Octoday Global Daily, December 13, 2026 | a date: no plural |
| `share.system.title` | Octoday {kind}, {date} | Octoday Global Daily, December 13, 2026 | a date: no plural |
| `share.text.result` | {right} of {total}: {right} right, {wrong} wrong | 1 of 1: 1 right, 0 wrong | 6 of 8: 6 right, 2 wrong |
| `a11y.share.image` | Share image preview: {kind}, {date}, {right} of {total}, {streak}-day streak. | …, 1 of 1, 1-day streak. | …, December 13, 2026, 6 of 8, 13-day streak. (no streak: clause left out) |
| `a11y.share.text` | Octoday {kind}, {date}: {right} of {total}, {right} right and {wrong} wrong, on a {count}-day streak. octoday.app. | …: 1 of 1, 1 right and 0 wrong, on a 1-day streak. … | …: 6 of 8, 6 right and 2 wrong, on a 13-day streak. … |

## 6. Checks run

- **Generator.** Every board is built by the generator in [`checks/ds-04/`](checks/ds-04/README.md): `lib.mjs` (shared parts), `b01.mjs` to `b19.mjs` (one per board), `g-*.mjs` (each board group's helpers), `canvas.mjs` (the canvas page), `shot.sh` (screenshots) and `states.mjs` (the state table).
- **Layout.** Every board was rendered in headless Chrome at its own size, with a probe for text outside its box, clipped text and content taller than the screen. 0 issues on all 34 files. Every file is under the canvas's 8000 px limit.
- **State table.** `pnpm exec node docs/design/checks/ds-04/states.mjs --check docs/design/ds-04-core-loop.md` exits 0. It fails on an empty cell of the §3 table, on a row without a light and a dark frame, on any layout issue in a board's measurements, and when the table in this record differs from the boards. It counts 34 files and 475 frames.
- **By eye.** Each row was looked at in screenshots by its builder (`shot.sh`), except: the three largest-text frames of 13.4; 8.5 after its text was lengthened; 17.5 and 17.6; the light and dark frames of 17.11 after its milestone mark changed. After three fixes to `lib.mjs` (answer gap, explanation clamp, the header's label) every board was rebuilt with 0 issues, but only parts of 8.8 to 8.9, 10.6 and 12.7 to 12.8 were looked at again. Target sizes on boards 10 and 11 are computed, not measured; board 17's pinned position is calculated, not measured.
- **By eye, after fix rounds 1 and 2.** Looked at in screenshots: 1.1a, 1.1d, 1.3a, 1.3b, 1.4a, 2.2d, 2.4a, 2.4b, 3.1d, 3.2a to 3.5a, 4.1a, 4.1d, 7.3c, 7.5f, 7.7a, 8.1a, 8.1c, 8.1d, 8.5d, 8.9d, 8.12a, 8.12d, 8.13a, 9.1d, 9.6a, 10.1d, 10.6d, 11.1d, 12.1a, 12.1d, 12.6a, 12.6c, 12.7a, 12.7d, 12.8a, 12.8d, 13.4a to 13.4c, 14.4d, 15.4a, 15.4b, 15.4d, 16.1c, 16.4c, 16.5a, 16.5b, 16.6a, 17.5a, 17.6a, 17.10d, 17.11a, 17.11c, 17.11e, 17.18d, 17.20a, 17.20c, 17.20d, 17.21a, and the high-contrast copies 5.2e, 7.2e, 8.7e, 12.12e. The other high-contrast copies (a row's light frame on the high-contrast tokens) and the dark frames of the rows above were not looked at again. The frames were read at 40% to 50% scale, enough for layout and not for hairlines.
- **By eye, after the round-2 critique.** Looked at, each cropped to its frame at 40% to 60%: 5.4d, 7.5f, 8.9d, 8.12d, 9.3a, 10.6d, 11.1d, 11.2a, 11.2d, 11.5d, 12.7a, 12.7d, 12.8d, 13.7d, 14.4d, 15.4d, 17.20a, 17.20e, 17.20f, 18.2d. The points on every largest-text frame were read from the built files, not by eye: 18 frames on the Untimed setting, each scored as Standard with its speed bonus (D13, §10.5), and 7.5f, the Standard player, at 0. Every board was rebuilt, because the legend changed; the frames not listed here were not looked at again.
- **Critique.** Round 1 is in [ds-04-critique.md](ds-04-critique.md); round 2, on canvas version 1797172942-3e15, is in [ds-04-critique-round-2.md](ds-04-critique-round-2.md): 2 blockers, 2 major and 4 minor, all fixed or answered, 0 open blockers.
- **Skills.** `design:accessibility-review`, `design:ux-copy` and `design:design-handoff` were not available in the session. Those checks were made by hand against design standards §2 (accessibility) and §4 (copy).
- No new token was added; `OrderingRow` reuses the answer tokens and `border.strong`.

## 7. Open points for the PM

Where two builders' notes contradict each other, both statements are kept here with their frames.

1. **When the result is spoken.** Boards 8 to 11 announce it once, at the reveal (8.9 to 8.11, 9.3 to 9.5, 10.6 to 10.8, 11.5 to 11.8). Board 12 makes the word above the list no live region and speaks the result once, when focus lands on the explanation's heading (12.7 to 12.10). One rule is needed for every type.
2. **When a button shows busy.** Next question and See results are busy "from the first tap" (8.12, 8.15, 9.6). See results shows busy "only past 100 ms" in `finishing` (7.7).
3. **Check answer in `locked`.** Settled by critique finding 17: both types dim it with the dashed edge in `locked` and keep it, dimmed, through the reveal (11.4, 12.6 to 12.10).
4. **The offline line for a saved result.** "You're offline. Your result is saved on this phone." (7.7c, 7.7d; 19.5, where it is marked a stand-in) against "Saved on this device. Syncs when you're back online." (`sync.waiting`: 3.2, 17.16, 17.19). "Phone" and "device" should not both stand.
5. **The terms of practice, three wordings.** "Your practice answers are saved. Practice doesn't change today's score or your streak." (15.3), "Practice doesn't earn XP or change your streak." (17.15), "Practice earns no XP and doesn't change today's score or streak." (18.5).
6. **`OrderingRow` in the review.** The ordering notes say the review uses `correct`, `incorrect` and `revealed`; the review (18.3, 18.4) draws one list where each wrong row says "Belongs at N", with no right-order step.
7. **Additions to the spec to rule on:** auto-advance waiting for a screen reader and an open Read more (8.16, §10.4); a Practice replay dropping Share result and Challenge a friend (17.15, RES-02); the "Up next" line (17.1), which wraps to two lines in the pinned bar at the largest text size, or moves above the bar; "Check answer" live from the start (12.1); Relaxed skipping the 3-2-1 (7.5).
8. **Today.** Should Daily 5, unplayed, take the primary once the Global Daily is done and nothing waits in "Your turn" or Continue (4.2)? Can a challenge be shown and played offline (5.4, CHL and DS-07)? Should the streak line also appear when the streak goes up after validation (3.5)? The skeleton and the offline banner have no high-contrast frame (rule 1.2 allows the token check).
9. **Answer tiles' role.** `lib.mjs` marks tiles as radio buttons; DS-03 8.1 says button. Board 11 strips the role for the typed result; the review draws tiles with no role. At the largest text size the points in the session header scale uncapped beside a capped ring, and the result mark stays at the tile's end instead of moving above the text (8.1d, 8.9d). The question card's counter and category label grow large beside a small icon (10.1d, 11.1d).
10. **Not drawn, described in the row text:** `image_choice` explaining after a correct answer (10.9); `type_answer` explaining after an incorrect one (11.9); the two-option key hint "Press 1 or 2" (16.5); the non-daily practice line, half XP (18.5, PLAY-02); the other six streak milestones' lines, and dropping the freeze sentence when the player already holds two (17.11, §6.3).
11. **For ENG and BE.** Whether a practice replay keeps a snapshot (15.3); if not, its alert says the answers aren't saved and "Leave quiz" turns destructive. The date credited to a daily finished after 00:00 (BE-06, ruling 14). Whether the 256 cap counts characters, UTF-16 units or grapheme clusters (FE-04 and the response schema); the copy says "characters". Whether `ordering` ever gives part credit.
12. **Content.** An editorial rule for `image_choice`: neutral labels and alt text that describes without naming, for `docs/content/editorial-guidelines.md`. A CMS rule that keeps an ordering row under about 60 characters, for DS-08 (13.7). The badge names "Perfect day" and "14-day streak" are stand-ins until BDG-01's core set is named.
13. **Taste, for the critique or DS-10.** The trailing circle on an answer may read as “select, then confirm” though a tap submits at once (round-2 finding 8): a prototype session should watch for hesitation or a hunt for a confirm button. A short question leaves the middle of the screen empty (8.1). A low score still shows the rank row (17.13); a prototype session should watch how it lands (§5 principle 5). The ordering hint line is five lines at the largest text size (12.1d); it stays, as a first-time player's only cue for tap then place.
14. **Stand-ins.** Results behind the share sheet's scrim (19.x) stand in for board 17. 17.20 marks the save-progress card's place; the card is DS-05 10.1. Question pictures (planet, flags) are content, not tokens. The share symbols ■ and ⊠ render at different sizes in some fonts; FE-18 checks them in the share targets that matter.
15. **DS-11 copy keys.** `tabs.*`, `badge.*` and Today's `offline.*` keys sit outside the screen namespaces; DS-11 settles the key scheme.
16. **Proposed tickets.** iPhone frames of the core loop, with the iOS phase (ADR 0104). The full tablet and hardware-keyboard pass (A11Y-11), unless DS-09 takes it (ruling 10). A follow-up on DS-05 4.6 to add the "answers are saved" line (PLAY-07). DS-07 owns the report flow, the challenge flow and the Settings rows for the timer, auto-advance and the daily goal.
17. **DX, proposed ticket.** `lib.mjs` gaps are worked around in the group helpers: `g-today.mjs` (marking a screen as scrolling, the skeleton's high-contrast edge, a single-choice dialog; board 1's helpers are also copied from `b01.mjs`), `g-choice.mjs` (the explanation's "Show less", with a check that fails the build if lib's markup changes), `g-ordering.mjs` (`orow`: "Tap a place" under the text, word breaking, no grip at the largest size), `g-frame.mjs` (a copy of the header's Leave quiz button). Folding these into `lib.mjs` removes the copies.

## 8. Not provable here

- Nothing has run on a simulator or an emulator: there is no app code. The themes, the largest text, the screen reader and Reduce Motion are proven on the boards only; the FE tickets prove them on devices.
- How React Native exposes "Move up" and "Move down" (`accessibilityActions` with `onAccessibilityAction`) is checked against the primary sources in [`docs/research/DS-04-screen-reader-custom-actions.md`](../research/DS-04-screen-reader-custom-actions.md). TalkBack's spoken hint and its menu's layout are not stated in a primary source, so 12.4 does not quote them; FE-04 verifies both on a device with TalkBack and VoiceOver.
- The system keyboard, the TalkBack actions menu, the native dialogs and alert, and the system share sheet are drawn as stand-ins for the platform's own. The mascot is a stand-in until DS-12.
- The timings 100 ms (skeleton), 2 s ("Still loading"), 3 s (share picture) and 5 s (media wait) are proposals to tune on devices.

## 9. Handoff notes

**FE-03 (session engine)**
- `paused` and the Leave quiz alert share one cover; mount it before the app's first foreground frame. The cover removes the question subtree from the accessibility tree. `QUIT_REQUESTED` (header button, Android back, Esc) sets the cover, then shows the native alert; dismissing sends `RESUME`. The timer resumes on the fade's completion callback.
- Continue quiz and the Continue module open the session on the pause cover (board 14).
- Timer: warning at 5 s, tick at 3, 2, 1; the ring freezes at submit; Untimed renders no timer element. While question media loads the timer holds in its paused state for up to 5 s, logged as pause time, then starts and shows the failed state (ruling 7). The timer role is spoken at three moments only. Reduce Motion steps the ring and bar once a second.
- On `TIMEOUT` the device sends `answer: null` whatever the field or the rows show (ruling 8, ADR 0084). Ordering changes are local state until `SUBMIT`.
- The reveal is announced once, in the three forms of `a11y.session.reveal.*` (open point 1 for `ordering`).
- `session.next` becomes `session.seeResults` on the last question and leads to `finishing`. Navigate on `OK` or `QUEUED` alike. In the session, the offline strings are `session.offline.banner` and `session.finishing.offline`; the offline `error` variant shows only for a quiz that was never downloaded.

**FE-04 (renderers)**
- The screen takes `question.ground` for the question's domain: header, question paper, answer zone bottom-aligned, the one primary pinned only in `explaining`. `true_false` reuses the `single_choice` answer zone with two tiles. A long question scrolls in its own area above fixed answers at default sizes; at accessibility sizes the whole column scrolls.
- Tiles after the reveal are disabled and carry their result in the label; focus then goes to the result heading. Image tile label order: caption, label, alt text.
- `image_choice` is a 2-column grid, 1 column at accessibility sizes; 3 options leave the fourth cell empty. Each tile reserves a 4:3 box before the picture loads.
- `type_answer` uses the platform outlined field (ADR 0110): `autoCorrect` off, `autoCapitalize` none, no suggestions, `returnKeyType` done, `maxLength` 256. Done and Check answer send the same `SUBMIT`. The field takes its name from the visible label; the count is announced at 20 and 0 only. The keyboard stays open through `locked` and `revealing` and closes on `explaining`; the pinned button tracks the keyboard frame (`react-native-keyboard-controller`, per the Expo keyboard recipe).
- `ordering`: the list is one gesture area; movement over a few dp starts a drag, a tap selects. Row slides run on the UI thread (transform only). Give each row `accessibilityActions` for the two moves and announce the result of each.
- Accessibility settings in the session (the settings themselves are FE-20's): Lexend swaps both families but not tabular figures (timer seconds, points, countdown); larger answers set `size.answerLarger` and title3 and switch the header to TimerBar alone. The key hint line shows only while a hardware keyboard is attached.

**FE-06 (Today and the Global Daily loop)**
- Module order: spec §9.1's: header, "Your turn", daily card, Daily 5, goal ring, Continue (PM ruling, 2026-12-20: the spec wins). The daily card has five drawings: available, in progress, completed, next unlock (compact) and error. Completed shows only in the visit that finished the daily; from the next visit it is next unlock. The primary follows §4.3 decision 4. Cards are groups with stops as the "Role, label, state" notes say.
- After `abandoned`, return to the opener and move accessibility focus to the card that was played (7.8). After 00:00 a left daily is gone and the card is the new date's.
- Countdown from the real instant of local 00:00, updated each minute; "Less than 1 min" under a minute; the change at 00:00 happens in place. The countdown is plain text, not a timer role.
- Sync: three drawings on the card (3.2 to 3.4) and on the results (17.16 to 17.18). `sync.waiting` while the session is in the outbox; the toast once the outbox is empty; `sync.failed` with Try now (busy while sending) after three failed sends. The banner has two strings. The countdown and the goal dialog need no network.
- The rank row is a polite live region with both strings laid out in one cell, so it never changes height (DS-03 14.2). The toast stays until dismissed with a screen reader on or at accessibility sizes.

**FE-12 (progress UI and the results sequence)**
- The sequence is one timeline of motion tokens with no stagger: mascot cross-fade (fast), score (base), marks (fast), XP fill (slow), streak (fast), badge (fast). Actions are mounted and enabled from the first frame; any tap cancels the timeline and jumps to the settled state. Rows not yet revealed keep their layout space. Focus goes to the score heading once, after the last reward announcement.
- CelebrationLayer owns the milestone haptic and the reward sounds: one haptic per sequence, with the first level up, streak milestone or badge; a perfect score alone has none. `pointerEvents="none"`, hidden from accessibility, at least 800 ms per reward.
- XP shown is capped by XP-04 on the device.

**FE-16 (results actions and review)**
- Next quiz starts the other daily if unplayed today, else a quiz from the interests, else (offline, nothing cached) reads "Back to Today". A Practice replay offers Review answers and Next quiz only (open point 7).
- The review is a pushed route with the native header; a plain list, not virtualised (at most 20 items). Rows reuse AnswerButton and `OrderingRow` in result states as non-interactive views (no radio role, no press state). Each question is a heading; hide the panel's verdict line from the reader here. "Play again for practice" starts a Practice session of the same quiz.

**FE-18 (share card)**
- The sheet is the native form sheet of DS-03 16.3. Render the image with Skia off-screen in both formats; hand the PNG and the text to the system share API with the title in `share.system.title`. Apply the 100 ms skeleton and the 3 s ceiling. On failure show the fallback and share the text only. No toast after sharing.
- The date on the image, in the text and under the review title is the daily's local date (DLY-02), not the moment of sharing.
