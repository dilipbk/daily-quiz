# 0130. The outbox and kept dailies: one record and one key per completion, a daily kept per date, a prefetch at a random time

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-20 |
| **Ticket** | `FE-07` (issue #67) |
| **Requirements** | OFF-01 (in part), OFF-03, OFF-04, STK-02, STK-03, XP-04, DLY-07, roadmap §7, spec §15.4; ADRs 0040, 0121, 0122, 0125, 0128 |

## Context

A Global Daily played offline has to reach the server exactly once, even if the app dies while it sends. ADR 0121 lets the server answer a repeat with the stored result and refuse a reused key with another body. ADR 0040 gives each outbox entry its own MMKV key. ADR 0122 says that a mutation never retries, that offline means `isConnected === false`, and that the query cache is cleared for each new bundle. FE-02c kept a finished daily's result in its own store, which this ticket replaces.

A daily also has to open offline, including after an app update has cleared the query cache. A million phones must not ask for it at the same second.

## Decision

1. **A completion is written to the outbox before its first send.** Each record holds the session id, the player, one idempotency key made once, the completion and what the result screen shows. The record keeps that key on every retry, so the server credits the completion once (ADR 0121).
2. **The outbox sends on launch, on reconnection and on a return to the app, oldest first,** and never while the device is offline. A send is refused only on a parsed problem from the same player whose code is one of `invalid_request`, `not_found`, `session_expired`, `payload_too_large` or `idempotency_key_reused`. Every other failure is transient, a captive portal's 404 included. After 3 failed sends the record reads "Couldn't sync yet" (DS-04 item 411), and Try now sends it at once.
3. **Backoff lives in memory, on a monotonic clock:** a random delay up to `min(15 min, 2 s × 2^(failures − 1))`, or the server's `Retry-After`. These are constants in code, not `/config` tunables. A relaunch starts again at once, which is when a lost answer needs a resend.
4. **A waiting record is never dropped.** One this version cannot read is reported once and kept. A settled record goes once its date is over everywhere. A record cleared while its send is in flight is not brought back by the late answer.
5. **An unasked change of player empties the outbox,** as FE-02c did: the old player's credential is gone, so their results cannot be sent. The number of results not yet sent is reported, and nothing else: no ids, no answers.
6. **Streak and XP count waiting records at once,** through `optimisticProgress` in `packages/game-rules`: a day for each day they credit, and today's XP capped by `offlineDailyCap`. The game rules come from `/config`'s tunables when it serves them, and from `DEFAULT_GAME_RULES` until then. A repeat answers with the progress of its first credit, so that progress replaces the cached one only if it is newer; otherwise the progress is asked for again.
7. **A kept daily is a Global Daily's session and questions,** saved under its date in their own MMKV store, outside the query cache, so an app update keeps them. The queries write each answer through to it and start from it as initial data. Dates over everywhere are dropped.
8. **Today and tomorrow are prefetched at a random time:** 5 to 60 s after a launch, a return or a reconnection, so a push burst spreads over a minute; 0 to 15 min after the date turns with the app open, so local midnight is no spike (roadmap §7, spec §15.4). These are constants in code. Tomorrow's `daily_not_available` waits for the next wake. The prefetch runs only while the `globalDaily` flag is on, which is its kill switch. The Daily 5 is not prefetched yet.
9. **The fake server keeps a ledger per session.** Each arrival records its key, a hash of its body and the app launch it came from. The first completion is credited, a repeat gets that result, and the same key with another body answers 422. In a development build the ledger is in MMKV, so it outlives a killed app, and a change of scenario empties it. The fake has no calendar of its own: the app gives it the device's date and the local date each completion finished on, which it credits (STK-03). It counts each new day as the next in a row.

## Alternatives considered

| Alternative | Why not |
|---|---|
| A TanStack Query mutation with a persisted queue | ADR 0122: mutations never retry, and the persisted cache is cleared per bundle, which would drop waiting results on an update |
| One outbox key holding a list | Two writes race on one value; ADR 0040 chose a key per entry |
| A new idempotency key per attempt | A send whose answer is lost would be credited twice |
| Backoff kept on disk with a wall clock | A clock change or a relaunch would stall a send; a relaunch is when a resend is wanted |
| Jitter and backoff as `/config` tunables | Nothing needs to change them without a release yet; a constant is simpler to reason about |
| Kept dailies in the query cache | It is cleared per bundle (ADR 0122), so a daily would not open offline after an update |
| Keeping the old player's waiting results | Their credential is gone and nobody can send them; a later sign-out flow (FE-11) can ask first |

## Consequences

- FE-06 draws the sync rows from `useFinished`: `waiting`, `failed` ("Couldn't sync yet") and `synced`, with `sending` as Try now's busy state.
- The emulator proof of one key uses the developer screen, which shows each record's state and the fake's arrivals, keys, bodies and launches.
- Pictures in a kept daily are not kept, so an image question shows its "Picture not loaded" state offline. The Daily 5 prefetch is a ticket of its own.
- Revisit the constants if the API's load during a push or at midnight says the windows are wrong, and the player rule when FE-11 adds a sign-out that can ask.
