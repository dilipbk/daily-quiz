# 0140. The database holds a session token only as its hash, made before Better Auth sees it

| | |
|---|---|
| **Status** | Proposed |
| **Date** | 2026-12-28 |
| **Ticket** | None yet: the comparison of the two quiz servers, 2026-12-28 |
| **Requirements** | SEC-02; ADRs 0057, 0073, 0093, 0106, 0107, 0111 |

> Partly supersedes ADR 0106: the live database no longer holds session tokens in clear (its decision 8), and a session is no longer made with a token of Better Auth's own (its decision 4). The rest of ADR 0106 stands.

## Context

Better Auth stores a session token as it is, and its `bearer` plugin takes that value back as proof. So anyone who could read `auth_sessions` could act as any player for up to 7 days. A staff session token has been stored as its SHA-256 since ADR 0111.

Checked in the `better-auth` 1.7.30 source, with a search of its documentation, on 2026-12-28: there is no option to hash a session token. `storeToken: 'hashed'` belongs to the magic-link and one-time-token plugins. `createSession` takes an `override`, typed in `@better-auth/core`, which can set the token.

## Decision

**Better Auth is given the SHA-256 of our token, in hex, as if it were the token. The token itself is known only to the device.**

1. `POST /auth/guest` makes a token of 256 random bits, passes its hash to `createSession`, and answers with the token.
2. Every request to Better Auth has the bearer token in `Authorization` replaced by its hash. Anything else in that header is dropped, and so are cookies, which no app sends: with the table and `AUTH_SECRET`, one could be signed for any session. So a hash read from the table is hashed again when it is sent, and finds no session. A fast hash is right for the reason in ADR 0106, decision 1.
3. `auth_sessions.token` keeps the library's name for it, and a check refuses a value that is not 64 hex characters. Code that let the library make its own token would fail at once, and not store it in clear unnoticed.
4. The migration hashes the tokens already stored, so an open session stays open. The check and the code arrive together, which ADR 0093 allows only because no release has run: the code before this change can't make a session once the check is there.

## Alternatives considered

| Alternative | Why not |
|---|---|
| The `bearer` plugin's `requireSignature`, with the device holding a token signed by `AUTH_SECRET` | The table alone would open nothing, but it would still hold tokens in clear, and rotating `AUTH_SECRET` would sign every device out |
| Wrap the database adapter, to hash a token on its way in and put it back on its way out | It covers sessions the library makes itself, but it must follow every adapter method and filter the library uses, in each upgrade. Its session list would answer hashes that its own `revoke-session` could not match |
| Hash in the `session.create.before` hook alone | The library then answers the hash, and the token is lost |
| A session table and lookup of our own | ADR 0106 refused it: it leaves the library with half of its sessions |
| End every session in the migration | Simple, and each device would start another, but nothing is gained by it |

## Consequences

- `GET /api/auth/get-session` answers the hash in `session.token`, where it answered the token. No app reads that field.
- **BE-16:** a session that Better Auth makes itself, at a sign-in, is refused by the check. That ticket makes the session as `POST /auth/guest` does.
- **Rolling back to the image before this one needs the down migration first.** While the check is there, that image can't make a session, so no device can sign in. The down migration drops the check and deletes the sessions, because that image would take a stored hash as a token. Each device then starts another session from its secret.
- Session rows stay out of dumps: a restore doesn't need them.
- An expired session's row is deleted only if its token is sent again. No sweep exists, as ADR 0106 says.
- Nothing here follows the library's internals beyond the typed `createSession`. The identity tests fail if an upgrade stops honouring `override`.
- **Revisit** when Better Auth can hash session tokens itself.
