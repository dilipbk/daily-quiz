# 0141. Expired auth and staff sessions are deleted at sign-in, not by a scheduled job

| | |
|---|---|
| **Status** | Proposed |
| **Date** | 2026-12-28 |
| **Ticket** | None yet: follows ADR 0140, from the comparison of the two quiz servers, 2026-12-28 |
| **Requirements** | SEC-02; roadmap §7 (Data, queries and concurrency); ADRs 0051, 0092, 0094, 0105, 0106, 0111, 0140 |

> Partly supersedes ADR 0106 and ADR 0111: the consequence in each that expired sessions stay until a sweep exists. ADR 0106's abandoned guests still stay.

## Context

An expired `auth_sessions` row was deleted only when its own token was sent again, and a `staff_sessions` row only at sign-out, a new password or a disabled member. Both tables grew for good.

The brief for this work asked for a pg-boss job. That was a mistake in the brief: nothing in the API starts pg-boss, no worker process exists, and the owner ruled on 2026-12-12 that the API does not start it, because its polling keeps Neon's compute awake (ADR 0105).

Only `POST /auth/guest` adds an auth session, and only `POST /admin/session` a staff session.

## Decision

**A sign-in that adds a session also starts deleting up to 100 expired ones from the same table, and answers without waiting.** A table grows only when a sign-in adds a row, and each sweep deletes far more than that, so a backlog shrinks.

1. **It holds up no sign-in.** The sign-in starts the sweep and does not wait for it. A sweep that fails is a warning in the log, with the error's name and SQLSTATE only.
2. **One sweep runs at a time in each process, for each table.** A sign-in that finds one running starts none. So a slow sweep holds one connection of the pool that sign-ins use, and no more.
3. **Auth sessions expire by the database's clock,** so one machine whose clock runs fast can't end a live session. Better Auth itself reads the machine's clock: a session deleted a moment early costs a device one more call. Staff sessions expire by the app's clock, as their own check reads them.
4. **Two machines may sweep at once.** Each sweep is one `DELETE` of its own, outside the sign-in's transaction. If two pick the same rows, the second waits for the first, then finds them gone.
5. **`auth_sessions` gets an index on `expires_at`.** `staff_sessions` gets none: it holds a few rows for each member of staff.
6. **No grant changes.** Both roles could already delete these rows.

## Alternatives considered

| Alternative | Why not |
|---|---|
| A pg-boss schedule in the API or in a worker | It overturns ADR 0105's ruling, and a worker is a second process to deploy and pay for |
| A timer in the API process | It wakes an idle compute (ADR 0094) |
| `FOR UPDATE SKIP LOCKED`, so two sweeps never wait for each other | Postgres asks for `UPDATE` on the table, which neither role holds. The wait is for one short statement, and no sign-in is behind it |
| Delete inside the sign-in's own statements | A slow or failed sweep would then be a slow or failed sign-in |
| At most one sweep a minute, as the limiter does | One more rule, to save one indexed statement on a call a device makes about once a week |

## Consequences

- A sign-in costs one more statement: 10 for a new guest, 4 for a known one and 12 for staff. The query budgets count it.
- While nobody signs in, expired rows stay. They open nothing, and their number does not grow.
- A backlog goes at 100 rows a sign-in.
- A machine whose clock runs hours fast would end staff sessions early, and those staff sign in again.
- `AppDeps.background` is given each piece of work that no answer waits for. The API ignores it; a test waits on it.
- A stop of the process can cut a sweep short. The next sign-in goes on from there.
- **BE-16:** a new way to sign in that adds an auth session must start the sweep too.
- **Revisit** when a worker exists for other jobs, or when abandoned guests get a sweep.
