# 0121. A completion is credited once per session, whenever it arrives, to the local date it finished on

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-15 |
| **Ticket** | `BE-06` (issue #61) |
| **Amended** | 2026-12-18, BE-24 (issue #182): a completion that waits over 5 seconds for the lock answers `503 service_unavailable` with `Retry-After: 5`, not `500`, and is logged as a warning, not reported. So does any request whose error reaches the shared error handler and is a statement timeout, a lock timeout or a wait of over 2 seconds for a pool connection; Better Auth answers its own `GET /api/auth/get-session` and still says `500`. Nothing is written, and the retry is credited once. |
| **Requirements** | STK-01, STK-02, STK-03, XP-01, XP-04, DLY-06, OFF-03, OFF-04, SEC-03, SEC-05; spec §10.1, §19.2, §19.3, §19.5; roadmap §4.3, §7; ADRs 0003, 0004, 0005, 0021, 0024, 0084, 0091, 0092, 0119; `docs/plans/BE-06.md` |

> Settles what ADR 0119 left to BE-06 (how late a completion may arrive, and which date it credits) and the open point of ADR 0084 (no answer in a play with no timer).

## Context

The app writes a completion to its outbox before the first send and repeats it until it is answered, so one completion can arrive many times, at once, days late, or from two devices. The server must credit it once, to the right day, and never leave it stuck in the outbox. Only two of the times it sees are the server's own: when the session was made and when the completion arrived.

## Decision

1. **A session has one completion, and the first to commit wins.** `completions.session_id` is the primary key. Every later one, under any key, from any device, gets the stored result. The same `Idempotency-Key` with another body or session answers `422 idempotency_key_reused`.
2. **The player is locked first, then the completion is inserted, then the credit.** The lock queues parallel duplicates, so each is answered with the stored result and `409 request_in_progress` is never sent; `sessions.complete` no longer lists it. An insert into `completions` that returns no row credits nothing, so the unique keys hold even if the lock is ever bypassed.
3. **A completion is never refused for being late.** `sessions.complete` keeps `session_expired` in its list for challenges (BE-15) and doesn't send it.
4. **It credits the local date it finished on,** which is the date, in the completion's time zone, of `completedAt` corrected by `serverOffsetMs`. The instant is believed when it falls between the session's creation and the arrival, or within 5 minutes of them, and is then held between the two: a clock a little fast can't credit a date that hasn't begun. Otherwise the date of arrival is credited.
5. **A zone the server doesn't know is credited by `utcOffsetMinutes`.** A known zone always wins over the offset. The contract checks a zone's spelling only and accepts an offset as one, because Android spells a custom zone `GMT+05:30` and a refusal would lose the day.
6. **XP and streak days are two ledgers,** one XP event per session (zero included) and one streak day per player and date. `player_progress` holds the XP total and `best`, which only rises. The streak's other figures are derived on each read and never stored, because a day that ends changes them with no write.
7. **Plausibility v0 records signals and refuses nothing.** Each of the seven has an honest cause, so XP and the streak day are always credited. One, `too_fast` (a correct answer under 200 ms), leaves the completion out of other players' percentile; the player isn't told. `timed` is held to the session's mode, and an `answer: null` in a play with no timer is graded as unanswered. The answers are graded and stored in the order of the session's questions, whatever order they were sent in: the combo pays for right answers in a row, so the order sent would let a client choose its score.
8. **The percentile is the share of the date's other ranked players with fewer points,** rounded down, and `null` until there are 20 of them. It is counted from an index at completion, and again each time a completed session is read, because a date lasts about 50 hours across the world.
9. **Zone data is Node's own.** A test holds a floor on it, and a weekly job fails when the newest release of the pinned Node's major carries newer zone data.

## Alternatives considered

| Alternative | Why not |
|---|---|
| Refuse a completion after 7 days, or give it XP and no day | The player played. It is a second outcome to design and explain, against a cheat ADR 0003 already tolerates: a streak feeds no ranking |
| Credit a daily to its own date | Two rules, one for dailies and one for every other session, and it departs from the spec and ADR 0004 |
| A general table of responses by `Idempotency-Key` | One endpoint is replayable today, and its natural key already holds the response |
| Keep `409 request_in_progress` with a `Retry-After` | It needs a marker written before the transaction and cleared after, to tell the outbox to do what the lock does for it |
| Withhold XP or the day on a signal | A wrong clock, an old phone or a fast tap would cost an honest player a day nobody can explain |
| Compute the percentile once and store it | A player in Auckland would be ranked for good among the first few zones, and the first 20 players of every date would never get one |
| Store the streak | Wrong at every midnight with no write |

## Consequences

- **A Global Daily started at 23:58 and finished at 00:02 credits the new date. The date it was started on gets no streak day from it:** a freeze covers that date, or the streak ends. Playing the new date's daily the same day then adds XP and no second streak day.
- A tampered app can backfill a missed day, but only with a daily it fetched while that daily was open, and it gains nothing but its own streak.
- A late day can lower the current streak (ADR 0004); `best` stays.
- A completion that waits over 5 seconds for the lock answers `500 internal_error`, as any statement timeout does today, with no `Retry-After`. The outbox retries it like any `5xx`. *(Amended by BE-24: it answers `503` with `Retry-After`.)*
- The count reads every ranked completion of the date: 12 ms for 100,000 from the index, and 178 ms if the table has never been vacuumed. When a date passes a few hundred thousand players, replace it with a table of counts per date and score, behind the same function.
- The completion's time zone, offset and raw device times are not stored (PRIV-08): `completed_at` (the instant credited), `received_at`, `credited_date` and the signals explain a date, and what is given up is naming the zone or clock behind it, checking `request_hash` again, and finding frequent zone changes in old completions.
- A typed answer is free text the player wrote, stored in a game table for question statistics (BE-18) until the account is deleted, so PRIV-05's forms must count it.
- A typed answer is stored with a NUL or half a surrogate pair replaced by U+FFFD, which `jsonb` can't hold. It is graded as it was sent.
- BE-11 adds its milestone awards to the same transaction. BE-18 gets its question statistics from the stored answers; nothing is enqueued.
- **Revisit** when pattern checks across sessions (spec §10.1) are built on the stored signals and answers.
