# 0095. The API server sets its own limits, sends the adapter's refusals through the app, and stops without waiting on connections with no response

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-10 |
| **Ticket** | `BE-07` |
| **Requirements** | Roadmap §7 (Security and privacy: rate limits; Availability and recovery: deploys without downtime); `docs/plans/BE-01.md` §11 item 6; ADRs 0079, 0085, 0086, 0087 |

## Context

BE-01's review (pull request 20) found four gaps in how the API server meets the network, before any route reads a body.

1. **Node's defaults.** The server ran on them: 60 s for a request head, 300 s for a whole request, 5 s for an idle keep-alive connection, no cap on connections, and those timeouts checked only every 30 s.
2. **Refusals nobody saw.** `@hono/node-server` refuses some requests itself before the app sees them: a backslash in the path (`POST /a\b`), a Host it can't put in a URL (`Host: a b`), and a target that isn't a path (`OPTIONS *`). Its answer is an empty 400 that nobody counts or logs, on a connection kept alive, whose body Node then reads without bound to find the next request.
3. **A stop held by half a head.** On SIGTERM, a connection that had sent half a request head was not idle to `closeIdleConnections()`. It held the stop to its 4 s deadline, and the process exited 1.
4. **An untested start-up line.** The line that names the trusted address source was called from `src/main.ts` and never tested.

## Decision

1. **The server sets every limit in code** (`SERVER_LIMITS` in `apps/api/src/server.ts`), and builds its own `node:http` server from the adapter's `getRequestListener`. The adapter's `serve()` passes neither these options nor an error handler.

   | Limit | Value | Reason |
   |---|---|---|
   | `headersTimeout` | 10 s | A request head is under Node's 16 KiB `maxHeaderSize`; 10 s covers a poor mobile link, and frees a slot six times sooner than 60 s. |
   | `requestTimeout` | 30 s | Covers head and body. The body cap is 64 KiB (ADR 0085), so 30 s admits about 18 kbit/s. |
   | `keepAliveTimeout` | 65 s | Fly's proxy closes an idle pooled connection after 60 s ([Fly staff](https://community.fly.io/t/is-it-possible-to-increase-the-timeout-to-120-sec/3007/5); not in Fly's docs). The server keeps a connection longer, so the proxy always closes first and never sends a request onto a connection the server is closing. Node adds `keepAliveTimeoutBuffer` (1 s) to the socket's own timeout. |
   | `connectionsCheckingInterval` | 1 s | At Node's 30 s, a 10 s limit could run to 40 s. |
   | `maxConnections` | 1,000 | A backstop under memory, not the working limit. Fly's `hard_limit` should bind well below it. Past the cap, Node drops the new socket before reading it. `net.Server` emits `drop` (Node 26), and the server logs `connection cap reached` at warn at most once a minute, with the count dropped since the last line. |

2. **A request the adapter refuses goes through the app.** The adapter calls the server's error handler with only the error. The request in hand comes from an `AsyncLocalStorage` set around each call to the listener. The app is sent a stand-in request:
   - its target is `http://refused.invalid/`;
   - its method is the incoming one where a `Request` accepts it, and `GET` otherwise (`TRACE`, `TRACK`);
   - its headers are the incoming ones except `host`, `content-length` and `transfer-encoding`;
   - it has no body;
   - it carries the same Node bindings, so the client address is read as for any request (ADR 0086).

   The stand-in is marked in a `WeakSet` of Node's request objects, which no header can forge. A middleware placed after `normaliseThrows` and before every route counts a marked request by address under the limiter id `unmatched`. It then refuses it as a target that doesn't parse: 400 `invalid_request`, or 429 past the limit, with no endpoint in the log line and nothing reported. That extends ADR 0085 decision 3 to targets the adapter never passes on. The raw target never reaches the app, so it can't be logged (ADR 0087).

3. **A refused request always closes its connection.** It answers with `Connection: close`, even when its body is complete or empty: nothing sent after an unparsable target is worth parsing. When its body is incomplete, the existing linger drains at most `LINGER_MAX_BYTES` (1 MiB) and closes within `LINGER_MAX_MS` (500 ms) of the answer.

4. **A stop closes every connection with no response in progress.** A response is in progress from Node's `request` event until that response's `close` event. Each socket keeps a count, so a pipelined request is covered. A stop calls `server.close()` and then closes every other connection at once: idle, part-way through a head, or lingering after a refusal. It closes each further one as its response ends. A response in progress is still waited for, up to `SHUTDOWN_DEADLINE_MS` (4 s, ADR 0079). That includes a request whose body is still uploading.

5. **Not changed: Node's own answer to malformed HTTP** (its `clientError` 400). Node writes it and destroys the socket, so the request is not counted. A repeat costs the sender a new connection, and the edge limits connections per IP (roadmap §7).

## Alternatives considered

| Alternative | Why not |
|---|---|
| Keep `serve()` and check the target in our code before the adapter sees it | It copies the adapter's rules (`reValidHost`, the backslash check, the absolute-form rules), and the copy drifts on the next minor version. |
| Answer the refusal inside the error handler | That skips the request id, the log line and the limiter: the refusal stays uncounted. |
| Mark the stand-in with a header | A client could send the same header and turn a good request into a refusal, or the reverse. |
| `server.closeAllConnections()` at the start of a stop | That drops responses in flight, which a deploy without downtime must finish. |
| Keep `keepAliveTimeout` at Node's 5 s | Below the proxy's 60 s, the server closes pooled connections that the proxy still believes are open, and the request the proxy sends next gets a 502. |

## Consequences

- An adapter refusal costs a counted request and a new connection, and its log line is the same as for any other unparsable target.
- A deploy's stop no longer runs to its deadline because of a stray half-open connection. `api-smoke` checks this on the image: a stop with half a head open must take under 3 s and exit 0.
- `apps/api/tests/main.test.ts` starts the entry point as a process. A start-up step that needs a database (BE-02) must give that test what it needs, or the test stops at that step.
- FND-07b should set `[http_service.concurrency]` with `type = "connections"` and a `hard_limit` well below 1,000. Its staging run should confirm the 60 s proxy idle timeout against 65 s by showing no proxy 502s over an hour of light traffic. If Fly's timeout turns out longer, this value moves above it.
