# 0086. The API's limiter keys on the player or the client address, and counts in memory until BE-02

| | |
|---|---|
| **Status** | Proposed |
| **Date** | 2026-12-02 |
| **Ticket** | `BE-01` |
| **Requirements** | Spec §19.2 (429 with `Retry-After`), SEC-06; roadmap §3.1 (Cache and rate limits), §7 (Security and privacy); ADRs 0052, 0056, 0060 |

## Context

Roadmap §7 puts rate limits per IP at the edge and per player in the API. ADR 0056 counts the per-player ones in Postgres and rejects counters in each machine's memory; ADR 0052 says the machines hold no state. BE-01's done-when asks `GET /config`, a public route, to answer 429 over the limit. When BE-01 is built there is no player (BE-03), no application database role, no schema and no Postgres test harness (all BE-02).

## Decision

1. **Key.** A request with a principal is counted under that principal; any other request is counted under its client address. The address key is an addition to ADR 0056's split, not a stopgap: a public route has callers who are nobody, and it must still answer 429.
2. **Client address.** The socket's address, unless the setting `CLIENT_IP_HEADER` names a header to trust. `X-Forwarded-For` and `Forwarded` are refused as that setting, because a client can append to them. A trusted header must hold one IP address; otherwise the socket's address is used.
3. **Counting.** Fixed windows aligned to the clock, behind `RateLimitStore.hit(key, windowMs, nowMs)`, which returns the count and the window's end. `Retry-After` is the seconds to that end, never less than 1. Limits: 120 a minute for a principal, 300 a minute for an address, one bucket for all routes.
4. **Interim store, ending at BE-02.** Until BE-02 the counters sit in a `Map` in the process. This departs from ADR 0056 and ADR 0052: with two machines a caller can get twice the limit, and a deploy resets the counts. BE-02 adds the Postgres store behind the same interface, so it exists before BE-03 merges.
5. **An address never reaches Postgres as it is.** Roadmap §7 confines personal data to identity and device tables. Address-keyed counters either stay in process memory behind the edge's limit, or are stored as a keyed hash with a short life. BE-02 chooses; the PM approves.
6. **The memory store's cap is 100,000 keys.** At the cap, expired windows are dropped first. A live counter is never evicted to make room: a new key that finds no room is let through uncounted and reported.
7. **A store that fails lets the request through.** The failure is logged and reported at most once a minute.

## Alternatives considered

| Alternative | Why not |
|---|---|
| A counters table and a `pg` pool in BE-01 | It brings the application role, a migration and Postgres-backed tests forward from BE-02. |
| No limit on requests without a player | The done-when's 429 is on a public route. |
| A sliding window or a token bucket | Smoother, but two statements or a row lock per request in Postgres. A fixed window is one upsert, and aligned windows let two machines agree without talking. |
| Refuse new callers when the memory store is full | A flood of distinct addresses would lock out everyone else for a minute. The edge is the defence against that flood. |
| Trust `X-Forwarded-For` | Any client can write it, and so mint itself a fresh bucket per request. |

## Consequences

- While the interim lasts, the limit is per machine. The staging probe allows for it (plan §7.2). Nothing is yet worth limiting hard: the one built route is a public, cacheable read.
- Behind a proxy with `CLIENT_IP_HEADER` unset, every caller shares one bucket. The API warns at start, and FND-07b sets the header its proxy writes.
- BE-03 adds a harder limit for `auth.guest` in `limitFor` (roadmap §7) and returns the player from `resolvePrincipal`. The middleware does not change.
- The limiter writes to Postgres on the request path after BE-02, so it must stay one cheap statement. QA-09 measures it; QA-08 reviews the numbers.
- Revisit the window shape if a burst at a window's edge (up to twice the limit across the boundary) ever matters.
