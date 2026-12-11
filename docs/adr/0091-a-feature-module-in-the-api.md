# 0091. A feature module in the API: handlers, a service, queries and tables, behind one index

| | |
|---|---|
| **Status** | Proposed |
| **Date** | 2026-12-10 |
| **Ticket** | `BE-02` |
| **Requirements** | Roadmap §2 rule 6, §4.2, §7 (Architecture and reuse; Data, queries and concurrency; Security and privacy); ADRs 0052, 0054, 0055, 0056, 0072, 0085; CS-3, CS-18, CS-22, CS-23, CS-24 |

## Context

ADR 0085 (decision 10) gives each registry area a folder of handlers, listed in `src/routes.ts`, and stops there. `docs/coding-standards.md` CS-18 to CS-25 say what a route, a query and a transaction must do, and not which file each sits in. BE-02 brings the database, so BE-03 to BE-06 would each have to pick a place for their SQL, their transactions and their calls to the rule packages. Four tickets running in parallel would pick four.

The shape is already decided, piece by piece: one container image and one deployable (ADRs 0051, 0052), one Postgres and no second store (ADR 0056), an API in this monorepo beside the packages it shares with the app (ADR 0072), and one pipeline that every route passes through (ADR 0085). Grading, scoring, streak and XP rules live in `packages/quiz-engine` and `packages/game-rules`, which are pure (CS-1, CS-3).

## Decision

**The API is a modular monolith with pure rule packages: one deployable whose code is split into feature modules that own their tables and talk to each other through one public file each, with every game rule computed by a shared pure package that both the API and the app run.**

1. **One folder per feature module, `apps/api/src/<module>/`.** A module is a registry area (`config`, `identity`, `content`, `dailies`, `sessions`, `progress`) or a noun that several areas share (`players`). It holds up to six files, and only the ones it needs:

   | File | Holds | May import | Never |
   |---|---|---|---|
   | `handlers.ts` | The **route handlers**: one function per registry name, of ADR 0085's `Handler` type. It turns parsed input into one service call and the result into the response body. | Its own `service.ts`; types from `@repo/contracts` and `src/http` | SQL, Drizzle, `pg`, a transaction, a rule, a clock other than `nowMs` |
   | `service.ts` | The **business logic**: one function per command or query the module offers. It calls the rule packages, decides, opens the command's one transaction, and calls queries inside it. It throws `ApiError` with a registry code. | Its own `queries.ts`; `@repo/quiz-engine`, `@repo/game-rules`, `@repo/contracts`; `src/db` (the transaction helper and types); other modules' `index.ts`; `ApiError` | The Drizzle builder, `pg`, Hono, a request or a response |
   | `queries.ts` | The **Drizzle queries**: every statement the module sends, one exported function each. A function takes the executor (the database or an open transaction) first, then its arguments, and returns rows as plain values. Object access filters by `player_id` here (CS-22). | Its own `tables.ts`; `drizzle-orm`; `src/db` types; another module's `tables.ts` for a read-only join | A rule, a decision, `ApiError`, opening or committing a transaction |
   | `tables.ts` | The Drizzle definitions of the tables the module **owns**, and their entries in the data map (ADR 0092). Migrations stay the source of the schema (ADR 0080); a test compares the two. | `drizzle-orm/pg-core`; another module's `tables.ts` for a foreign key | Anything else |
   | `jobs.ts` | The module's pg-boss job handlers (ADR 0055), each a thin caller of the service, as a route handler is. | Its own `service.ts` | What `handlers.ts` may not |
   | `index.ts` | The module's **public surface**: a `create<Module>Module(deps)` factory that returns its handlers (and jobs), and the service functions other modules may call. | The module's own files | Re-exporting `queries.ts` |

2. **The direction is one way: handlers → service → queries → tables.** Nothing imports upward, and a file never skips a layer downward: a handler does not call a query.

3. **Modules meet at `index.ts`.** Code outside a module imports that module's `index.ts` and nothing deeper, with one exception: `tables.ts` may be imported by another module's `tables.ts` (a foreign key) or `queries.ts` (a read-only join). **Only the owning module writes to a table.** A module that needs another's data changed calls a function the owner exports.

4. **One transaction per command, opened by the service that owns the command,** through `inTransaction` (`src/db/client.ts`) and never Drizzle's own `db.transaction` on the pool: in drizzle-orm 0.45.4 that loses the connection when `BEGIN` fails, and `inTransaction` checks the connection out itself and closes one whose statement got no answer. It passes the transaction to its own queries and, when a command spans modules (a completion writes a session and two ledgers), to the functions the other modules export, which take the executor as their first argument. No module opens a second transaction inside it, and nothing awaits a network call inside it (roadmap §7).

5. **Rules are computed in the packages, never in a module.** A service passes plain values to `quiz-engine` or `game-rules` and stores what comes back. A query never encodes a rule: no XP arithmetic or streak logic in SQL.

6. **What is not a feature module keeps its folder:** `src/http` (the pipeline), `src/db` (the pools, the Drizzle client, the transaction and player-lock helpers, database-error fields, the data map's checker), `src/rate-limit`, `src/observability` and `src/jobs` (pg-boss's set-up; a module's own jobs stay in its `jobs.ts`). They are imported by modules and import none, with one exception: `src/db/data-map.ts` imports every module's `tables.ts` to build the merged data map, and a `tables.ts` takes the data map's types from it (ADR 0092).

7. **`src/routes.ts` stays the one list.** It builds each module with its dependencies and merges their handlers into the registry-keyed map that `mountEndpoints` takes (ADR 0085).

8. **Tests follow the module:** `tests/<module>.test.ts` for what needs no database and `tests/<module>.db.test.ts` for what runs on Postgres (ADR 0065). A rule is tested in its package, once.

9. **Lint holds the boundaries** (`eslint.config.js`, `no-restricted-imports` on `apps/api/src`):
   - `drizzle-orm` and `pg` (and `pg/*`) are importable only from `queries.ts`, `tables.ts`, `src/db` and `src/rate-limit`. `src/migrate.ts` and `src/migrate-output.ts` are exempt by name: the migrate command holds its own connection and prints its own failures (ADRs 0080, 0097). Other code takes the `Pool` type from `src/db/pool.ts`.
   - From outside a module, only its `index.ts` is importable. Its `tables.ts` is importable by another module's `queries.ts` or `tables.ts` (decision 3) and by `src/db/data-map.ts`, and by nothing else.
   - `handlers.ts` and `jobs.ts` import neither queries nor tables, and `index.ts` imports no `queries.ts`.
   - `apps/api/seed` and `apps/api/tests` are outside these rules: a seed is the one writer outside a module, and a test reads what it must.
   - A test lints one breaking fixture per rule and expects each to fail (CS-30).
   - **Left to review, not lint:** a service importing its own `tables.ts`; "nothing imports upward"; Hono in a service or `ApiError` in queries; and an import path that climbs out and back in (`../db/../players/queries.ts`), which the patterns match as text.

BE-02 applies the layout to the two modules it touches: `config` (its handler moves out of `routes.ts` into `config/handlers.ts`, behind `config/index.ts`) and `players` (`tables.ts`, `queries.ts`, `service.ts`, `index.ts`; it has no route yet, and its service offers the two functions every write path starts with, `insertPlayer` and `lockPlayer`, which take the caller's transaction).

## Alternatives considered

| Alternative | Why not |
|---|---|
| Layer folders across the app (`handlers/`, `services/`, `repositories/`) | A change to one feature touches every folder, tickets that run in parallel meet in the same folders, and nothing says which code owns a table. |
| Handlers that call Drizzle directly, with no service | The transaction, the lock order and the call to the rule package would sit beside response mapping, and a job that needs the same command would copy it or call a route. |
| A repository class per table with generic `find` and `save` | It hides the joins, locks and `ON CONFLICT` that ADR 0054 wants written out, and a generic `save` makes a query-count budget hard to reason about. |
| Ports and adapters, with an interface in front of every module's queries | Tests run on real Postgres (ADR 0065), so there is no second implementation to stand behind the interface. The one port we keep is `RateLimitStore`, which has two. |
| Each module as a workspace package | A package boundary for code that deploys together adds a `package.json` and a build edge per feature. Lint holds the same line at no cost. |
| Services split out as processes | One team, one database, one image (ADRs 0051, 0052, 0056). A network call between two halves of one transaction breaks roadmap §4.3. |
| A module may write to any table inside the command's transaction | Then no module can promise what its tables hold: a ledger's natural key or a snapshot's immutability would depend on every writer. |

## Consequences

- BE-03 to BE-06 start from a fixed place for each kind of code, and a reviewer can answer "where is the SQL for this route?" without reading the route.
- A read that joins two modules' tables lives in the `queries.ts` of the module that offers it and imports the other's `tables.ts`. That is the one cross-module import below `index.ts`, and it is read-only.
- A small module writes more files than it strictly needs: `config` gains a five-line `handlers.ts`. That is the price of every module looking the same.
- `ApiError` is the one thing a service takes from `src/http`. If a job ever needs to tell a failure apart from a refusal, the error class moves to its own file; the codes stay registry data either way.
- `docs/coding-standards.md` gains one rule (CS-34) that cites this ADR, so `mattpocock-skills:code-review` checks a diff against it.
- Revisit if a module needs a second deployable (live events in V2, ADR 0056), or if cross-module joins become common enough that the read-only exception is the rule.
