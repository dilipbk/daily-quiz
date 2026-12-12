# 0107. Better Auth's own routes are served outside the registry, behind an allowlist

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-12 |
| **Ticket** | `BE-03` (issue #42) |
| **Requirements** | SEC-02, ONB-04; roadmap §7 (Architecture and reuse); ADRs 0045, 0057, 0079, 0085, 0106 |

## Context

Roadmap §7 says an endpoint exists in `packages/contracts` before the API or the app implements it, with two exceptions: `/health` (ADR 0079) and `/openapi.json` (ADR 0085). The app uses Better Auth's Expo client (ADR 0045), which talks to the library's own routes under `/api/auth`. Their shapes are the library's and change with its pin. Left whole, the library's handler also serves routes we must not offer: an anonymous sign-in that makes users with no player, and `update-user`, which takes free text.

## Decision

**Better Auth's handler is mounted at `/api/auth/*`, outside the registry, and our code answers 404 for every method and path that is not on a list. The list holds one entry: `GET /api/auth/get-session`.** The owner accepted this third exception to §7's first line on 2026-12-12.

The mount sits after the middleware, as `/openapi.json` does, so each request has an id, a log line, the default rate limit by address and the problem handler. Its answers are `no-store`. A route joins the list in the pull request of the ticket that needs it, with a test.

## Alternatives considered

| Alternative | Why not |
|---|---|
| Describe the library's routes in `contracts` | We would restate shapes we do not own, and every upgrade would be a contract change |
| The library's `disabledPaths` | It lists what is off, so a route added by an upgrade or a plugin is on until someone notices |
| Mount nothing until sign-in (BE-16) | The Better Auth client would have nothing to call, and its first run against the API would wait for the ticket that depends on it |

## Consequences

- An upgrade or a new plugin cannot open a route by itself.
- The OpenAPI document does not describe these routes. The app reaches them only through the Better Auth client.
- BE-16 adds its sign-in, callback and sign-out routes to the list, and decides then whether the server needs `@better-auth/expo`'s plugin.
- A query budget covers the mount, as for every handler.
- **Revisit** if the list grows past what a reviewer can hold in mind, or if the app stops using the library's client.
