# 0106. Guest identity: our handler creates the guest from a device credential, and Better Auth holds its sessions

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-12 |
| **Ticket** | `BE-03` (issue #42) |
| **Requirements** | ONB-02, SEC-02, PRIV-08; roadmap §4.3 (Guest identity), §7; ADRs 0011, 0024 (S11), 0045, 0057, 0073, 0090, 0091, 0092 |

> Partly superseded by ADR 0140 (2026-12-28): the database holds a session token only as its SHA-256, and our handler makes the token (decisions 4 and 8). The rest stands.
>
> Partly superseded by ADR 0141 (2026-12-28): in the consequence "Abandoned guests and expired sessions stay until a sweep exists", only expired sessions, which a guest sign-in now deletes. Abandoned guests still stay.
>
> Partly supersedes ADR 0057: its consequence "the app's client is pinned to the same version" becomes decision 9 below. Confirms ADR 0024's S11. Moves ADR 0011's "BE-03 confirms or replaces" the Google sign-in library to BE-16, since BE-03 touches no provider.

## Context

ADR 0073 gives a guest a revocable session and a secret held on the device that can start another, and leaves BE-03 to decide how the secret rotates and what linking does to it. ADR 0024's S11 sketched `POST /auth/guest` and left bearer or cookie open. ADR 0057 chose Better Auth with all game data keyed to our own `player_id`. Spec §19.5 lists a GuestLink entity, and `docs/plans/BE-02.md` D1 gave it to BE-03.

Checked in the `better-auth` 1.7.30 source (`docs/plans/BE-03-evidence/better-auth-1.7.30.md`): its `bearer` plugin accepts a raw session token; its anonymous plugin's own route makes a user with no way to give it a player; a session token is stored in clear, with no option to hash it; `getSession` deletes an expired session's row; its schema check refuses a schema without `account` and `verification`.

## Decision

**`POST /auth/guest` is our own registry endpoint. It is get-or-create on a credential the device made, and it answers with our `playerId` and a Better Auth session token that the app sends as a bearer.**

1. **The credential.** The device makes a `deviceId` and a `deviceSecret` of 256 bits and keeps both in SecureStore (S11, confirmed). The server keeps the SHA-256 of the secret in `device_credentials` and compares in constant time. A fast hash is right: the secret is random, so there is nothing to search, and a slow hash would hand callers a CPU cost to spend.
2. **One transaction creates a guest:** the player, a Better Auth user marked anonymous, the credential (`INSERT … ON CONFLICT DO NOTHING` on `device_id`) and the profile. A call that loses the race rolls back and reads the winner's row. Our query writes the user row with the values the anonymous plugin writes; the library's own create runs outside our transaction and could leave a user or a player with no partner.
3. **GuestLink is a column.** `auth_users.player_id` is unique and references `players`, declared to Better Auth as an additional field the client cannot set. It replaces the GuestLink entity of spec §19.5: there is no such table and no such glossary term. `getSession` returns the player with the user, so no request pays another query to find it.
4. **Sessions are Better Auth's**, created through its internal adapter and read with `getSession`. They last 7 days and are not refreshed: a device renews from its secret, a stolen token dies within a week, and a `GET` never writes. No address or user agent is stored with one.
5. **Bearer, not a cookie.** The token is in the body of `POST /auth/guest`, which both the registry client and the Better Auth client can send.
6. **Rotation and linking** (ADR 0073 asked). The secret does not rotate on a schedule. A credential is revoked by deleting its row. It keys to the player, not the user, so linking (BE-16) leaves it alone, and a linked device still renews without a sign-in. Sign-out, and signing in to another existing account, must delete or repoint the device's credential; "end every session" for a player deletes credentials as well as sessions.
7. **Limits** (the owner's ruling, 2026-12-12; QA-08 and QA-09 tune them).
   - Every call counts against the caller's **address**, signed in or not: 600 per 10 minutes. A call returns a new session, so a count per player would never fill. The number is high because a carrier's whole NAT pool can share an address, and a device calls at first launch and about once a week after: 600 per 10 minutes serves some 600,000 weekly renewals from one address if they were spread evenly.
   - Only a **refused secret** counts against the **device** it named: 10 per 10 minutes, then 429. A correct secret is never counted there, so someone who learns a `deviceId` cannot lock its holder out by guessing.
   - An attacker who rotates `deviceId`s meets no device limit, and needs none: an unknown id is a new guest, not a guess, and the address limit bounds how many they can make.
8. **Session rows are left out of dumps** (`scripts/dump.ts`), because the tokens are in clear. A restore signs every device out, and each signs itself back in from its secret. The live database still holds the tokens in clear; QA-08 reviews that.
9. **The API and the app's client may differ in patch version** inside one minor line. Today the API runs 1.7.30 and the app 1.7.23: ADR 0090's hook entry is pinned to the API's version so it does not strip `react` from the app's. BE-03's integration test runs the app's client against the API on every `pnpm verify`, which is what holds the pair together. The app pins `@better-auth/core` to its own version, so the API's newer one is not hoisted into it.
10. **One file imports Better Auth:** `src/identity/auth.ts`, a seventh file beside ADR 0091's six, held by a lint rule. `account` and `verification` arrive with BE-16, which owns their write paths; until then the library's schema check is off, and the drift test and the identity tests hold the two tables we map.

## Alternatives considered

| Alternative | Why not |
|---|---|
| The anonymous plugin's own sign-in route | It makes a user with no player, outside the registry, the limiter and our transaction |
| A `guest_links` table | The same fact with one more table, one more query on every player request and one more row to delete |
| A secret made by the server | ADR 0024 rejected it: a retry after a lost response would need the plaintext kept, or would make a second guest |
| A slow password hash for the secret | It protects guessable secrets. This one is not guessable, and the cost would be ours on every renewal |
| Count every guest call against its device | Anyone who learned a `deviceId` could spend its count and stop its holder renewing |
| A per-address limit alone, set low | Players behind one carrier address would be refused at first launch |
| Sliding sessions, the library's default | A stolen token would live as long as it is used, and some `GET`s would write |
| Our own one-statement session lookup | It reads the library's table behind its back, and breaks the day the library hashes tokens |
| Move the app to 1.7.30 now | The hook would strip the app's `react` peer; a hook per importer is a ticket of its own |

## Consequences

- An expired or revoked session never orphans a guest: the app calls `POST /auth/guest` again on any 401 (FE-05).
- The device secret is as powerful as the account until BE-16 deletes it at sign-out. It is never logged: a test reads every log line and report for it.
- `AUTH_SECRET` is a new required variable. Rotating it signs nobody out.
- `auth_sessions` needs `DELETE`: revoking is a delete, and the library deletes an expired row when it meets one.
- A guest's `auth_users.email` is a placeholder under `guest.invalid`. BE-16 replaces it at linking.
- Abandoned guests and expired sessions stay until a sweep exists (proposed ticket).
- The API image grew from 322 MB to 330 MB on CI amd64, so the image budget is 355 MB (ADR 0090). The growth is Better Auth with `@better-auth/core`, `kysely`, `@noble/hashes`, `@noble/ciphers`, `better-call` and `jose`; the `.pnpmfile.cjs` entry keeps its `vitest`, `react` and `react-dom` peers out.
- **Revisit** when Better Auth can hash session tokens, when the app and the API can share one version, and when QA-09 has measured the two session reads every player request makes.
