# 0088. `/config` is built from code constants, versioned by a hash of its values, and served with a weak ETag

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-02, revised 2026-12-10, accepted 2026-12-10 |
| **Ticket** | `BE-01` |
| **Requirements** | ADM-04; spec §19.2 (server time, ETag, `/config`); roadmap §7 (Caching); ADR 0024 (S13) |

## Context

`contracts` defines `GET /config`: a `version` that "changes whenever anything below does" and is also the ETag, `serverTime`, `minAppVersion`, `updateUrl`, `flags` and `tunables`. ADM-04 is delivered by BE-01 (reading) and CMS-02 (editing). When BE-01 is built the API has no database, and no flagged feature exists. The app is at version `0.0.0`.

`serverTime` is different in every answer, so two bodies with the same `version` differ by a few bytes.

## Decision

1. **Values are constants in `apps/api/src/config/values.ts`.** The tunables are the packages' own defaults: `specScoringConfig`, `specTimingConfig` and `specMvpTunables` from `@repo/quiz-engine`, and `DEFAULT_GAME_RULES` from `@repo/game-rules`. `minAppVersion` is `0.0.0` on both platforms, which forces nobody. `updateUrl` and `flags` are empty.
2. **`version` is `cfg-` plus the first 32 hex characters of the SHA-256 of the values as canonical JSON** (keys sorted), taken after the contract has parsed them, so it is the hash of what is served. It changes exactly when a value does, and two machines on one commit agree.
3. **The ETag is weak: `W/"<version>"`.** A strong validator may not ignore the bytes `serverTime` changes (RFC 9110 §8.8.1). `If-None-Match` is compared weakly, as the RFC requires for it, so a client that echoes the header or builds it from `version` gets its 304. `Cache-Control` is `no-cache`.
4. **The values are parsed with `configSchema` once, at start.** A constant the contract refuses stops the process.

## Alternatives considered

| Alternative | Why not |
|---|---|
| Values from environment variables | A second place to keep in step, with no schema until start, for something the database will hold. |
| A config table now | BE-02 owns the schema. |
| PostHog as the source (ADM-04 allows it) | The tunables must match the engine's schemas and be served with server time under one ETag. PostHog remains the app's analytics and experiment flags. |
| A strong ETag | Wrong by the RFC while `serverTime` is in the body, and a cache in between may act on that. |
| A hand-written version string | Someone changes a value and forgets it; the app then keeps its old copy for good. |

## Consequences

- Changing a value is a pull request until a store sits behind `createConfigService`: BE-02's schema and CMS-02's editor. A kill switch is then a row, not a deploy. Until then ADM-04's row in `docs/traceability.md` stays `todo`.
- Each feature ticket adds its flag to the constants (roadmap §7: every new feature sits behind a flag).
- A 304 has no body, so the app measures its clock from the `Date` header then (ADR 0024).
- Adding a tunable or a question type is not compatible for an older app (ADR 0023). `minAppVersion` must cover it first.
- Revisit the hash when config can differ per player or per app version: one version for everyone will no longer be true.
