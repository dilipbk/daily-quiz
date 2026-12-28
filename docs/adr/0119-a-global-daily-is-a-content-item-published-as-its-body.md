# 0119. A Global Daily is a content item published as its body, under a random content version; a session is got or created on a unique key, for any date that is today or tomorrow somewhere

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-15 |
| **Ticket** | `BE-05` (issue #60) |
| **Amended** | 2026-12-28: the server holds a completion, not a session, to the player's local date (ADR 0121, decision 10). Decision 7 stands for starting a session. |
| **Requirements** | DLY-01, DLY-02, DLY-07, DLY-08, OFF-01; spec §10.1, §10.6, §11.2, §19.2, §19.3; roadmap §4.3, §7 (Data, queries and concurrency; Caching); ADRs 0005, 0024, 0091, 0108, 0114; `docs/plans/BE-05.md` |

> Finalises ADR 0024's S1, S9 and S10 and decides how a content version is made, as that ADR left to BE-05. Amends ADR 0108: a fourth kind, `daily` (its decision 2), and the import stores dailies.

## Context

`contracts` already had `POST /sessions` and `GET /daily/global/:date/:contentVersion`, with no handler. Daily files were validated with the bank and never stored. Roadmap §7 asks for a get-or-create on a unique key, an immutable body that is never purged, and a server that doesn't trust the client's clock. The integrity tier of a Global Daily is B (spec §10.1): the body carries the answer keys.

## Decision

1. **A daily is a content item of kind `daily`, and its id is its date.** It is imported, versioned, reviewed and published as a quiz is (ADRs 0108, 0111). Its publication is the body itself: the snapshot of its questions with the multiplier and the Standard limit each is scored with, and the rules of the set (ADR 0024 S3). Nothing builds a body per request. The body's route is the content module's, which owns publications, and not a `dailies` module of its own (ADR 0091, decision 1).
2. **Publishing a daily checks it again.** Each question must have a live publication (DLY-08), the reviewer must not be the drafter, and the composition rules of DLY-01 run on the questions as they are live, so an edit made after the import can't break the set.
3. **A multiplier comes from the seed rating of the question's editorial difficulty** (spec §11.5: easy 1200, medium 1500, hard 1800), until BE-18 stores question ratings.
4. **A content version is a random 128-bit token, minted at publish and held in the publication.** It can't be guessed, so tomorrow's keys reach a device only through a session. The body is public and immutable for its date and token, with the token as its strong `ETag`.
5. **Correcting or retiring a published daily (the owner's ruling, 2026-12-15).**
   - A correction is an edit of the daily's file. It makes a new version, which is reviewed and published under a new token.
   - A corrected question reaches a published daily when staff raise `revision` in the daily's file, import it and approve the new version. The file holds question ids, so a corrected question leaves it unchanged, and an unchanged file imports as no new version (ADR 0114, decision 1). `revision` is an optional positive integer whose only use is to change the file.
   - That isn't automatic, as it is for a quiz. A quiz serves each question at its live version; a daily's publication is the body itself, immutable for its token, so a correction needs a new body, and a person approves every body.
   - A daily with a retired question still starts new sessions, unlike a quiz (ADR 0114, decision 1). Its body holds the question already, and refusing would take the date from every player. To remove the question, staff swap it in the daily's file and publish that; raising `revision` alone is refused, because a retired question has no live publication.
   - New sessions get the newest published version. A session that already exists, a prefetched one included, keeps the version it holds, so two players can play different versions of one date. DLY-01's "identical for every user" holds until a correction.
   - A body is served for its token whatever is retired afterwards, a question or the daily, so a session already made stays playable (spec §11.2).
   - Retiring a daily removes that date for good: no new session is made for it, and nothing un-retires an item (ADR 0108).
6. **A session is got or created with no transaction and no player lock.** `sessions` has `UNIQUE (player_id, source, local_date)`. The handler reads the session; if there is none it reads the live content version and inserts with `ON CONFLICT DO NOTHING`; if that returns no row, another request won and it reads again. Each step is one autocommitted statement, so the loser's second read sees the winner's committed row. Roadmap §7's "lock the player row first" is for commands that write several rows; this writes one.
7. **The server accepts a date without the player's zone.** A date is open while it is today or tomorrow somewhere on Earth, from UTC−12 to UTC+14: `utcDate(now − 12 h) ≤ date ≤ utcDate(now + 14 h) + 1 day`. A session expires at 12:00Z on the day after its date, the instant the date has ended everywhere (S9), which is also the instant the date closes. Both are pure functions in `game-rules`. Local midnight stays the app's.
8. **A date outside the window answers `404 daily_not_available`,** as a date with no daily does, so the API doesn't say whether a far-off daily exists.
9. **Every session is `open` with `result: null` until BE-06** stores completions (S10). `daily_5` answers `daily_not_available` until BE-18, and `quiz` answers `not_found` until BE-13b.
10. **No server flag gates the Global Daily** (the PM's ruling): it is the core loop, and decision 5 is the way to pull or fix a bad daily.

## Alternatives considered

| Alternative | Why not |
|---|---|
| A content version that is an HMAC of the date and version | Needs a new secret, and rotating it breaks every URL |
| The version number as the content version | It can be guessed, so tomorrow's keys could be fetched without a session |
| Publish a daily again by itself when one of its questions is corrected | Players would get a body nobody approved |
| Pull the date until a fix is published | 404 for every player who hasn't prefetched, at their midnight |
| Push a fix into sessions that exist | Breaks the immutable snapshot (ADR 0024 S2), and a device may already have played it offline |
| One statement: a CTE that inserts, then selects | It reads one snapshot, so the loser of a race sees no row |
| `ON CONFLICT DO UPDATE … RETURNING` | Writes a dead tuple on every fetch and needs an `UPDATE` grant |
| A lock on the player, then read and insert | Three more statements on the hot path, for one row the key already protects |
| The client sends its zone, and the server accepts only its today and tomorrow | The client chooses the zone, so it adds a field and no protection |
| A foreign key from a session to the publication | The token is all the body's URL needs, and a publication is never deleted |

## Consequences

- A player at UTC−12 can fetch the daily one day beyond their own tomorrow, the lead a player at UTC+14 has by right. The tier is B either way.
- Cloudflare doesn't cache JSON without a Cache Rule. Until one covers `/daily/global/*`, each fetch of a body is one read at the origin.
- A date with no published daily is a 404 for every player at their midnight. Nothing warns of one yet.
- `expiresAt` bounds starting and resuming. BE-06 decides how late a completion may arrive and which date it credits.
- BE-13b and BE-18 widen `sessions.source` and reuse the snapshot builder; BE-18 replaces the seed ratings.
- Revisit decision 5 if corrections become common enough that two versions of one date make the percentile (DLY-06) compare unlike sets.
