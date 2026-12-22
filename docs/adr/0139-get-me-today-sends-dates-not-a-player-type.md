# 0139. `GET /me/today` sends the dates played, and the app works out the player type

| | |
|---|---|
| **Status** | Proposed |
| **Date** | 2026-12-23 |
| **Ticket** | `FE-30` (issue #227) |
| **Requirements** | §9.1, STK-01, STK-03, DLY-06, CHL-01, CHL-03, ONB-01, OFF-07, §19.3, §19.6; ADRs 0117, 0121, 0128, 0131, 0136, 0137 |

## Context

The new Today speaks to five player types (ADR 0136) and says things no contract carries: how many of the last 7 days were played, how yesterday's Global Daily went, whether today's first question is on one of the player's interests, and the points to beat in a friend's challenge.

The type holds for one local date. It has to change at local midnight and be right offline, when no server can be asked.

ADR 0128 says a missing shape lands first, in its own small ticket. The owner approved the new Today as one build in one pull request (`docs/plans/today-scene.md`).

## Decision

1. **`GET /me/today` sends facts, not the player type.** They are the local dates played in the last 30 days, the number of days ever played, whether a Global Daily was ever finished, yesterday's Global Daily (score and rank, or `null`), and the player's interests as domain slugs. The query is the device's zone and offset, as for `/me/progress`.
2. **`playerTypeOf` in `packages/game-rules` turns them into a player type,** for any local date. Yesterday's answer gives the same type today as a new answer does, if nothing was played in between, so the app doesn't need to ask at midnight. A property test holds this.
3. **The app works the type out once per local date and keeps it with that date.** It counts the days finished on the device that the server hasn't been told of. When a completion syncs, its day is added to the kept answer and the answer is asked for again, so the day still counts if no new answer comes. A refused completion is not a day played. Another player empties it.
4. **The window is 30 days back from `asOfDate`, that date included,** so it holds up to 31 dates, and up to two later ones that travel can credit.
5. **A challenge still to play carries `theirs`,** the opponent's points and correct answers, in the shape a finished one already has. Whoever sent it has played it (CHL-01), so there is always a score.
6. **ADR 0136's limits (7 days, 4 of 7, 30 days) are constants in code,** not `/config` tunables, as ADR 0130 did for its backoff.
7. **The fake server has a player of each type:** the scenarios `newPlayer`, `building`, `hundredDayStreak`, `occasional` and `returning`. It has no calendar, so the app hands it one (`dateBefore`), and the players keep their types on any date.
8. **This is an exception to ADR 0128:** the shape lands inside FE-30, not in a ticket of its own. Its other rules stand, and the API's side stays a separate ticket (BE-30, and BE-15 for the challenge).

## Alternatives considered

| Alternative | Why not |
|---|---|
| Send the player type | It would be wrong after midnight offline, and after a day played offline. The dates are needed anyway for "2 of last 7 days" |
| More fields on `/me/progress` | Progress is also stored inside every finished result (ADR 0121), so each result would keep a copy of 30 dates. ADR 0131 put the profile beside `Player` for a similar reason |
| Send every date ever played | The list grows for good, and no rule looks further back than 30 days |
| Limits in `/config` now | `gameRulesSchema` is served by the API and pinned in every session, so the API would have to change in this ticket. Nothing needs a change without a release before launch |
| A contracts ticket first, as ADR 0128 says | The owner chose one build and one pull request for Today, and no backend ticket is waiting for the shape |

## Consequences

- BE-30 can serve all of it from what is stored: `streak_days`, `completions` and the interests of BE-10. `interests` is empty until BE-10. BE-15 must send `theirs`.
- The API answers 404 for `/me/today` until BE-30. Today then has no player type and shows its plain headline.
- A backend reviewer reads the shape in FE-30's first review, before any server work starts.
- The type is as good as the last answer. A day played on another device after it, and not yet fetched, is missed until the next date.

### Revisit if

- launch data asks for other limits: they then move to `/config`.
