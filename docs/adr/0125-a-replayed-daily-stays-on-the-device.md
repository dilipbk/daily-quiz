# 0125. A replayed daily stays on the device

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-17 |
| **Ticket** | `BE-25` (issue #184) |
| **Requirements** | DLY-03, PLAY-02, PLAY-07, RES-02, RES-03, OFF-03; spec §10.1, §10.6 |

> Recorded in the docs update that followed FE-02b (pull request 192). BE-25 is closed: it has no backend work left.

## Context

DLY-03 lets a player replay a finished daily in Practice. `sessions` is unique on player, source and date, so a second session for the date can't exist. A replay earns nothing and is not ranked, and no MVP screen shows past replays. The owner decided each point below on 2026-12-17.

## Decision

The app replays today's daily from the questions it already holds and grades it on the device. It asks for no session, saves no snapshot and sends no completion.

- The replay starts from "Play again for practice" at the end of Review answers, until the end of the daily's date. One under way at midnight can be finished.
- The player can replay it as often as they like. Leaving ends the replay, and the next one starts at question 1. Switching apps only pauses it.
- Its result shows at the end and is gone once the results close. It offers Next quiz and Review answers, and neither Share nor Challenge a friend.
- It is timed as Standard, under the player's timer setting (ADR 0116, decision 4).
- The Daily 5 follows the same rule.

## Alternatives considered

| Alternative | Why not |
|---|---|
| Save replays on the server, with a new session shape | It needs a migration, a contract change and an exception to the unique key, for data no MVP screen shows |
| Leave the replay out of the MVP | It saves only the small app work, once the server work is gone |
| Replay past dailies | It needs a list of past dailies and a way to fetch them; the MVP has neither |
| Resume a replay left midway | It needs a "Continue practice" state, reached only from the bottom of the review, to save at most eight answers |
| Global Daily only | Two near-identical reviews would behave differently |

## Consequences

- The session machine (FE-03) must run a session that has no server id, no snapshot and no outbox entry.
- The app must keep the daily's questions and the player's scored answers until the end of its date.
- DS-04 board 15.3's alert is now wrong. It becomes "Your practice answers won't be saved. Practice doesn't change your daily score or your streak.", and "Leave quiz" is destructive.
- A replay leaves no record, so a later feature that uses past replays starts with no history.
- Revisit if a screen is planned that shows replays, or if past dailies become playable.
