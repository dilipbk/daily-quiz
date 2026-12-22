# 0132. Today's modules each load and fail alone, and one rule picks the primary

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-20 |
| **Ticket** | `FE-26` (issue #212) |
| **Requirements** | §9.1, D5-01, XP-03, CHL-03, PLAY-07, ONB-07, EXP-05, OFF-06, OFF-07; DS-04 boards 1 to 6 (decisions 4, 8 and 10); ADRs 0122, 0123, 0128, 0131 |

> Partly superseded by ADR 0137 (2026-12-22): decision 3's order. After the Global Daily, Play takes a friend's challenge, the Daily 5, an unfinished quiz, then Find another quiz. Modules still load and fail alone. It takes effect with the ticket that builds the new Today.

## Context

Today stacks several modules under the native header (§9.1): "Your turn", the Global Daily's card, the username card, "More for today" with the Daily 5, the daily goal, and "Pick up where you left off". Each module reads its own endpoint. DS-04 decision 8 says one failure never empties the screen. DS-04 decision 4 says Today has one primary action, and which module holds it depends on what the player has left to do.

Until FE-26, Today was the daily card alone, so its loading state was the whole screen's.

## Decision

1. **One query per module, and no loading gate shared between modules.** Each module renders nothing while it loads, when it has nothing to show (1.2: no "empty" copy) and when its request fails. The rest of Today goes on without it.
2. **Only the Global Daily stands in with a skeleton.** While the device holds nothing for today (OFF-07 restores the cache first), Today shows blocks in its own shape: the daily card, a section title and two module cards (5.1). It shows "Loading…" at 3 s and "Still loading" with Try again at 6 s (5.2). The daily is two requests, its session and then its set, and each gets its own 10 s. When a request fails, pauses offline or times out, the error sits on the daily card's paper with Try again (5.3), and the other modules show below it.
3. **One pure function picks the primary**, `primaryOf({ daily, turn, continuing })`. It returns the daily card while the daily is available or in progress, else the first "Your turn" card, else the first Continue card, else nothing (4.2). Each module asks it whether to draw Button primary or the secondary disc. It lands with "Your turn" in FE-26's second pull request.
4. **Continue reads open sessions through one interface**, `openSessions()`. This keeps Today apart from where FE-03 keeps a quiz left midway. Moving to FE-03's store changes one file.
5. **The daily goal is saved optimistically and resent from the device.** A changed goal shows at once. When it can't be sent, it is kept as one pending value on the device, apart from the outbox, and sent again once the device is online.

## Alternatives considered

- **One loading state for all of Today.** It is simpler, but the slowest or failing endpoint would hold back modules that could play, which DS-04 decision 8 rules out.
- **A skeleton for every module.** Blocks would come and go one by one as modules land or collapse, and the page would jump. The daily card is the one module whose place is always taken.
- **Each module deciding for itself whether it is the primary.** Two modules could both draw a primary, or none could. One function puts the rule in one place, and a unit test covers it.
- **The goal through the outbox.** The outbox carries results that must arrive once, in order (OFF-03). A goal only needs its last value, so a single pending value is enough.

## Consequences

- A new module on Today brings its own query and its own nothing-to-show case. It never touches the daily's skeleton.
- On the fake server, `serverErrors` fails every module, so 5.3 shows the card with no modules under it. Showing 5.3 with the modules loaded needs a daily-only failure.
- The skeleton's blocks follow DS-04 5.1's heights (268, 22, 72, 72). When Today's modules change, they are redrawn.

### Revisit if

- Today gets a module that must load before the daily card. Or the primary comes to depend on something other than the daily, "Your turn" and Continue.
