# 0092. Schema v1 is the shared foundation, under two roles and a data map

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-10 |
| **Ticket** | `BE-02` |
| **Requirements** | Spec §19.5, PRIV-08; roadmap §7 (Data, queries and concurrency; Security and privacy); ADRs 0024, 0053, 0054, 0055, 0057, 0080, 0091 |

## Context

BE-02's row asks for "schema v1" and cites spec §19.5, which lists some thirty entities. ADR 0024 calls the contract v0: BE-03 confirms or replaces the guest credential, BE-05 finalises dailies and sessions after G1, and BE-04 decides how content is versioned. Roadmap §7 wants an application role that cannot alter the schema, personal data confined to identity and device tables, and append-only ledgers with unique natural keys. ADR 0055 leaves pg-boss's schema to BE-02, because the application's role cannot create it.

Checked on Postgres 18.7 on 2026-12-10: `uuidv7()` is in core; a database owner that is not a superuser can install `pg_trgm` and `unaccent` (which ADR 0053 asked BE-02 to confirm) and create a schema; a role with table grants alone is refused every DDL statement with SQLSTATE `42501`; table grants survive `CREATE DATABASE … TEMPLATE`. On Neon, a role made in the console, API or CLI is given `neon_superuser`, and a role made with SQL is not (neon.com/docs/manage/roles).

## Decision

1. **What v1 holds.** `players` (an id and a creation time: the row all game data keys to and every write path locks), `rate_limit_windows` (ADR 0094) and pg-boss's schema. Every other table of §19.5 arrives with the ticket that builds its write path. `docs/plans/BE-02.md` D1 names the owning ticket of each MVP entity.
2. **Two roles, made outside migrations.** `app_runtime` (no login) holds every grant; `app_api` (login, a member of it) is what `DATABASE_URL` connects as. The migration role is the database's owner and is what `MIGRATION_DATABASE_URL` connects as (ADR 0080). `apps/api/db/bootstrap.sql` creates the two roles once per cluster, sets no password, and on Neon is run as SQL, never through the console. Migrations only `GRANT`.
3. **Grants are explicit, per table, in the migration that creates the table.** There are no default privileges. A ledger gets `SELECT` and `INSERT` and nothing else.
4. **The API checks its own role at start** and refuses to run when the login or the role it acts as (`session_user` or `current_user`, since `RESET ROLE` moves between them), itself or through any membership (inherited or not), is a superuser, has `CREATEROLE`, `CREATEDB` or `BYPASSRLS`, holds `CREATE` on the database or a schema, owns a schema, a relation, a function or a type, or holds `TRUNCATE`, `TRIGGER` or `REFERENCES` on a table. `DATABASE_URL` is refused when it carries session parameters (`options`, a timeout, an application name), which would replace the pools' own settings and are a second way to set a role. A database that does not answer, or answers that it is starting, shutting down or out of connections (SQLSTATE classes `57P` and `53`), does not stop the API: `/health` stays independent of the database (ADR 0079). Any other failure at start stops it, a refused password included. When the check could not be made, it is made again every 30 seconds until it answers, and a refusal found then ends the process through the same graceful stop a signal uses. Until that first answer the API serves unchecked; BE-03, which adds the first real queries, hands out the main pool only after it.
5. **Conventions.** Plural `snake_case` tables. Keys are `uuid` from `uuidv7()`, sent to clients as text. Times are `timestamptz`; a local day is a `date`. A fixed set of values is `text` with a named `CHECK`, never a Postgres enum. A snapshot is `jsonb`. Every game table's `player_id uuid NOT NULL` references `players (id)`, never the auth library's user (ADR 0057). Every constraint and index is named in its migration: `<table>_pkey`, `<table>_<columns>_key`, `<table>_<column>_fkey`, `<table>_<rule>_check`, `<table>_<columns>_idx`. No identifier is built from input, and no function of ours raises an error with its object-name fields set from data (ADR 0099 relies on both). These are rules for our own tables: pg-boss's schema is the library's text, enum and all (decision 7). A statement the builder cannot write (a catalog check, the advisory lock, a set-based seed) is written with Drizzle's `sql` template or, inside `src/db`, sent on the connection directly; ADR 0054's rule is against the relational query API, not against SQL.
6. **Every table has an entry in the data map,** written in its module's `tables.ts` (ADR 0091): its area (`identity`, `device`, `game`, `content`, `ops`), its kind (`state`, `ledger`, `ephemeral`), its grants, each column's class (`personal`, `player_ref`, `none`), and what account deletion does to its rows. `checkDataMap` compares the map with the migrated database, and a test fails on any finding:
   - a table or column with no entry, or an entry with none;
   - a `personal` column outside an `identity` or `device` table;
   - a column whose name or type suggests personal data and is not classed `personal`, without a written reason. A domain is read as its base type;
   - a column that may hold anything (`json`, `jsonb`, `hstore`, `xml`, a composite type) outside an `identity` or `device` table, without a written reason that says what it holds;
   - a `player_ref` column that is not a `uuid` referencing `players (id)`;

   **One exception, accepted by the owner, 2026-12-11.** `rate_limit_windows.key_hash` is pseudonymised personal data: a keyed hash of a client address or a player id, and we hold the key. It sits in an ops table, outside roadmap §7's rule that personal data sits only in identity and device tables, as a deliberate exception (ADR 0086, decision 5; ADR 0094). The data map classes the column as pseudonymised and lets it pass only through a named list of exceptions that holds this one entry; a test pins the list, so a second exception needs an ADR and the owner's acceptance. The exception stands on three conditions:
   - the database never holds the key (`RATE_LIMIT_HASH_KEY` lives in the platform's secret store), and the hash takes the window's start as well as the caller, so one caller's rows cannot be linked across windows by anyone who holds only the database;
   - rows are short-lived: the sweep rides on traffic (ADR 0094), and while the API is idle the last minute's rows stay only until Neon scales the compute to zero, which empties an unlogged table (ADR 0094, Context). No timer wakes the database for it (ADR 0094, ADR 0104);
   - rows are excluded from dumps. An unlogged table's rows are still copied by `pg_dump` unless it is told otherwise.

   **Ruling of 2026-12-12 (BE-23).** The second and third conditions are met without a scheduled job. The owner dropped the pg-boss schedule the first draft of BE-23 carried: pg-boss polling would keep Neon's compute awake, against ADR 0094's "no timer" and ADR 0104's free tiers, and running jobs in the API process departs from ADR 0051. The second is met by the traffic sweep and by scale to zero. The third is met by `pnpm --filter @repo/api db:dump`, which is `pg_dump` with `--exclude-table-data=rate_limit_windows` always added, and by the smoke's `pg_dump`, which uses it. Any later backup job runs that command or passes the flag. FND-07b proves on staging that scale to zero empties the table before it sets `RATE_LIMIT_HASH_KEY` there. Whoever writes the privacy policy and the stores' data forms (PRIV-05) counts this column as personal data.
   - any column for a contact list or a precise location, in any table (PRIV-08);
   - grants that differ from the entry; a ledger that can be updated or deleted, or has no unique key besides its primary key.
7. **pg-boss's schema is a migration,** holding the install plan that pg-boss 12.41.0 prints (`getConstructionPlans`) without its own `BEGIN` and `COMMIT`. pg-boss is pinned exactly and started with `migrate: false` and `createSchema: false`; a test compares the file with the pinned version's plan. Partitioned queues, queue statistics and its own reindexing need ownership and are not used. The plan sets its own `lock_timeout` of 30 s, after ours. The application's grants are cut to what the library's statements need with these options, table by table: pgboss.io names only the column grant on `version` and the rule for `bam`, so the rest is derived from the library's SQL and proven by running as `app_api`; the grants on `schedule` and `instance` serve timers no test waits for and rest on the source alone. No schedule is stored: the limiter's sweep rides on traffic (decision 6, ADR 0094), so `app_runtime` has no `INSERT` on `schedule`, and the first ticket that schedules a job adds that grant in its own migration. The data map lists pg-boss's tables by name with those grants, so a table added to that schema by hand is a finding. The gate does not read that schema's columns, `job.data` included: a job's payload carries ids only (CS-36), and each job ticket's review holds it to that.
8. **A command locks its player by id, not by row.** `lockPlayer` takes a transaction-level advisory lock on a key made from the player's id (`pg_advisory_xact_lock(hashtextextended('player:' || id::uuid::text, 0))`, so every spelling of one id takes one lock and a malformed id fails before any lock is taken), then checks in a second statement that the player exists. Postgres needs an `UPDATE` privilege on a column for `SELECT … FOR UPDATE`, and the application holds none on `players`. Roadmap §4.3 and §7 say "lock the player row"; this keeps what they ask for, one command at a time per player and the lock taken first, by other means.
9. **Drizzle definitions follow the migrations.** A test compares every `tables.ts` with the migrated schema in both directions. `drizzle-kit` is not installed (ADR 0080).

## Alternatives considered

| Alternative | Why not |
|---|---|
| Every MVP table of §19.5 now | The shapes are three other tickets' decisions; a table with no write path has no query budget, no parallel-duplicates test and no `EXPLAIN`; and a migration staging has applied is never edited. |
| The first migration creates the roles | It needs `CREATEROLE` on the migration role everywhere, and still leaves the login role's password to someone else. |
| `ALTER DEFAULT PRIVILEGES` grants everything to the application | A ledger would be updatable, and a new table's access would never be read by a reviewer. |
| Revoke `TEMPORARY` from the application | A temporary table is session-local. The right is per database, and a template clone, a branch restore and `pg_dump` each carry it differently. |
| A row lock on `players`, with `UPDATE (id)` granted to make it legal | The application could then rewrite a player's id. A row lock also writes the row on every command, and blocks other transactions' foreign-key checks on that player. |
| A column kept only to be granted, or a `SECURITY DEFINER` function that takes the row lock | A column with no meaning, or a function class the schema has none of yet, to buy what an advisory lock gives for nothing. |
| Postgres enums | A value can be added but not removed, so a contract step would need a new type. |
| Personal data kept in place by naming and review | Nothing fails when a later ticket adds `email` to a game table. |
| Let pg-boss install its own schema at start | The application's role would need `CREATE` on the database (ADR 0055). |

## Consequences

- BE-03 to BE-06 each write the migrations for their own tables, with a data-map entry and grants. BE-03 names the auth library's user table in the map, so a foreign key to it from outside `identity` becomes a finding.
- "Append-only" is a privilege: the application cannot update a ledger even by mistake. A correction is a new row.
- BE-17's deletion job reads `onAccountDeletion` from the same map, so "deletion removes every row of personal data" has one list to work from.
- Every command that changes a player's game data calls `lockPlayer` first, in its own transaction, under Postgres's default `READ COMMITTED`: nothing but that convention serialises them, as with a row lock. Two ids that hash alike would wait for each other, which costs a moment and nothing else. Account deletion (BE-17) takes the same lock before it deletes.
- The application can create a temporary table. That is known and accepted.
- An environment is provisioned once by hand, in the order `apps/api/db/README.md` gives. FND-07b does it for staging, and the owner holds the passwords.
- A pg-boss upgrade is a pull request with a migration (`getMigrationPlans`), and the test that compares the file with the plan fails until it has one.
- Revisit the split of roles when the worker exists: it may want a login of its own. Revisit `uuidv7()` if a table needs keys that do not reveal their creation time to a client.
