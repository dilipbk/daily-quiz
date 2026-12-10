# 0086. The API's limiter keys on the player or the client address, and counts in memory until BE-02

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-02, revised 2026-12-10, accepted 2026-12-10 |
| **Ticket** | `BE-01` |
| **Requirements** | Spec §19.2 (429 with `Retry-After`), SEC-06; roadmap §3.1 (Cache and rate limits), §7 (Security and privacy); ADRs 0052, 0056, 0060, 0085 |

## Context

Roadmap §7 puts rate limits per IP at the edge and per player in the API. ADR 0056 counts the per-player ones in Postgres and rejects counters in each machine's memory; ADR 0052 says the machines hold no state. BE-01's done-when asks `GET /config`, a public route, to answer 429 over the limit. When BE-01 is built there is no player (BE-03), no application database role, no schema and no Postgres test harness (all BE-02).

## Decision

1. **Key.** A request with a principal is counted under that principal (a player as `player:<id>`, an admin as `admin:<id>`, so the two never collide); any other request is counted under its client address. An IPv4 address is its own key. An IPv6 address is keyed by its /64, such as `2001:db8:1:2::/64`: one host or one subscriber commonly holds a whole /64, and could otherwise take a fresh address, and a fresh bucket, for every request. An IPv4 address mapped into IPv6 is keyed as the IPv4 address. The address key is an addition to ADR 0056's split, not a stopgap: a public route has callers who are nobody, and it must still answer 429.
2. **Client address.** The socket's address, unless the setting `CLIENT_IP_HEADER` names a header to trust. Unset and empty are the same: no header is trusted, and the API warns at start. `X-Forwarded-For` and `Forwarded` are refused as that setting, because a client can append to them. A trusted header must hold one IP address of at most 45 characters; otherwise the socket's address is used.
3. **Counting.** Fixed windows aligned to the clock, behind `RateLimitStore.hit(key, windowMs, nowMs, overflowKey)`, which returns the count and the window's end, and says when an overflow counter counted the hit (decision 6). `Retry-After` is the seconds to that end, never less than 1. Limits: 120 a minute for a principal, 300 a minute for an address, one bucket for all routes, `/openapi.json` and unmatched paths included (ADR 0085).
4. **Interim store, ending at BE-02.** Until BE-02 the counters sit in a `Map` in the process. This departs from ADR 0056 and ADR 0052: with two machines a caller can get twice the limit, and a deploy resets the counts. BE-02 adds the Postgres store behind the same interface, so it exists before BE-03 merges.
5. **An address never reaches Postgres as it is.** Roadmap §7 confines personal data to identity and device tables. Address-keyed counters either stay in process memory behind the edge's limit, or are stored as a keyed hash with a short life. BE-02 chooses; the PM approves.
6. **The memory store's cap is 100,000 keys.** At the cap, expired windows are dropped first, and a live counter is never evicted to make room. A new key that still finds no room is counted in an overflow counter named by its caller's kind and bucket (`overflow:<kind>:<bucket>`). Every such key of that kind and bucket shares it, and it is held to that kind's limit, so a player never shares a counter with an anonymous caller. Overflow counters sit outside the cap. A full store is logged at `warn` at most once a minute and is not reported: it is not a fault. A store with no cap, such as BE-02's, ignores the overflow key.
7. **Only a store that fails lets the request through:** one that throws or rejects, not one that is full. The failure is logged at `error`, with the count of failures since the last line, and reported, at most once a minute per store. Neither names the key, and the log line leaves out the error's message, which can quote one.

## Alternatives considered

| Alternative | Why not |
|---|---|
| A counters table and a `pg` pool in BE-01 | It brings the application role, a migration and Postgres-backed tests forward from BE-02. |
| No limit on requests without a player | The done-when's 429 is on a public route. |
| A sliding window or a token bucket | Smoother, but two statements or a row lock per request in Postgres. A fixed window is one upsert, and aligned windows let two machines agree without talking. |
| Let a new key through uncounted when the store is full (the plan's first rule) | A flood of distinct addresses would leave every new caller unlimited until its windows expired. |
| Refuse new callers when the memory store is full | A flood of distinct addresses would lock out everyone else for a minute. The edge is the defence against that flood. |
| Evict a live counter to make room | A flood would reset the counts of the callers it pushed out, its own among them. |
| One overflow counter for every kind of caller | A flood of addresses would spend the players' allowance too. |
| Key an IPv6 caller by its full address | A host holding a /64 could take a new address, and a new bucket, for every request. |
| Trust `X-Forwarded-For` | Any client can write it, and so mint itself a fresh bucket per request. |

## Consequences

- While the interim lasts, the limit is per machine. The staging probe allows for it (plan §7.2). Nothing is yet worth limiting hard: the one built route is a public, cacheable read.
- Behind a proxy with `CLIENT_IP_HEADER` unset or empty, every caller shares one bucket. The API warns at start, and FND-07b sets the header its proxy writes.
- **What a flood can still do.** Filling the 100,000 keys inside one window takes that many distinct keys: IPv4 addresses or IPv6 /64s. That does not need a distributed flood. One host with a routed IPv6 /47, such as two tunnel-broker /48s bound with AnyIP, holds 131,072 /64s, more than the cap, and can send from any of them. A flood that fills the cap holds all new anonymous callers to the address limit in total (300 a minute), and all new players to the player limit in total (120 a minute), because principals and addresses share one cap. It lasts until the flood's windows expire, at most one window. Every caller that already has a live counter keeps its own count. The edge (Cloudflare, FND-07b) is the first line against such a flood, and BE-02's Postgres store, which has no cap, replaces this one.
- FND-07b's edge rule should count IPv6 callers more coarsely than this limiter's /64, for example per /48 or per ASN, so that one host's routed prefix is one caller there, or a few, and not 131,072.
- A request that fails before its caller is known is still counted, by its address (ADR 0085), so a fault any request can set off is limited like the request.
- BE-03 adds a harder limit for `auth.guest` in `limitFor` (roadmap §7) and returns the player from `resolvePrincipal`. The middleware does not change.
- The limiter writes to Postgres on the request path after BE-02, so it must stay one cheap statement. QA-09 measures it; QA-08 reviews the numbers.
- Revisit the window shape if a burst at a window's edge (up to twice the limit across the boundary) ever matters.
