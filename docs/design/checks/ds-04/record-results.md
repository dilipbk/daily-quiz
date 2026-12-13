# DS-04 record fragment: results (board 17)

Generator: `b17.mjs` with `g-results.mjs`. Copy: `copy-results.tsv` (52 keys). All four parts build with 0 layout issues.

## Index

| board | file(s) | frames | states drawn | requirement IDs |
|---|---|---|---|---|
| 17 Results sequence (part 1 of 4) | `ds04-17-results-1.dc.html` | 10 | 17.1 Settled result, the actions (L D HC AX); 17.2 Step 1, the celebration scaled (L D); 17.3 Step 2, score and accuracy (L D); 17.4 Step 3, the XP bar fills (L D) | RES-01, RES-02, §9.3, XP-01, A11Y-02, A11Y-03 |
| 17 Results sequence (part 2 of 4) | `ds04-17-results-2.dc.html` | 14 | 17.5 Step 4, the streak update (L D); 17.6 Reduce Motion (L D); 17.7 Perfect score, full celebration, 1 of 3 (L D HC); 17.8 Level up, 2 of 3 (L D); 17.9 Badge, 3 of 3 (L D); 17.10 Settled with the rewards in their rows (L D HC) | RES-01, XP-02, BDG-01, STK-01, A11Y-04 |
| 17 Results sequence (part 3 of 4) | `ds04-17-results-3.dc.html` | 14 | 17.11 Streak milestone, 14 days, and its badge (L D each); 17.12 Rewards with Reduce Motion (L D); 17.13 Low score, 0 of 8 (L D); 17.14 Daily 5, no rank (L D); 17.15 Practice replay of the daily (L D); 17.16 Waiting to sync, rank held (L D) | STK-06, DLY-03, DLY-06, RES-05, XP-04, A11Y-04 |
| 17 Results sequence (part 4 of 4) | `ds04-17-results-4.dc.html` | 11 | 17.17 Rank arrives in place (L D); 17.18 Couldn’t sync yet, and Trying now (L D, L); 17.19 Offline with nothing next, “Back to Today” (L D); 17.20 The place of the save-progress card (L D); 17.21 Leaving by back, landing on Today (L D) | RES-05, RES-02, OFF-03, OFF-06, ONB-03, map D1, D2, D8 |

49 frames. RES-01 step by step: 1 at 17.2 (no reward) and 17.7 to 17.9, 17.11 (rewards); 2 at 17.3; 3 at 17.4; 4 at 17.5; 5 n/a (V1); 6 at 17.9 and 17.10; 7 at 17.1.

Marked n/a on the board: RES-01 step 5 (V1); loading (the result is computed on the device); empty (results exist only for a finished session); error (a result cannot fail to show; a failed sync is 17.18).

## Decisions

1. **One primary: Next quiz**, pinned at every size, in every result (RES-02, §9.3, DS-03 14.2). Share result and Review answers are secondary, Challenge a friend tertiary. Today’s completed card makes Share result its primary; the results do not.
2. **Next quiz names what it starts.** A footnote line above the button reads “Up next: Daily 5, 5 questions” (PM ruling, plan question 11). It is new copy, not in DS-03 14.2. Offline with nothing to play, the line goes and the button reads “Back to Today”.
3. **Celebration scale** (owner ruling 2026-12-13, plan question 5): step 1 with no named reward is only the mascot’s change to its celebrate pose: no layer, sound or haptic. A low score keeps the idle mascot. The rows and the copy are the same for 0 of 8 as for 6 of 8.
4. **The CelebrationLayer fills the area above the pinned bar** and the summary starts after it, as DS-03 14.4 says. Rewards play one at a time with “1 of 3”. Order drawn: perfect score, level up, streak milestone, badge.
5. **Summary rows are a list**, each with a leading icon, a label and a value; the rank and the badge are rows of the same list. The icon column drops at the largest text size. This follows DS-03 14.2’s reading order; the row layout is this board’s.
6. **The streak row and the rank row share step 4.** The rank is not a RES-01 step; it fades in when the server answers.
7. **A Practice replay of the daily** shows Time and one line, “Practice doesn’t earn XP or change your streak.”, and offers Review answers and Next quiz only. Share result and Challenge a friend are left out: the scored attempt is the one to share. This is a choice the spec does not make; RES-02 lists the four actions without an exception for Practice.
8. **Results have the native top app bar** titled “Results” with the back button (map decision D2). Back, the gesture and Esc all land on Today.
9. **Sample numbers** follow the spec: 6 of 8 earns 22 XP, 8 of 8 earns 36, 0 of 8 earns 10 (XP-01); level 5 spans 100 XP and level 6 spans 120 (XP-02); day 14 is a milestone and grants a freeze (STK-06, §6.3).

## Open points

1. Decision 7: confirm that a Practice replay drops Share result and Challenge a friend.
2. Decision 2: the “Up next” line is new. At the largest text size it wraps to two lines inside the pinned bar; if the pinned bar must stay one control tall, the line moves above the bar into the scroll content.
3. The milestone body copy is drawn for 14 days only (“Two weeks. You earned a streak freeze.”). The other six milestones need their line, and the freeze sentence must drop when the player already holds two (§6.3). Copy for DS-11.
4. The “Perfect day” and “14-day streak” badges, their names and how-to lines are stand-ins until the core set of about 15 is named (BDG-01).
5. A low score still shows the rank row (“Better than 4% of players today”). It is a fact and DLY-06 asks for it; a prototype session should watch how it lands (spec §5 principle 5).
6. 17.20 marks the save-progress card’s place with board furniture; the card is DS-05 10.1. With the card, a badge row and a sync strip together, the summary scrolls above the pinned bar at the default size.
7. `text.inverse` is used for the “New level” tag (StatusTag strong), as DS-03 12.2 lists.

## Edge cases (plan §7)

| Case | Where |
|---|---|
| Empty | n/a, in the board header |
| Error | 17.18: couldn’t sync, Try now, busy state |
| Offline | 17.16 (`QUEUED`, the strip, the rank held); 17.19 (nothing to play next) |
| Slow | 17.16 and 17.17: the rank held, then arriving in place with no layout move |
| Duplicate and retry | 17.18c: Try now is busy while sending; Next quiz ends the sequence and cannot fire twice (note on 17.1) |
| Concurrent | Validation changes XP or the streak: note on 17.4 and 17.17 (PM ruling, plan question 6) |
| Time zone and DST | The streak shown is the optimistic count for the local date the session completed (STK-03); a change after sync shows on Today, not here |
| Largest text | 17.1d: one column, buttons stacked, Next quiz pinned, icon column dropped |
| Screen reader | Reading order on every row; focus to the score heading; rewards and the rank announced politely |
| Reduce Motion | 17.6 (the result) and 17.12 (the rewards) |

## Handoff notes

- **FE-06 (results):** the sequence is one timeline of motion tokens with no stagger: mascot cross-fade (fast), score (base), marks (fast), XP fill (slow), streak (fast), badge (fast). Actions are mounted and enabled from the first frame; any tap cancels the timeline and jumps to the settled state. Rows not yet revealed keep their layout space. Focus goes to the score heading once, after the last reward announcement.
- **FE-06:** the rank row is a polite live region with both strings laid out in one cell at the default size, so it never changes height (DS-03 14.2).
- **FE-12 (rewards):** CelebrationLayer owns the milestone haptic and the reward sounds; one haptic per sequence, with the first level up, streak milestone or badge; a perfect score alone has none. `pointerEvents="none"`, hidden from accessibility, at least 800 ms per reward.
- **FE-16 (offline and sync):** `sync.waiting` shows while the session is in the outbox; `sync.failed` after three failed sends, with Try now (busy while sending). XP shown is capped by XP-04 on the device.
- **Next quiz target:** other daily unplayed today, else a quiz from the interests, else (offline, nothing cached) “Back to Today”.
