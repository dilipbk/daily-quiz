# 0098. Database tests share a container, not a database, and every handler has a query budget

| | |
|---|---|
| **Status** | Proposed |
| **Date** | 2026-12-10 |
| **Ticket** | `BE-02` |
| **Requirements** | Spec §21.1; roadmap §3.1 (Tests, API), §7 (Data, queries and concurrency); ADRs 0002, 0054, 0065, 0080, 0092 |

## Context

ADR 0065 runs API tests on Vitest against a real Postgres started by Testcontainers, and leaves two things to BE-02: how tests share a container without sharing data, and the helper that counts queries. ADR 0054 expects that helper to assert each endpoint's budget, and roadmap §7 wants an N+1 to fail CI. The 26 API test files written before the database need no Docker.

Checked on 2026-12-10: `testcontainers` and `@testcontainers/postgresql` 12.2.2 accept an image named by tag and digest; six parallel `CREATE DATABASE … TEMPLATE` from one template succeed on Postgres 18.7 when no session is connected to it, each in about 50 ms; table grants are copied with the template; Vitest 5.1 passes values from `globalSetup` to tests with `provide` and `inject`, and the root key is `test.projects`. The Postgres 18 image exits if anything is mounted at `/var/lib/postgresql/data`.

## Decision

1. **Two Vitest projects.** `unit` is every test that needs no database, as before. `api-db` is `apps/api/tests/**/*.db.test.ts`. `pnpm verify` runs both, so it needs Docker running. Without Docker the run fails with one line that says why; it does not skip.
2. **One container per run, one migrated template.** Global setup starts the Postgres image that `compose.yaml` pins (a test fails if the two differ), with its data on tmpfs. It runs `bootstrap.sql`, creates `app_template` owned by a role that is not a superuser, and applies the real migrations through the real `runMigrate`.
3. **One database per test file.** `useTestDatabase()` clones the template before a file's tests and drops the clone after them. Files run in parallel and share nothing. Tests inside a file run in order and share that file's database.
4. **Tests connect as `app_api`,** the role production uses (ADR 0092). The owner's connection is for reading the catalog and for negative controls.
5. **The counter counts round trips.** `countQueries` records every statement sent on the test database's pools while a callback runs: its text with placeholders, never a value. `BEGIN` and `COMMIT` count. `expectQueryBudget(db, max, run)` fails over `max` and lists the statements in order.
6. **Every handler has a budget.** An endpoint's budget is for one request through the whole pipeline, the limiter's statement included. One test holds the budgets by registry name and fails when a handler has none. The limiter's sweep is outside it: it starts after the hit has answered, at most once a minute per process, and is not awaited by the request (ADR 0094, decision 6); the budget tests sweep first so that it cannot land in a count. The harness's pools carry the main pool's session settings (UTC, the statement and idle-in-transaction timeouts), so a test runs in the session production has; a test that needs a longer statement makes its own pool and says why.
7. **Plans are asserted, not pasted.** `explainOf` returns `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)` and `expectIndexUsed` checks it, for §7's rule on tables past 100,000 rows.
8. **`inParallel(n, run)`** starts every call before any is awaited. It is what a parallel-duplicates test uses.

## Alternatives considered

| Alternative | Why not |
|---|---|
| A transaction per test, rolled back | A parallel-duplicates test needs several connections that really commit. |
| A schema per test file in one database | Roles, grants and extensions belong to a database, so the privileges tests would not see what production sees. |
| Truncate every table between tests | Slower as tables grow, and files could not run in parallel. |
| A container per test file | Seconds per file instead of milliseconds. |
| Skip database tests when Docker is absent | A guard that is skipped proves nothing, and nobody reads a skip count. |
| Count queries in Drizzle's logger | It misses anything sent on the pool directly, such as pg-boss inside a business transaction. |
| Leave `BEGIN` and `COMMIT` out of the count | A second rule to explain, and they are round trips like any other. |
| Migrate as the container's superuser | Neon gives us an owner that is not one, and a migration that needs more would fail there first. |

## Consequences

- Every run proves that the migrations apply from nothing, as a role that is not a superuser.
- A missing grant fails a test, not staging.
- `pnpm verify` is slower by the container's start and needs Docker on every machine that runs it, the designers' included (ADR 0065 said so). CI's `verify` job gets 15 minutes.
- A test that needs a second database, or one migrated differently, asks the harness for it; it does not reach the template.
- A run that is killed leaves its container to Testcontainers' reaper, which removes it about 10 seconds after the run's connection closes.
- A new handler without a budget fails the build, so the budget is written when the handler is.
- Revisit if the `api-db` project passes a few minutes: the first step is more workers, the second a container per shard.
