# 0087. Errors go to Sentry through our own reporter, which is never loaded without a DSN; logs are JSON lines without a library

| | |
|---|---|
| **Status** | Proposed |
| **Date** | 2026-12-02 |
| **Ticket** | `BE-01` |
| **Requirements** | SEC-01; roadmap §3.1 (Observability), §7 (Security and privacy); ADRs 0064, 0066, 0079 |

## Context

ADR 0066 chose Sentry and structured logs with a request id. Roadmap §7 forbids personal data in logs and analytics. No Sentry project exists yet (FND-04), so the API must run with reporting off, and no key may enter the repository.

Checked on 2026-12-02 against docs.sentry.io and the published source of `@sentry/node` 11.21.0 (experiments on Node 24.17; sources at the end):

- `@sentry/node` is the documented package for Hono on Node. `@sentry/hono` is superseded since 11.2.0, and `@sentry/node-core` (the light build) was removed in 11.
- `sendDefaultPii` is gone. Its replacement, `dataCollection`, defaults to sending request headers, cookies, the query string, the client address and **request bodies as they are**.
- `init` registers module hooks that rewrite Hono's source as it loads, with or without a DSN. Only not calling `init` is inert.
- The default `Dedupe` integration drops an error equal to the previous one. Outgoing requests get trace headers even with tracing off.
- A `flush` or `close` that times out returns on time but leaves a socket that keeps the process alive.
- The install is 23 packages and 75 MB, with no install script; 31 MB of it is bundler tooling.

## Decision

1. **Our own interface.** The app knows `ErrorReporter` (`report`, `close`, `enabled`). `src/observability/sentry.ts` is the only file that imports Sentry.
2. **Off means not loaded.** With `SENTRY_DSN` unset or empty, `main.ts` never imports that file. With a DSN, `SENTRY_ENVIRONMENT` is required and is `development`, `preview` or `production`.
3. **Unexpected errors only,** reported from the one error handler (ADR 0064) with `captureException` and three tags: request id, endpoint id, method. Node is never started with `--import`.
4. **Nothing personal leaves.** Integrations come from an allow-list (uncaught exception, unhandled rejection) with the defaults off; every `dataCollection` key is off; module hooks and trace headers are off. `beforeSend` replaces every error message with `[withheld]` and drops `request`, `user` and `server_name`: a message can quote a database row. The event keeps the error's name and stack.
5. **`@sentry/node` is pinned to an exact version.** Its last major changed a privacy default, so an upgrade is a reviewed change, and the test that searches the whole envelope for request data is its gate.
6. **Logs are one JSON line per request,** written by forty lines of our own: time, level, message, request id, endpoint id, method, status, milliseconds. Never the address, the path as sent, the query string, a header value or an error's message. `/health` is not logged.
7. **Request ids are made by the server** (`req_` and 32 hex characters), returned as `X-Request-Id` and in every problem. An incoming `X-Request-Id` is ignored.

## Alternatives considered

| Alternative | Why not |
|---|---|
| Sentry's documented setup (`--import`, default integrations) | It captures request bodies and addresses by default and rewrites Hono; we report from one handler and need neither. |
| A pnpm override that drops Sentry's bundler tooling (39 MB) | Undocumented, and an override reaches the whole workspace, the mobile app's Sentry included. |
| A client built on `@sentry/core` alone (18 MB), or posting envelopes ourselves | Internal exports, or a stack parser and a wire format of our own to maintain. |
| Sending the error's message | Useful for debugging, but it is the one field we cannot vouch for. Bring it back per error class once BE-02 knows which messages are safe. |
| pino | Sound, and the fallback when log volume or redaction rules ask for it. Today it is a dependency for one line per request. |
| Trusting an incoming request id | A caller would choose what our logs say. |

## Consequences

- Without a message, an event is a name, a stack and three tags. The request id leads to the log line; neither holds the detail. That is the price of the rule, and BE-02 is the first ticket that may need more.
- Three failing requests are three events. A noisy failure can fill the quota; the limiter's own store failures are therefore reported at most once a minute.
- The image grows by about 75 MB. The 400 MB budget is the PM's to rule on before BE-03.
- No tracing, no profiling, no Sentry logs. If QA-09 needs traces, that is a new decision: tracing wants `--import` and the module hooks.
- `SENTRY_TRACES_SAMPLE_RATE` and `SENTRY_DSN` are read by the SDK itself from the environment. We pass the DSN explicitly, and nobody sets the former.
- A DSN is not a secret by Sentry's own account, but none is committed: it would let anyone file events into our project.
- FND-07b sets the two settings per environment and needs a way to send one test event (proposed with it).

## Sources (checked 2026-12-02, SDK 11.21.0)

- Hono guide: `https://docs.sentry.io/platforms/javascript/guides/hono/`
- Node guide and installation methods: `https://docs.sentry.io/platforms/javascript/guides/node/`, `…/guides/node/install/`, `…/guides/node/install/esm-without-import/`
- Migration from 10 to 11 (package changes, data collection, removed APIs): `https://docs.sentry.io/platforms/javascript/guides/node/migration/v10-to-v11/`
- Options (`dsn`, `enabled`, `dataCollection`, `beforeSend`, `tracePropagationTargets`, `enableRuntimeChannelInjection`, `transport`): `https://docs.sentry.io/platforms/javascript/guides/node/configuration/options/`
- APIs (`captureException`, `flush`, `close`): `https://docs.sentry.io/platforms/javascript/guides/node/configuration/apis/`
- Data collected: `https://docs.sentry.io/platforms/javascript/guides/node/data-management/data-collected/`
- What a DSN is: `https://docs.sentry.io/concepts/key-terms/dsn-explainer/`
- Changelog: `https://github.com/getsentry/sentry-javascript/blob/develop/CHANGELOG.md`
