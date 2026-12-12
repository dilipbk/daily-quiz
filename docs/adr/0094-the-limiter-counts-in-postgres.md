# 0094. The limiter counts in Postgres: an unlogged table, keyed hashes and a pool of its own

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-10 |
| **Ticket** | `BE-02` |
| **Requirements** | Spec §19.2 (429 with `Retry-After`), SEC-06, PRIV-08; roadmap §3.1 (Cache and rate limits), §7 (Security and privacy); ADRs 0052, 0056, 0086, 0092 |

> Partly superseded by ADR 0105 (2026-12-12): the closing consequence "When the worker exists, the sweep moves to a pg-boss schedule", and the clause in the consequence on the table's size that points to "the scheduled sweep that ADR 0092's exception requires". There is no scheduled sweep; when traffic stops, the bound is Neon emptying the table at scale to zero. "No timer" and the rest stand.

## Context

ADR 0086 keyed the limiter and left two things to BE-02. Its decision 4 was an interim: counters in each process's memory, which lets a caller have twice the limit on two machines and departs from ADRs 0052 and 0056. Its decision 5 said an address never reaches Postgres as it is, and that BE-02 chooses between keeping address counters in memory and storing a keyed hash with a short life, with the PM's approval. Roadmap §7 limits guest creation hardest, and a guest has no player id yet: that limit is counted by address.

ADR 0056 says the limiter's write is on the request path and must stay cheap. On Neon, an unlogged table lives on the compute's local disk and is emptied by a restart or a scale to zero (neon.com/docs/reference/compatibility, read 2026-12-10).

## Decision

This ends ADR 0086's decision 4, decides its decision 5 and narrows its decision 7. Its key, its client address, its fixed windows and its limits stand.

1. **One statement per hit,** behind the same `RateLimitStore`: `INSERT … ON CONFLICT (key_hash, window_start) DO UPDATE SET hits = hits + 1 RETURNING hits` on `rate_limit_windows`. The conflict's row lock makes parallel hits from any number of machines count exactly.
2. **No key reaches Postgres as it is.** The store writes `HMAC-SHA256(RATE_LIMIT_HASH_KEY, "<windowMs>:<windowStartMs>:<key>")`, 32 bytes, for every key: addresses and player ids alike. The window's start is in the input so that one caller has a different hash in every window: rows cannot be linked across windows without the key. The hash is pseudonymised personal data, kept in this table by the exception ADR 0092 records (decision 6). `RATE_LIMIT_HASH_KEY` is a secret of 32 random bytes or more, the same on every machine, required by `api`, held only in the platform's secret store.
3. **The table is `UNLOGGED`.** Its rows skip the write-ahead log, so they never enter point-in-time recovery, a replica or a branch's history, and the write is cheaper. A dump is another matter: `pg_dump` copies an unlogged table's rows unless it is told to leave them (`--exclude-table-data=rate_limit_windows`), which the backup job must do. A crash or a compute restart empties it, which resets the counts once.
4. **A pool of its own:** 2 connections, 200 ms to get one, `statement_timeout` 200 ms on the server and a query timeout on the client just above it, so a connection that has gone silent cannot hold a hit either. A store that cannot answer in that time fails.
5. **A hit the store fails is counted in memory, not let through uncounted.** The limiter keeps a memory store per process (ADR 0086's interim, with its cap and overflow counters) and counts there whenever the database store rejects. ADR 0086's decision 7 let such a request through, which meant a flood on one key could fill the two connections and switch its own limit off. The limit now degrades to one per machine while the database store is failing, never to none, and the API stays up because the memory store cannot fail.
6. **The sweep rides on traffic.** At most once a minute per process, starting with its first hit, after that hit has answered, the store deletes windows that ended more than a minute ago: in batches of 5,000 rows, at most 20 a run, each its own statement, so a backlog is worked off and a hit is never held behind it. There is no timer.
7. **The clock stays the API's own,** passed in with each hit, as the interface already has it.
8. **`DATABASE_URL` is required by `api`.** The memory store stays for tests that need no database; `main.ts` no longer wires it.

## Alternatives considered

| Alternative | Why not |
|---|---|
| Address counters stay in memory; only players' go to Postgres | Guest creation is counted by address, so the limit §7 wants hardest would be the one that doubles with every machine. |
| Hash only the address keys | A second rule and a parser for key formats, to save one HMAC on a request that already makes a database round trip. |
| A plain SHA-256 | Every IPv4 address can be hashed in seconds, so the table would name its callers to anyone who read it. |
| The hash key derived from the database password | One secret fewer, but a credential with a second job, and rotating it would be a limiter event. |
| An ordinary, logged table | The hashes would sit in recovery history for as long as it is kept, and every request would write to the log, for counters worth one minute. |
| The limiter on the handlers' pool | A slow database would hold every request for the handlers' 5 s before failing open, and a burst of slow handlers could leave the limiter no connection. |
| Keep letting a request through when the store rejects (ADR 0086, decision 7, as it was) | The store rejects under exactly the load a limit exists for: two connections and 200 ms are easy to fill from one address. |
| Refuse with 429 or 503 when the store rejects | A database outage would then take `/config` and every other route down with it. |
| A timer for the sweep | It would wake an idle Neon compute every minute. |
| The database's clock for windows | The interface passes the clock in, and tests drive it. Two machines a second apart disagree only about hits at a window's edge. |

## Consequences

- Two machines share one limit, proven by a test with two instances on one database and by the smoke on two containers of the image.
- The limiter costs one database round trip per request, `/config` included. QA-09 measures it, and the two pool numbers are its to change.
- While the database is down, a request waits up to 200 ms on the limiter and is then counted in memory: each machine holds callers to the limit on its own, and the edge is the shared limit (ADR 0060). A caller can get the database's count and one machine's memory count in the same window, so the worst case under a failing store is twice the limit per machine.
- The table holds one row per caller per minute, swept within two while requests keep arriving (when traffic stops, the last minute's rows stay until it returns, or until the scheduled sweep that ADR 0092's exception requires): under 80,000 rows at QA-09's 600 requests a second from distinct callers. Lookups go by primary key; no second index until a measurement asks for one.
- An idle connection is closed after pg-pool's default of 10 s, so the first hit after a quiet spell opens one inside the 200 ms budget. Where that takes longer (a database waking from suspension, a slow TLS handshake), the hit is counted in memory and the failure is logged and reported once a minute. FND-07b and QA-09 measure it on staging before the budget or the idle time is changed.
- `RATE_LIMIT_HASH_KEY` is one more secret for FND-07b to set. Changing it resets the counts once and loses nothing else.
- The database store has no cap. ADR 0086's overflow counters apply to the memory store, which is now also the fallback.
- When the worker exists, the sweep moves to a pg-boss schedule.
- Revisit if QA-09 finds the write too dear at launch traffic, or with live events in V2, where ADR 0056 reconsiders Redis.
