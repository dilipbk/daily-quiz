# 0085. Routes are mounted from the registry through one pipeline, and access comes from a principal resolver

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-02, revised 2026-12-10, accepted 2026-12-10 |
| **Ticket** | `BE-01` |
| **Requirements** | Spec §19.2; roadmap §3.1 (Errors), §7 (Architecture and reuse; Security and privacy); ADRs 0023, 0064, 0079, 0086 |

## Context

ADR 0023 makes an endpoint a plain object in `packages/contracts` and says BE-01 mounts routes from it. Roadmap §7 wants every route to declare itself public, player or admin. Identity arrives with BE-03, so today nobody can be a player. The row also asks for the OpenAPI document, which describes the registry and so cannot be an entry in it.

Checked on 2026-12-02 in the installed Hono 4.13.23: a route registered before `app.use('*')` is not wrapped by it; the `body-limit` middleware reads and buffers a whole body before the next step whenever the request has no `Content-Length`.

Checked on 2026-12-10 in @hono/node-server 2.1.11 on Node 26.13.1, over loopback: after an answer that leaves a request's body unread, the server goes on reading that body. A refused POST is read for 500 ms at the link's speed (about 128 MiB in one measurement). A GET or HEAD with a body is not drained by @hono/node-server, and Node's own read takes all of it (300 MiB over 6 s). The server's one option turns its drain off and leaves Node's, which has no cap.

## Decision

1. **One chain for every endpoint, built from its own data.** `mountEndpoints` walks the registry and gives each endpoint the same checks, in this order: request id → log → non-`Error` throws made `NonErrorThrown` → the request target parsed → `resolvePrincipal` → rate limit → request target checked (no user name or password) → access → handler exists → body headers (`Content-Length` over the cap, `Content-Encoding`) → `Idempotency-Key` → params → query → body → handler → caching headers. A body is read only after its caller has been counted and allowed, through a reader that stops at the cap. The limit comes before the access check, so guessing at credentials is counted. The body headers are checked only on an endpoint that takes a body.
2. **Access comes from the registry and one function.** `resolvePrincipal(request)` answers a player, an admin or nobody; the default answers nobody. A `player` endpoint passes a player and answers 401 to anyone else. An `admin` endpoint passes an admin, answers 403 to a player and 401 to nobody. An access value the code doesn't know stops the app at start. The resolver is shown a view of the request built from its method, its headers and its URL, with no body, no user name or password, and no abort signal. A target whose URL does not parse (for example `Host: 256.1.1.1`) is counted by its address and answered 400 `invalid_request`, logged at info and never reported; past the address limit the answer is 429. If the resolver throws, the request is counted by its address before the error goes on: under the address limit it fails with a 500, and past it the answer is 429, with nothing logged as an error or reported.
3. **A request target that carries a user name or password is counted, then refused** with 400 `invalid_request` on every registry route, before the access check (RFC 9110 §4.2.4). `/openapi.json` and unmatched paths build no request from the target, so they count it and answer as they would without it. A target that doesn't parse as a URL at all, which @hono/node-server passes on when its Host is made of letters, digits, dots and hyphens (`256.1.1.1`, `09`), is parsed once, counted by address and refused with 400 `invalid_request` on every route, `/openapi.json` and unmatched paths included, and never reported (RFC 9112 §3.2).
4. **A body is refused on its headers before a byte of it is read:** a `Content-Length` over the cap with 413, and a `Content-Encoding` that lists any coding but `identity` with 400 `invalid_request`, since the API decodes none. An empty `Content-Encoding`, or an empty element of its list, is no coding (RFC 9110 §5.6.1).
5. **An answer that leaves its request's body unread closes the connection after a bounded linger** (`src/server.ts`, RFC 9112 §9.6). The answer says `Connection: close` and is followed by a FIN. The server then reads and drops, unparsed, at most 1 MiB more of the body, and closes the connection when the caller closes its side or 500 ms after the answer, whichever comes first. At 1 MiB it stops reading rather than closing, so the caller still has the 500 ms to read its answer. `Connection: close` alone was not enough: Node then closes as soon as the answer is written, and with the body still arriving that close is a reset, which can discard the answer before the caller reads it (a real-socket test of a 413 failed with `EPIPE`). A request with no body, or whose body was read, keeps its connection. The linger relies on two Node 26 behaviours: the HTTP server calls `socket.destroySoon()` after a `Connection: close` answer, and a `data` listener added to the server's socket takes its bytes away from the HTTP parser. `tests/lingering-close.test.ts` fails if either changes.
6. **Every registry endpoint is mounted now.** One with no handler yet answers 404 after its limit and its access check, so a non-public route refuses a request from the day it enters the registry.
7. **A handler is a typed function** keyed by the endpoint's registry name. It takes parsed input and returns a body; it never builds a response, so no route can skip the request id, the caching rule or the problem format. A thrown value that is not an `Error`, which Hono would not hand to its error handler, becomes a `NonErrorThrown` with a fixed message, so it gets the same problem, log line and report, and none of them carries the value. The request-id and request-log middleware run outside that step: only their own injected dependencies (the logger and the monotonic clock) could throw a non-`Error` there, and the defaults do not.
8. **`GET /openapi.json` is served outside the registry.** It is public, generated once by `generateOpenApi`, and passes through the request id, the log line, the limiter and the problem handler. It is counted by address under the limiter id `openapi`, its log line names the endpoint `openapi`, and it carries a strong ETag and `Cache-Control: no-cache`. This is the second exception to roadmap §7's contracts-first rule, after `/health` (ADR 0079). It covers this one document.
9. **A path that matches no route is counted against the caller's address, under the limiter id `unmatched`, then answers 404**, or 400 when its target doesn't parse, or 429 past the limit. Its log line names no endpoint.
10. **Folders:** `src/http` holds the pipeline; each registry area gets a folder of handlers (`src/config` first), listed in `src/routes.ts`.

## Alternatives considered

| Alternative | Why not |
|---|---|
| Mount only the endpoints that are built | A route would be unguarded until someone remembered to guard it, and nothing could prove refusal before BE-03. |
| Middleware written per route by hand, or `@hono/zod-validator` | The registry would stop being the only declaration of access and shape. |
| Hono's `body-limit` in front of the chain | A chunked body from a refused caller would be buffered, and an oversized one would get a 413 nobody counted. |
| Serve a target with a user name or password as if it had none | RFC 9110 §4.2.4 asks a recipient to treat one as an error, and `Request` refuses such a URL, so reading a body sent to one fails as a 500 that is reported every time. |
| `Connection: close` alone after a refusal | The close is a reset while the body is still arriving, and the caller can lose its 401, 413 or 429 before reading it. |
| @hono/node-server's own drain, or its option to turn it off | The drain reads a refused POST for 500 ms at the link's speed and does not bound a GET; turning it off leaves Node's read, with no cap at all. |
| Close at once when 1 MiB has been read | On a fast link the reset can overtake the answer, which the caller then never reads. |
| An admin passes player routes | A player route acts on the caller's own `player_id`, and staff have none. BE-03 confirms or changes this. |
| A `meta` area in `contracts` for the document | A contract change for a route no app calls. |

## Consequences

- BE-03 passes its own `resolvePrincipal` to `createApp`. No route, handler or middleware changes shape, and the tests that expect 401 without credentials keep passing.
- The resolver gets no abort signal, so a lookup it makes is not stopped when the caller goes away. BE-03 passes the signal into the view if its resolver waits on the database.
- A fault that any request can set off before the limiter, in the resolver or its view, is limited like the request itself: past the address limit it is neither repeated nor reported (ADR 0086, 0087).
- `GET /me` answers 401 today, which is what it will answer to the same request for good.
- A refused request with a body costs its caller a new connection, even when the body was small and came with the head: Node decides the answer before its parser reaches those bytes.
- The linger rests on a Node internal, not a documented API: Node 26's HTTP server calls `socket.destroySoon()` after a `Connection: close` answer, and `src/server.ts` replaces that method on the socket. It is re-checked on every Node upgrade, by `tests/lingering-close.test.ts` over real sockets in the upgrade's pull request: with the replacement made a no-op, or never installed, all six of its linger tests fail (the server reads on through the body, or the caller loses its answer to a reset, and the connection doesn't close in time). A Node upgrade that changes `destroySoon`, the parser's hand-off or libuv's read size fails the same tests. The linger is then rebuilt for the new behaviour, not dropped.
- A handler cannot set a header the pipeline doesn't know. When one needs to (a redirect, a download), the pipeline grows a case; a handler does not reach around it.
- 401 carries `WWW-Authenticate: Bearer`, which stays provisional until BE-03 chooses between a bearer token and a cookie (ADR 0024, S11).
- Revisit if an endpoint needs streaming, or if the registry gains webhooks whose callers are neither players nor staff.
