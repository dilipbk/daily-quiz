# DS-04 record fragment: Today (boards 1 to 6)

| Board | File | Frames | States drawn | Requirement IDs |
|---|---|---|---|---|
| 1 Today: daily available | `ds04-01-today-available.dc.html` | 8 | default (L D HC AX); a new player's first Today, the empty state (L D); with the username card (L D) | §9.1, DLY-04 (available), DLY-01, DLY-02, XP-03, STK-01, A11Y-01, -03, -07 |
| 2 Today: daily in progress | `ds04-02-today-in-progress.dc.html` | 8 | in progress with Continue quiz (L D); the densest Today (L D HC AX); the densest Today scrolled to its end (L D) | §9.1 items 2, 3, 6, DLY-04 (in progress), §10.6, PLAY-07, A11Y-01, -03, -07 |
| 3 Today: daily completed | `ds04-03-today-completed.dc.html` | 12 | completed (L D HC AX); waiting to sync with the rank held (L D); synced, rank arrived, toast (L D); couldn't sync yet with Try now (L D); streak corrected after validation (L D) | §9.1, DLY-04 (completed), DLY-05, DLY-06, RES-05, OFF-03, OFF-06, STK-02, XP-03, A11Y-01, -03, -05 |
| 4 Today: next unlock | `ds04-04-today-next-unlock.dc.html` | 8 | compact countdown, the primary on "Your turn" (L D HC AX); the last minute, no primary (L D); 00:00 arrives in place (L D) | §9.1, DLY-04 (next unlock), DLY-02, STK-03, A11Y-01, -03, -07 |
| 5 Today: conditions | `ds04-05-today-conditions.dc.html` | 13 | loading (L D); slow at 3 s and 6 s (L D each); daily could not load (L D AX); offline with the dailies prefetched (L D); offline with nothing prefetched (L D) | §9.1, §15.2, DLY-07, OFF-01, OFF-06, OFF-07, EXP-05, A11Y-01, -03, -04 |
| 6 Daily goal picker | `ds04-06-daily-goal-picker.dc.html` | 3 | the single-choice dialog over Today (L D AX) | XP-03, §9.1 item 5, §12.1, A11Y-01, -03, -07 |

Total: 52 frames (the plan estimated 48). All six boards build with 0 layout issues.

## Decisions

1. **Board 2 has a third row.** At the default size the densest Today is taller than one screen, so the Continue module is below the tab bar. Row 2.3 shows the same screen scrolled 250 dp, so the module of §9.1 item 6 is seen in light and dark.
2. **The Continue module's heading is "Pick up where you left off".** "Continue" alone is a button word (design standards 4.1); the card's label is "Continue World capitals."
3. **Next unlock: who takes the primary.** As DS-03 10.1 says: "Your turn" first, then a session to continue. The challenge card then holds a full-width primary inside it and is a group with two stops; as a secondary it stays one button (board 1's whole-row card).
4. **Next unlock with nothing to continue has no primary** (4.2). Daily 5 keeps its secondary play mark. See open point 1.
5. **The last minute reads "Less than 1 min"** and does not count seconds (no urgency, spec §5 principle 5). The countdown updates once a minute (DS-03 10.1).
6. **00:00 in place waits for a press to end**, so a tap never lands on a control that has just moved (4.3). It is announced once: "Today's quiz is ready."
7. **Slow has four frames** (3 s and 6 s, each light and dark), because rule 1.2 asks for both themes of every state. Board 5 is 13 frames, not 11.
8. **Offline with nothing prefetched changes the banner's words** to "You're offline. Connect to get today's quizzes.", because DS-03's line ("Today's quizzes are on this phone.") would be false. The card uses the error state with its own line and Try again.
9. **Each Today module loads and fails alone** (5.3): a failed daily leaves Daily 5 and the goal ring usable.
10. **The streak correction line** (PM ruling, plan question 6) lives in the completed card's text, for one visit: "Your streak is 11 days. It was updated when this result synced."
11. **"Your turn" collapses offline** (5.4): a challenge needs the network to open. This is an assumption; see open point 3.
12. **The goal dialog has one supporting line**, "XP from every quiz counts toward your goal.", and each row shows its goal as "20 XP a day".

## Open points

1. Should Daily 5, when unplayed, take Today's primary once the Global Daily is done and nothing waits in "Your turn" or Continue? DS-03 10.1 names only those two; plan question 11 already makes the other daily the target of "Next quiz". Drawn without a primary (4.2).
2. The skeleton and the offline banner have no high-contrast frame (design standards 1.2 allows the token check). The skeleton's 2 px edge is in `g-today.mjs`.
3. Whether a challenge card can be shown, and played, offline is CHL's and DS-07's. Drawn collapsed.
4. Whether the streak correction line should also appear when the streak goes up after validation. Drawn for a lower number only.
5. Board 1's helpers (`head`, `daily5`, `goal`, `turn`) are copied into `g-today.mjs`; `b01.mjs` still holds its own copy. One could import the other.
6. `lib.mjs` gaps worked around in `g-today.mjs`: no way to mark a screen as scrolling (the `data-scrolls` attribute is injected through `bodyStyle`); `skeleton` has no high-contrast edge; there was no single-choice dialog.

## Edge cases (plan §7)

| Case | Where |
|---|---|
| Empty | 1.2 (a new player's Today); 4.2 ("Your turn" and Continue collapse) |
| Error | 5.3 (daily could not load); 3.4 (couldn't sync yet) |
| Offline | 5.4 (prefetched, playable); 5.5 (nothing prefetched); 3.2 (a result waiting, rank held) |
| Slow | 5.1, 5.2 (3 s, 6 s; hand-over to 5.3 at 10 s); 3.2 (the rank held) |
| Duplicate and retry | Notes on 3.4 (Try now busy), 5.2 and 5.3 (Try again busy): a second tap does nothing |
| Concurrent | Note "Concurrent" on 2.1: the daily finished on another device (plan question 13) |
| Time zone and DST | Notes "Time zone and DST" on 2.1, 4.1 and 4.3: 23-hour and 25-hour days, travel, credit by the local date at completion |
| Largest text | 1.1d, 2.2d, 3.1d, 4.1d, 5.3c, 6.1c: the primary directly under the card's title, inside the first screen |
| Screen reader | Reading order and labels on every row; announcements for the rank, the sync toast, the streak line and 00:00 |
| Reduce Motion | Beside every motion note; the skeleton stands still; the sync mark pulses in opacity |

## Handoff notes

- **FE-03 (Today):** module order is header, daily card, "Your turn", Daily 5, goal ring, Continue. The daily card has five drawings: available, in progress, completed, next unlock (compact) and error. Completed shows only in the visit that finished the daily; from the next visit it is next unlock. The primary follows the rule in decisions 3 and 4. Cards are groups with stops as the "Role, label, state" notes say.
- **FE-04 / FE-06 (session, resume):** Continue quiz and the Continue module open the session on the pause overlay (board 14). After 00:00 a left daily is gone and the card is the new date's.
- **FE-12 (offline and sync):** three sync drawings on the card (3.2 to 3.4), the toast once the outbox is empty, and Try now after three failed sends. The banner has two strings. The countdown and the goal dialog need no network.
- **FE-16 (accessibility):** announcements are listed per row; the countdown is plain text, not a timer role; the toast stays until dismissed with a screen reader on or at accessibility sizes.
- **FE-18 (time):** countdown from the real instant of local 00:00, updated each minute; "Less than 1 min" under a minute; the change at 00:00 happens in place.
