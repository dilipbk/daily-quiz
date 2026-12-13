# DS-04 record fragment: group "frame" (boards 7, 14, 15, 16)

## Index

| Board | File(s) | Frames | States drawn | Requirement IDs |
|---|---|---|---|---|
| 7 Session: start and end | `ds04-07-session-start-end-1.dc.html`, `ds04-07-session-start-end-2.dc.html` | 28 (12 + 16) | `loading` (7.1; slow at 3 s and 6 s, 7.2), `error` (7.3, with Try again busy; offline wording 7.4), `intro` 3-2-1 (7.5; Reduce Motion 7.6), `finishing` `OK` and `QUEUED` (7.7), `abandoned` (7.8), `reconnecting` reference (7.9) | §10.2, §9.2, §10.6, PLAY-07, DLY-04, RES-05, OFF-06, A11Y-01, -02, -03, -04, -13 |
| 14 Pause | `ds04-14-pause.dc.html` | 10 | `paused`: from the background on a timed question (14.1 L D HC AX), restored by Continue quiz (14.2), while explaining (14.3), Untimed (14.4) | §10.2, §10.3, §10.6, DLY-04, PLAY-07, A11Y-01, -02, -03, -04, -08 |
| 15 Exit: Leave quiz | `ds04-15-exit.dc.html` | 7 | The native alert over the pause cover: Global Daily (15.1 L D AX), a challenge (15.2), a practice replay (15.3) | PLAY-07, §10.2, §10.3, §10.6, §9.2 (Esc), DLY-04, CHL-03, DLY-03, A11Y-01, -03, -11 |
| 16 Session with accessibility settings | `ds04-16-session-accessibility.dc.html` | 10 | `presenting` with the dyslexia-friendly font (16.1), larger answer buttons and TimerBar alone (16.2), Reduce Motion timer in warning (16.3), a screen reader running (16.4), tablet landscape with key hints, light (16.5) and dark (16.6) | A11Y-12, A11Y-04, A11Y-01, A11Y-02, A11Y-11, A11Y-07, §9.2, §10.3 |

All four build with 0 layout issues. Machine rows: `loading`, `error`, `intro`, `finishing`, `abandoned`, `reconnecting` (board 7) and `paused` (board 14) carry `machine.type: all`. Board 16's rows are `presenting` under settings and also carry `all`.

## Decisions

1. **One pause cover for every pause.** The same cover (header kept, question and answers hidden and out of the accessibility tree, Resume quiz pinned) is used for the background, a restored session, a pause during `explaining`, and behind the Leave quiz alert. It is a layout of Mascot idle, title1, body and Button L, not a component (plan G3).
2. **The timer starts when the cover's fade ends,** so no second of a question is spent under the cover. "Keep playing" in the alert resumes directly: no second tap on Resume quiz.
3. **`finishing` has no screen.** It is the last explanation with See results busy (shown only past 100 ms). `OK` and `QUEUED` look the same; offline adds the banner "You're offline. Your result is saved on this phone." The difference shows on the results (board 17).
4. **`error` has no header.** Try again (primary, pinned) and Close (tertiary); Android back does what Close does. Leaving from `loading` or `error` needs no confirmation, because nothing has been answered.
5. **The 3-2-1 cannot be skipped** and is announced once ("Today's quiz. 8 questions. The first one starts in 3 seconds."); the 2 and the 1 are not announced. It is skipped for Untimed, Relaxed and a restored session.
6. **Leave quiz is not destructive** in any MVP session, because answers are kept (PLAY-07): Android order "Keep playing", then "Leave quiz"; focus starts on "Keep playing"; the scrim and Android back equal "Keep playing". One exception, by note on 15.1: a Global Daily still on screen after 00:00 (owner ruling 2026-12-13, plan question 14) gets the message "This quiz closed at midnight. If you leave now, you can't continue it." and a destructive "Leave quiz".
7. **Larger answer buttons use TimerBar alone** (DS-03 9.2 left the choice to DS-04): no ring, the seconds in a fixed 24 dp slot at the bar's end.
8. **Tablet frame:** drawn at 1280 × 800 dp and shown at 67.5%, as two rows (light, dark), because the generator's frames are phone-width. A hint line under the answers ("Press 1 to 4 to choose, Enter to answer, Esc to leave.") shows only while a hardware keyboard is attached.
9. **The session ground is `question.ground`** (the category tint), as DS-03 9.4 names it and as board 8 draws it. Boards 7 and 14 to 16 import board 8's `screen` and `explain` from `g-choice.mjs`, so the layouts cannot drift.

## Open points

1. **Practice replay snapshot.** 15.3 says the practice answers are saved, reading PLAY-07 ("every session except Tier A"). §10.6 gives a practice replay no expiry. If ENG keeps no snapshot for a replay, the message becomes "Practice answers aren't saved. Practice doesn't change today's score or your streak." and the button turns destructive.
2. **The date credited to a daily finished after 00:00** is BE-06's (plan question 14). Only the alert's wording depends on it.
3. **`reconnecting` copy** ("Connection lost. Reconnecting…") is a reference for Tier A, V2, not final.
4. **Key hint for two options.** `true_false` on a tablet needs "Press 1 or 2"; the string has both forms in the copy table, the frame is not drawn (the tablet pass is DS-09's or a new ticket).
5. **Screen-reader label after a reveal.** lib's `sessionHeader` words the progress label "Question 8 of 8" when no segment is current (after any reveal, not only the last). Wording to settle at handoff: "Question 3 of 8. 2 correct, 1 incorrect." should hold through `explaining`. Annotation only; nothing drawn changes.

## Edge cases (plan §7) answered on these boards

| Case | Where |
|---|---|
| Error | Session `error`: 7.3; offline wording: 7.4 |
| Offline | A quiz not on the phone: 7.4. A whole daily finished offline, `QUEUED`: 7.7c, 7.7d. Pause and exit need no network (boards 14, 15 header notes) |
| Slow | Skeleton at 3 s and 6 s, hand-over to error at 10 s: 7.2 |
| Duplicate and retry | Try again shows busy and cannot fire twice: 7.3d. See results shows busy and cannot fire twice: 7.7 |
| Time zone and DST | "until midnight" is fixed wording, the player's local midnight: 15.1 note. A daily on screen at 00:00: 15.1 description |
| Largest text | 7.3c (error), 7.5f (intro; the countdown token is fixed), 14.1d (pause), 15.1c (alert: buttons stack, Leave quiz on top) |
| Screen reader | Reading order on every row; the cover removes the question from the accessibility tree (14.1); focus after Resume quiz (14.1, 14.3); 16.4 |
| Reduce Motion | Intro: 7.6. Timer: 16.3. Loading, error, pause, exit: written beside each animation |

## Handoff notes

- **FE-03 / FE-04 (session screen and machine):** `paused` and the Leave quiz alert share one cover component; mount it before the app's first foreground frame. The cover removes the question subtree from the accessibility tree. `QUIT_REQUESTED` (header button, Android back, Esc) sets the cover, then shows the native alert; dismissing sends `RESUME`. The timer's shared value resumes on the fade's completion callback. `finishing`: See results goes busy after 100 ms; navigate on `OK` or `QUEUED` alike.
- **FE-06 (Today):** after `abandoned`, return to the opener and move accessibility focus to the card that was played (7.8).
- **FE-12 (accessibility settings):** Lexend swaps both families but not tabular figures (timer seconds, points, countdown); larger answers set `size.answerLarger` and title3, and switch the header to TimerBar alone; Reduce Motion steps the ring and bar once a second.
- **FE-16 / FE-18 (offline, sync):** the offline banner strings in the session are `session.offline.banner` and `session.finishing.offline`; the session `error` offline variant shows only for a quiz that was never downloaded.

## Generator notes

- `g-frame.mjs` imports `screen` and `explain` from `g-choice.mjs` (read-only use). If board 8's helpers change shape, rebuild boards 7, 14, 15, 16.
- `leaveBtn` in `g-frame.mjs` repeats the Leave quiz button's markup from lib's `sessionHeader` (not exported), for the loading skeleton's header.
- Strings drawn here but keyed by other groups: the Today card on 7.8 (group today), the session header, answers, explanation, "Next question", "See results" (group choice).
