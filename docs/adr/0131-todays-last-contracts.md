# 0131. Today's last contracts: a profile beside the player, one challenge list per status, and a fake that answers by source

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-20 |
| **Ticket** | `ENG-16` (issue #208) |
| **Requirements** | D5-01, D5-02, DLY-06, CHL-01, CHL-03, CHL-05, PLAY-07, ONB-07, PRF-05, §9.1, §19.3, §19.6; ADRs 0062, 0106, 0117, 0122, 0128 |

## Context

ADR 0128 has every frontend screen finished on the fake server before its backend exists. Today still lacked three things in `packages/contracts`: the player's username and avatar, the challenges in "Your turn", and a fake that told a Daily 5 from a Global Daily. The fake answered every `createSession` that was not a Global Daily with one fixture, and gave every result a rank.

`Player` is what the API already serves from `GET /me` (ADR 0106). A required field added there has to be served at once, which would bring BE-17's work into this ticket.

## Decision

1. **Username and avatar live on a profile, beside `Player`:** `GET /me/profile`, `PATCH /me/profile` and `GET /usernames/check`. The profile holds the username, whether the player chose it (`usernameChosen`) and the avatar. The API answers 404 for these until BE-17 mounts them. Saving a username marks it chosen. So "Keep this name" on Today's username card (DS-04 1.3) saves the generated name, and the card stays dismissed on every device. A name can be taken between its check and its save, so the update refuses with `username_taken` (409) or `username_not_allowed` (422).
2. **The avatar names one option for each of DS-05 board 12's five parts.** The options are slugs until DS-12 draws the parts. Opponents show initials, never an avatar (DS-03 13.3), so a challenge carries only the opponent's username.
3. **Challenges are listed one status at a time:** `GET /challenges?status=to_play|waiting|finished`, with cursor pagination. Today's "Your turn" asks for `to_play` (`your_turn` and `in_progress`), so the player's own waiting challenges never push it off the first page. Each challenge is in one of spec §12.9's `ChallengeCard` states and carries only what the card shows and the server knows: an `in_progress` challenge has no answered count, because a challenge is graded in one batch at the end (Tier B), so the app takes the count from its saved session. Sending, opening by code, accepting and the comparison are left to a later contract ticket.
4. **The Daily 5 needs no new shape.** Its session already carries its five questions with their domains, and its result is the summary, with `percentile: null` (DLY-06 ranks the Global Daily only).
5. **The fake answers by source.** It starts each `createSession` from the fixture of its `source` and puts the source in the session id it makes (`session-daily5-…`, `session-quiz-…`). It reads the source back from that id when the session is completed, so a completed Daily 5 or quiz gets no rank, even after the app restarts and makes a new fake while the session and the outbox are kept. It now checks `params` and `query` as it checks the body, and the app's fake transport passes them on. New scenarios: `challenges` (every state) and `daily5Played`.

## Alternatives considered

- **Username and avatar on `Player`.** It would be one fewer endpoint, but the API would have to serve them now, and BE-17 would start inside a contracts ticket.
- **One challenge list that the app filters.** Today would page through challenges it does not show, and the first page could hold none of the player's own.
- **Remembering each session's source in the fake.** It is lost when the app restarts. A Daily 5 resumed or completed from the outbox would then be ranked as a Global Daily.
- **A `daily5Played`-style scenario for the rank.** It leaves the rank wrong in the default scenario, which is the one the app is built on.

## Consequences

- FE-11, FE-12a and FE-17a can build their Today parts on the fake server now.
- BE-17 serves the profile and the check and confirms the username rule with the filter (ADR 0062). BE-15 serves the list.
- The fake keeps each player's profile, still with no clock. A session's source lives in the fake's own ids, which only the fake reads.
- A caller that leaves out a required query or params is now refused by the fake, as it would be by the API.

### Revisit if

- DS-12's avatar has parts other than these five, or the username rule changes in BE-17.
