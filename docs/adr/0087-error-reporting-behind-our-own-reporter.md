# 0087. Errors go to Sentry through our own reporter, which is never loaded without a DSN; logs are JSON lines without a library

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-02, revised 2026-12-10, accepted 2026-12-10; BE-08's notes accepted 2026-12-10 |
| **Ticket** | `BE-01` |
| **Requirements** | SEC-01; roadmap §3.1 (Observability), §7 (Security and privacy); ADRs 0064, 0066, 0079, 0085 |

## Context

ADR 0066 chose Sentry and structured logs with a request id. Roadmap §7 forbids personal data in logs and analytics. No Sentry project exists yet (FND-04), so the API must run with reporting off, and no key may enter the repository.

Checked on 2026-12-02 against docs.sentry.io and the published source of `@sentry/node` 11.21.0 (experiments on Node 24.17), and again on 2026-12-10 against the npm registry, the changelog for 11.22.0 to 11.24.0 and the installed source of 11.24.0, with every test on Node 26.13.1 (sources at the end):

- `@sentry/node` is the documented package for Hono on Node. `@sentry/hono` is superseded since 11.2.0, and `@sentry/node-core` (the light build) was removed in 11.
- `sendDefaultPii` is gone. Its replacement, `dataCollection`, defaults to sending request headers, cookies, the query string, the client address and **request bodies as they are**.
- `init` registers module hooks that rewrite Hono's source as it loads, with or without a DSN, unless `enableRuntimeChannelInjection` is false. Only not calling `init` is fully inert.
- The default `Dedupe` integration drops an error equal to the previous one. Outgoing requests get trace headers even with tracing off. Unless `traceLifecycle` is `static`, the SDK adds a span-streaming integration of its own.
- Options left out are read from the environment: `tracesSampleRate` from `SENTRY_TRACES_SAMPLE_RATE`, `spotlight` from `SENTRY_SPOTLIGHT` (an integration that posts every envelope to the address it holds), `debug` from `SENTRY_DEBUG`, and the host name from `SENTRY_NAME` or `os.hostname()` unless `includeServerName` is false.
- The unhandled-rejection integration defaults to `warn`, which logs and keeps running a process that Node alone would stop. The uncaught-exception integration does not stop the process when any other `uncaughtException` listener exists, unless told to.
- The SDK skips only the first line of a stack and parses every later line that looks like a frame (`at …`, or a row of dashes) into one, so the later lines of a multi-line message become frames. A thrown value that is not an Error is serialized into `extra`.
- A `flush` or `close` that times out returns on time but leaves a socket that keeps the process alive, and `close` can wait its timeout twice: for events in hand, then for the transport.
- 11.24.0 installs 22 packages and 75 MB, with no install script. 11.21.0 installed 23 packages and 75 MB, 31 MB of it bundler tooling; `dotenv` has gone since. 11.25.0, published on 2026-12-09 at 13:58 UTC, was not yet a day old when the registry was read on 2026-12-10, so pnpm's one-day release-age rule did not admit it.

## Decision

1. **Our own interface.** The app knows `ErrorReporter` (`report`, `close`, `enabled`). `src/observability/sentry.ts` is the only file that imports Sentry. *(2026-12-10, BE-08: it also has `reportCrash`, which `src/observability/crash.ts` calls once for a process crash.)*
2. **Off means not loaded.** With `SENTRY_DSN` unset or empty, `main.ts` never imports that file. With a DSN, `SENTRY_ENVIRONMENT` is required and is `development`, `preview` or `production`.
3. **Unexpected errors only,** reported from the one error handler (ADR 0064) with `captureException` and three tags: request id, endpoint id, method. The one other place is the limiter, which reports a failing rate limit store at most once a minute, tagged with the endpoint id alone (ADR 0086, decision 7). The two process-level integrations report an uncaught exception or an unhandled rejection. Node is never started with `--import`. *(2026-12-10, BE-08: our crash handler reports both instead, with `reportCrash`; see the fourth gap under Consequences.)*
4. **Nothing personal leaves.** `init` is called with:
   - `defaultIntegrations: false`, and an allow-list of two integrations: uncaught exceptions with `exitEvenIfOtherHandlersAreRegistered: true`, so a library's own listener can't keep a crashed process running, and unhandled rejections in `strict` mode, which reports and then exits 1, as Node does without Sentry. Nothing that reads a request is loaded, and no `Dedupe`. *(2026-12-10, BE-08: neither integration is installed any more, so `integrations` is empty; see the fourth gap under Consequences.)*
   - `dataCollection` with all 12 keys off, typed `Required<…>` so that a key a new SDK version adds fails the typecheck until it is turned off too.
   - `enableRuntimeChannelInjection: false` (no module hooks), `tracePropagationTargets: []` (no trace headers) and `traceLifecycle: 'static'` (no span-streaming integration).
   - `tracesSampleRate: 0`, `spotlight: false`, `debug: false` and `includeServerName: false`, so no `SENTRY_` variable can turn on tracing, Spotlight or debug logging, and the host name is never read. The plan said `tracesSampleRate` is never set; left out, `SENTRY_TRACES_SAMPLE_RATE` sets it, and a span that anything started would then be sent. At 0 no span is sent whatever the environment says. Nothing of ours starts one.
5. **`beforeSend` rebuilds every event from an allow-list.** It keeps the event's id, time, platform, level, release, environment and SDK; our three tags; the runtime's name and version; and for each exception its type, its mechanism's type, `handled` and `synthetic`, and its frames. Every exception's message is replaced with `[withheld]`: a message can quote a database row. Everything else is dropped, including the request, the user, the host name, `extra`, breadcrumbs, other tags and contexts, the fingerprint, a message and the modules.
6. **Frames are rebuilt from the error's own stack, or there are none.** The SDK's frames are discarded. When the original is an `Error` whose stack begins with exactly its `Name: message` header (`String(error)`) and holds only V8 frame lines below it, the header is stripped and the rest is parsed with the SDK's own parser; a frame with no line number is dropped. Otherwise the event has no frames: a name or message changed after the stack was written, a custom `prepareStackTrace`, a thrown value that is not an Error. This closes the leak the review found, where the lines of a multi-line message became frames.
7. **Closing is capped by our own timer.** `close` races `Sentry.close` against a timer of the same length, so the 500 ms after the server's stop is a property of our code, not the SDK's.
8. **`@sentry/node` is pinned exactly, at 11.24.0:** the newest 11.x release that pnpm's release-age rule admitted on 2026-12-10. Its last major changed a privacy default, so an upgrade is a reviewed change, and the tests that search the whole envelope for request data, and for a marker put in every dropped field, are its gate.
9. **Logs are one JSON line per request,** written by code of our own: time, level, message, request id, endpoint id, method, status, milliseconds. Never the address, the path as sent, the query string, a header value or an error's message. `/health` is not logged.
10. **Request ids are made by the server** (`req_` and 32 hex characters), returned as `X-Request-Id` and in every problem. An incoming `X-Request-Id` is ignored.

## Alternatives considered

| Alternative | Why not |
|---|---|
| Sentry's documented setup (`--import`, default integrations) | It captures request bodies and addresses by default and rewrites Hono; we report from one handler and need neither. |
| A pnpm override that drops Sentry's bundler tooling (39 MB) | Undocumented, and an override reaches the whole workspace, the mobile app's Sentry included. |
| A client built on `@sentry/core` alone (18 MB), or posting envelopes ourselves | Internal exports, or a stack parser and a wire format of our own to maintain. |
| Sending the error's message | Useful for debugging, but it is the one field we cannot vouch for. Bring it back per error class once BE-02 knows which messages are safe. |
| A deny-list in `beforeSend` (the first build) | Each SDK release can add a field; an allow-list sends only what we chose. |
| Keeping the SDK's frames | The later lines of a multi-line message reach the event as frames. |
| Leaving `tracesSampleRate` unset | An environment variable would then decide whether spans are sent. |
| The default `warn` mode for unhandled rejections | Turning Sentry on would keep running a process that Node stops without it. |
| pino | Sound, and the fallback when log volume or redaction rules ask for it. Today it is a dependency for one line per request. |
| Trusting an incoming request id | A caller would choose what our logs say. |

## Consequences

- Without a message, an event is a name, frames and three tags. The request id leads to the log line; neither holds the detail. That is the price of the rule, and BE-02 is the first ticket that may need more.
- Three failing requests are three events. A noisy failure can fill the quota: the limiter's own store failures are reported at most once a minute, and a fault that any request can set off before the limiter is counted by address, so past the limit its reports stop (ADR 0085, 0086).
- The image grows from 269 MB without the SDK to 327 MB with it, on arm64 (`docker image inspect`, as the API smoke measures it), against the smoke's 400 MB budget: 73 MB is left for BE-02 and BE-03. The budget is the PM's to rule on before BE-03.
- No tracing, no profiling, no Sentry logs. If QA-09 needs traces, that is a new decision: tracing wants `--import` and the module hooks.
- We pass the DSN, the environment and the release ourselves, and set `tracesSampleRate`, `spotlight`, `debug` and `includeServerName`, so `SENTRY_TRACES_SAMPLE_RATE`, `SENTRY_SPOTLIGHT`, `SENTRY_DEBUG` and `SENTRY_NAME` change nothing.
- A DSN is not a secret by Sentry's own account, but none is committed: it would let anyone file events into our project.
- FND-07b sets the two settings per environment and needs a way to send one test event (proposed with it).
- **What the rules still let through:**
  - A message cut after its stack was read, at a line boundary, whose dropped lines all look exactly like V8 frame lines (`    at X (file:1:1)`), still gives those lines as frames: nothing in the stack tells them from real ones. Contrived, but possible.
  - An error inside Sentry's own pipeline, such as in an event processor or while building the envelope, is sent as an internal event that skips `beforeSend`. The error would be the SDK's, not ours, and we register no event processor.
  - Frame file names are absolute paths: `/app/…` in the image, but a home folder on a developer's machine with `SENTRY_DSN` set. A small change to `beforeSend` would make them relative.
  - A crash still prints the error, message included, to stderr, as Node does without Sentry: the SDK's exit path calls `console.error` before `process.exit(1)`. It is not an event, but it is a line that can quote a row. Ticket BE-08 adds a process-level handler of our own that prints only the error's name and frames.

    **Closed on 2026-12-10 by BE-08.** `src/observability/crash.ts` listens for `uncaughtException` and `unhandledRejection` itself, installed by `main.ts` before any command runs, so it covers `api` and `migrate`. On the first crash it prints `uncaught exception: <Name> (message withheld)` (or `unhandled rejection: …`) and the frame lines below V8's header, found by `frameLinesOf` in `src/observability/stack.ts`, the same code that now gives the event its frames. It never prints a message, a `cause`, an AggregateError's `errors`, a thrown value that is not an Error, or a name that is not an identifier of at most 64 characters, since a name can be set from data. Then it reports the crash with `reportCrash`, waits for stderr and the reporter for at most 2 s (the SDK's own `shutdownTimeout`), and exits 1. A start-up failure in `main.ts` prints the same description, under `start-up failed:`; a `ConfigError` still prints its own message, which names a setting and never its value.

    The SDK's two process integrations are gone. Their shared exit path calls `console.error(error)`, and only the uncaught-exception integration has a hook (`onFatalError`) to replace it: in `strict` mode, the rejection integration calls that exit path directly. `reportCrash` calls `captureException` with the hint those integrations passed (level `fatal`, `handled: false`, mechanism `auto.node.onuncaughtexception` or `auto.node.onunhandledrejection`). Sent side by side on SDK 11.24.0, the two events differ only in their id, their time, the caller's own frame, and `sdk.integrations`, which is now empty. Two behaviours change with a DSN set, both to match Node without one. A library's own `uncaughtException` listener can't keep a crashed process running (as `exitEvenIfOtherHandlersAreRegistered` ensured before). A rejection whose reason is named `AbortError` or `AI_NoOutputGeneratedError`, which the SDK's integration ignored by default while the process kept running, now stops the process with exit 1.

    What this still lets through: an error thrown while `main.ts`'s own imports are evaluated, before the handler is installed, is printed by Node in full. Its message comes from code, because nothing has read a row by then. The `migrate` command's own `migrate failed: <message>` line is not a crash and is unchanged.

    **Changed on 2026-12-10 by BE-20 (ADR 0097).** The `migrate failed` line no longer carries a message: it names the SQLSTATE, the migration and the schema objects, and node-pg-migrate's own output passes only where its text is fixed.

    Known limits, from the PM's review of BE-08 (pull request 56), each left to a proposed ticket: Node's `--unhandled-rejections=warn` and `--abort-on-uncaught-exception`, set through `NODE_OPTIONS`, print the message before or instead of the handler (the image sets neither); an error class whose own `toString` cuts its message can let a later message line pass as a frame; and a `process.exit(0)`, such as the stop on SIGTERM, that runs within the 2 s wait ends a crashed process with 0. Removing the two integrations was recorded here, as dated notes, rather than in an ADR of its own, because BE-08 was this ADR's named fourth gap.

    **Closed on 2026-12-12 by BE-22.** All three limits are closed. `main.ts` refuses to start, with exit 1, when `NODE_OPTIONS` or Node's own flags set `--abort-on-uncaught-exception` or `--unhandled-rejections=warn`, the only two flags found on Node 26.13 that print a crash's message past the handler. `frameLinesOf` finds the header as `Error.prototype.toString` gives it, or with the code as Node's own errors write it, and never calls a class's own `toString`. Once a crash is handled, any exit ends with 1. The crash line also gains a code: `, sqlstate <SQLSTATE>` for a database error it is or wraps (`dbErrorFields`, ADR 0099), else `, code <code>` for a code shaped like Node's (`ECONNREFUSED`, `ERR_INVALID_ARG_TYPE`), so a refused port prints `start-up failed: Error, code EADDRINUSE (message withheld)`. A code set from data is let through only when it is uppercase letters, digits and underscores, as with the name rule.

## Sources

Checked on 2026-12-02, SDK 11.21.0; not read again for 11.24.0, whose changelog and installed source were the check:

- Hono guide: `https://docs.sentry.io/platforms/javascript/guides/hono/`
- Node guide and installation methods: `https://docs.sentry.io/platforms/javascript/guides/node/`, `…/guides/node/install/`, `…/guides/node/install/esm-without-import/`
- Migration from 10 to 11 (package changes, data collection, removed APIs): `https://docs.sentry.io/platforms/javascript/guides/node/migration/v10-to-v11/`
- Options (`dsn`, `enabled`, `dataCollection`, `beforeSend`, `tracePropagationTargets`, `enableRuntimeChannelInjection`, `transport`): `https://docs.sentry.io/platforms/javascript/guides/node/configuration/options/`
- APIs (`captureException`, `flush`, `close`): `https://docs.sentry.io/platforms/javascript/guides/node/configuration/apis/`
- Data collected: `https://docs.sentry.io/platforms/javascript/guides/node/data-management/data-collected/`
- What a DSN is: `https://docs.sentry.io/concepts/key-terms/dsn-explainer/`

Checked on 2026-12-10, SDK 11.24.0:

- Publish times: `pnpm view @sentry/node time` (11.24.0 on 2026-12-07 19:41 UTC, 11.25.0 on 2026-12-09 13:58 UTC).
- Changelog for 11.22.0 to 11.24.0: `https://github.com/getsentry/sentry-javascript/blob/develop/CHANGELOG.md`. No change to the options, integrations or APIs used here; relevant items are #26987, #26619 and #26881 (11.22.0), and #26818, #26892 and #27156 (11.24.0).
- The installed source of `@sentry/core` and `@sentry/node` 11.24.0: the module hooks, the span-streaming integration, the unhandled-rejection default, the serialization into `extra`, the stack parser, `flush` and `close`, and the exit path's `console.error`.
