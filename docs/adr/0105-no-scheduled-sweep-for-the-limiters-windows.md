# 0105. No scheduled sweep for the limiter's windows: traffic, scale to zero and a dump that leaves them out

| | |
|---|---|
| **Status** | Proposed |
| **Date** | 2026-12-12 |
| **Ticket** | `BE-23` (issue #143) |
| **Requirements** | PRIV-08; ADRs 0051, 0092, 0094, 0104 |

## Context

The owner accepted `rate_limit_windows.key_hash` as pseudonymised personal data in an ops table (ADR 0092, decision 6) on three conditions: the database never holds the key, rows are short-lived, and rows are excluded from dumps. The second and third were not met when BE-02 merged. BE-23 was to meet them with a pg-boss schedule that deletes ended windows, and a dump that leaves the table's rows out.

A schedule needs a process that polls the queue. In the pinned pg-boss 12.41.0 (`dist/types.d.ts`), a queue without `notify` is polled every `pollingIntervalSeconds`, 2 s by default; with `notify`, polling stays on as a backstop every `notifyPollingIntervalSeconds`, 30 s by default, and the listener holds a connection open. The instance also runs a supervisor and a cron monitor on timers of their own (`superviseIntervalSeconds`, `cronMonitorIntervalSeconds`). All of it is database activity with no request behind it. Neon's free plan suspends the compute once 100 CU-hours are spent, which a polling worker passes (ADR 0104). ADR 0094 had already refused a timer for the sweep because it would wake an idle compute. Running the jobs in the API process would also depart from ADR 0051, which gives them a worker process.

On Neon an unlogged table lives on the compute's local disk and is emptied by a restart or a scale to zero (ADR 0094, Context).

## Decision

On 2026-12-12 the owner ruled:

1. **There is no scheduled sweep, and the API does not start pg-boss.** BE-02's traffic sweep (ADR 0094, decision 6) is the only sweep.
2. **While traffic flows,** a key hash is deleted within its window, a minute of grace and a sweep interval of a minute.
3. **When traffic stops,** the bound is Neon emptying the unlogged table when the compute scales to zero. FND-07b proves on staging that it does, before it sets `RATE_LIMIT_HASH_KEY` there. Production's scale-to-zero setting is checked in that ticket too.
4. **Dumps go through `pnpm --filter @repo/api db:dump`,** which is `pg_dump` with `--exclude-table-data=public.rate_limit_windows` always added, first among the arguments and named with its schema, so that neither a `--` nor a session's `search_path` makes it match nothing. The smoke's `pg_dump` uses it. Any backup job built later runs that command or passes the flag, with a `pg_dump` at least as new as the server. Point-in-time recovery holds no rows of the table, because it is unlogged.
5. **Decision 7 of ADR 0092 stands.** `app_runtime` keeps `SELECT` and `UPDATE` on `pgboss.schedule` and gets no `INSERT`: the first ticket that stores a schedule adds it in its own migration.

With these, ADR 0092's second and third conditions are met without a timer.

## Alternatives considered

| Alternative | Why not |
|---|---|
| A pg-boss schedule worked in the API process | pg-boss's polling keeps the compute awake (ADR 0094, ADR 0104), and the API would run jobs ADR 0051 gives to a worker. |
| A worker process with the schedule | It polls too, so it wakes Neon all the same, and it is a second machine to pay for. Revisit it only when a worker exists for other jobs and the sweep can run without waking an idle compute. |
| A timer in the API process | ADR 0094 refused it: it wakes an idle compute every minute. |
| Leave the last minute's rows until traffic returns | That is the state ADR 0092 said did not meet its second condition, and traffic may not return for days; scale to zero is what bounds it. |

## Consequences

- While the API is idle and Neon's compute stays up, the last minute's rows stay in the table until a request or a scale to zero. Nothing but FND-07b's staging proof shows that scale to zero empties it, and this ADR is not Accepted as proven until that ticket reports.
- A backup job that does not use `db:dump` or the flag would copy the table's rows. The wrapper is a convention: nothing enforces it.
- The weekly dump to R2 that roadmap §7 promises needs a ticket that uses `db:dump`.

**Supersedes in part:**
- ADR 0092, decision 6: in the second condition, only the phrase "once the sweep runs on a timer" (the condition, that rows are short-lived, stands), and the paragraph that says the second and third conditions are not met yet and that a scheduled-sweep ticket meets them.
- ADR 0094: the consequence "When the worker exists, the sweep moves to a pg-boss schedule", and the clause that points to "the scheduled sweep that ADR 0092's exception requires". "No timer" stands.

Each of those ADRs carries a note pointing here.
