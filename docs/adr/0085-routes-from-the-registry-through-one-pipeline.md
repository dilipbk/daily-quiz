# 0085. Routes are mounted from the registry through one pipeline, and access comes from a principal resolver

| | |
|---|---|
| **Status** | Proposed |
| **Date** | 2026-12-02 |
| **Ticket** | `BE-01` |
| **Requirements** | Spec §19.2; roadmap §3.1 (Errors), §7 (Architecture and reuse; Security and privacy); ADRs 0023, 0064, 0079 |

## Context

ADR 0023 makes an endpoint a plain object in `packages/contracts` and says BE-01 mounts routes from it. Roadmap §7 wants every route to declare itself public, player or admin. Identity arrives with BE-03, so today nobody can be a player. The row also asks for the OpenAPI document, which describes the registry and so cannot be an entry in it.

Checked on 2026-12-02 in the installed Hono 4.13.23: a route registered before `app.use('*')` is not wrapped by it; the `body-limit` middleware reads and buffers a whole body before the next step whenever the request has no `Content-Length`.

## Decision

1. **One chain for every endpoint, built from its own data.** `mountEndpoints` walks the registry and gives each endpoint the same checks, in this order: request id → log → `resolvePrincipal` → rate limit → request target → access → handler exists → `Content-Length` over the cap → `Idempotency-Key` → params → query → body → handler → caching headers. A body is read only after its caller has been counted and allowed, through a reader that stops at the cap. The limit comes before the access check, so guessing at credentials is counted.
2. **Access comes from the registry and one function.** `resolvePrincipal(request)` answers a player, an admin or nobody; the default answers nobody. A `player` endpoint passes a player and answers 401 to anyone else. An `admin` endpoint passes an admin, answers 403 to a player and 401 to nobody. An access value the code doesn't know stops the app at start. The resolver is shown the request without its body, and without a user name or password in its URL; a target that carries either is refused with 400 `invalid_request` once it is counted (RFC 9110 §4.2.4). If the resolver throws, the request is counted by its address before it fails with a 500, so past the limit it answers 429.
3. **Every registry endpoint is mounted now.** One with no handler yet answers 404 after its limit and its access check, so a non-public route refuses a request from the day it enters the registry.
4. **A handler is a typed function** keyed by the endpoint's registry name. It takes parsed input and returns a body; it never builds a response, so no route can skip the request id, the caching rule or the problem format.
5. **`GET /openapi.json` is served outside the registry.** It is public, generated once by `generateOpenApi`, and passes through the request id, the limiter and the problem handler. This is the second exception to roadmap §7's contracts-first rule, after `/health` (ADR 0079). It covers this one document.
6. **A path that matches no route is counted against the caller's address, then answers 404.**
7. **Folders:** `src/http` holds the pipeline; each registry area gets a folder of handlers (`src/config` first), listed in `src/routes.ts`.

## Alternatives considered

| Alternative | Why not |
|---|---|
| Mount only the endpoints that are built | A route would be unguarded until someone remembered to guard it, and nothing could prove refusal before BE-03. |
| Middleware written per route by hand, or `@hono/zod-validator` | The registry would stop being the only declaration of access and shape. |
| Hono's `body-limit` in front of the chain | A chunked body from a refused caller would be buffered, and an oversized one would get a 413 nobody counted. |
| An admin passes player routes | A player route acts on the caller's own `player_id`, and staff have none. BE-03 confirms or changes this. |
| A `meta` area in `contracts` for the document | A contract change for a route no app calls. |

## Consequences

- BE-03 passes its own `resolvePrincipal` to `createApp`. No route, handler or middleware changes shape, and the tests that expect 401 without credentials keep passing.
- `GET /me` answers 401 today, which is what it will answer to the same request for good.
- A handler cannot set a header the pipeline doesn't know. When one needs to (a redirect, a download), the pipeline grows a case; a handler does not reach around it.
- 401 carries `WWW-Authenticate: Bearer`, which stays provisional until BE-03 chooses between a bearer token and a cookie (ADR 0024, S11).
- Revisit if an endpoint needs streaming, or if the registry gains webhooks whose callers are neither players nor staff.
