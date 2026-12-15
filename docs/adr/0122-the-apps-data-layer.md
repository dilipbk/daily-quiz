# 0122. The app's data layer: retries in TanStack Query, a device credential that is never replaced by accident, and a fake server in development only

| | |
|---|---|
| **Status** | Proposed |
| **Date** | 2026-12-15 |
| **Ticket** | `FE-05` (issue #66) |
| **Requirements** | ONB-02, OFF-06, OFF-07, SEC-02, SEC-06, §19.6; roadmap §3.1, §7; ADRs 0038, 0041, 0042, 0073, 0106 |

## Context

ADR 0041 gives the app one validating client, ADR 0038 a persisted query cache, ADR 0042 an in-process fake server, and ADRs 0073 and 0106 a guest whose device credential starts a new auth session at any time. They leave open where retries live, when a device may make a credential, what clears the cache, and how the fake stays out of a release.

Two facts shaped the answers, read in the installed sources on 2026-12-15:

- The API counts requests in separate buckets (`apps/api/src/rate-limit/policy.ts`), so a 429 from one says nothing about the others.
- `expo-secure-store` 58.0.3 on Android deletes an entry it cannot decrypt and returns `null`, which looks like a first launch.

## Decision

FE-05a builds decisions 1 to 7 and the fake server's functions. FE-05b builds decisions 8, 9 and 11, and the rest of 10.

**Retries**

1. The client sends each request once, with a limit of 10 s (5 s for `GET /config`). TanStack Query retries queries only: a network failure, a timeout, 429, 502, 503 and 504, at most twice, after 1 s and 2 s with full jitter.
2. `Retry-After` replaces that delay. Above 60 s there is no retry. The error carries the seconds, so a screen can say when. A 429 holds back no other request.
3. A mutation never retries. An endpoint that needs an `Idempotency-Key` is refused without one, and the client never makes one.

**The guest**

4. The device credential is one SecureStore value, so a device id is never saved without its secret. It is saved and read back before `POST /auth/guest`, so an app killed at any point repeats the call with the same credential.
5. A credential is made only after a read that succeeded and found nothing. A read that fails, a value that does not parse, and a refused credential never make a new one.
6. The credential and the auth session's token are readable after the first unlock, on this device only. Neither appears in an error, a report, a log line or the query cache, and the client follows no redirect, which could carry them to another host.
7. A 401 `unauthenticated` renews the auth session once for every caller and repeats the request once. A refused token is not used again. `expiresAt` is ignored, so a wrong clock signs nobody out.

**The query cache (FE-05b)**

8. It is restored from its own MMKV store before the first render, on iOS and Android. It keeps successful queries for 7 days.
9. A new JavaScript bundle, a new `playerId`, sign-out, account deletion and a change of scenario each clear it.

**The fake server**

10. `@repo/contracts/fake` is pure functions over the fixtures. The app loads it only under `__DEV__`, a release build ignores a stored scenario, and CI proves that a production export does not hold it (FE-05b). Staging builds have none.

**Offline (FE-05b)**

11. Offline means the device reports `isConnected === false`, and nothing else.

## Alternatives considered

| Alternative | Why not |
|---|---|
| Retry inside the client | It would not pause offline or stop on unmount as Query does, and two layers would multiply |
| After a 429, hold back every request until `Retry-After` has passed | One bucket's limit would stop the config and the daily |
| Make a new credential when the saved one cannot be read or is refused | It would orphan a streak because of a passing fault |
| Renew before `expiresAt` | A wrong clock would renew on every request or never. The cost of waiting for the 401 is one request a week |
| Parse every restored cache entry with its schema | It spends start-up time on every launch to save one refetch per update |
| Trust `isInternetReachable` | It is false behind a captive portal and on a local network, and would pause requests that can succeed |

## Consequences

- **A reinstall differs by platform.** The iOS Keychain outlives the app, so the player is the same guest. Android removes the credential with the app, so the player is a new guest, unless they linked an account first. The same happens if Android cannot decrypt the entry.
- **A new phone starts a new guest.** The device credential does not move to another device, by backup or by transfer, so a player who upgrades their phone starts as a new guest, unless they linked an account first.
- On Android the read-back shows that the value is in memory, not that it reached the disk: the library ignores a failed disk write. A guest made then is lost when the app next stops.
- Account deletion and sign-out must also delete the device credential (ADR 0106, decision 6), and drop the auth session the client holds in memory.
- A refused credential is permanent for that install and has no way out in the app yet. It is reported once per launch.
- Every update starts with an empty cache. Dailies that must survive one are FE-07's kept dailies, not this cache.
- The web build has no SecureStore, so it calls public endpoints only until play in the browser (V1).
- Revisit the retry numbers when QA-09 has load figures, and decision 5 if refused credentials are seen in use.
