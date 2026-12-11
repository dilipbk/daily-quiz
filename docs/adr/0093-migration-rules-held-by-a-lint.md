# 0093. Migrations are expand, then contract, and a lint holds the rules

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-10 |
| **Ticket** | `BE-02` |
| **Requirements** | Roadmap §7 (Data, queries and concurrency; Availability and recovery); ADRs 0052, 0080, 0092 |

## Context

Roadmap §7 says migrations are expand, migrate, contract, with indexes built concurrently. ADR 0052 deploys without downtime on two machines, so for a while after every release the old code runs against the new schema. ADR 0080 runs migrations with node-pg-migrate under `checkOrder`, in one transaction per run unless a migration opts out. Nothing so far says what a reviewer must refuse.

Checked on 2026-12-10: node-pg-migrate 9.0.0 orders files by their numeric prefix and reads a 17-digit prefix as a UTC time (its `dist/bundle/index.js`). With `checkOrder`, a file that sorts before one already applied stops the run. squawk (`squawk-cli` 2.75.0) is a linter for Postgres migrations with its own parser; its binary is a per-platform optional dependency with no install script; it reads SQL on stdin, can assume a surrounding transaction, and then allows a plain `CREATE INDEX` on a table created earlier in the same file.

## Decision

A migration follows six rules. A test in `pnpm verify` checks each on the `-- Up Migration` section of every file in `apps/api/migrations`, and each rule has a breaking fixture that the test must refuse.

1. **Expand, then contract.** A release only adds. Dropping or renaming a column or a table, changing a column's type, and adding `NOT NULL` to an existing column are *contract steps*: they wait until no running code reads the old shape. A contract step carries `-- squawk-ignore <rule>` on the line directly above it, which is the only place squawk honours one, and above that line `-- contract: last reader gone in <release or pull request>`. An ignore of any other rule carries `-- reason: <why>` the same way. An ignore that names no rule, and a file-level ignore outside the library's own SQL, are refused. Four more kinds of statement are contract steps by our own rule and need the same `-- contract:` note directly above them: `DROP SCHEMA`, `TRUNCATE`, `REVOKE` and `ALTER COLUMN … DROP DEFAULT`. A `REVOKE` wants the note even on a table its own file creates, where no reader has existed: the note then says so. Four are refused outright, with no note that lets them through: a `DO` block (its body is hidden from every rule), `ALTER DEFAULT PRIVILEGES`, `OWNER TO`, and a `GRANT` of `CREATE` or `ALL` on a schema or a database (ADR 0092, decisions 3 and 4).
2. **An index on an existing table is built concurrently,** alone in a `.ts` migration that calls `pgm.noTransaction()` and starts with `DROP INDEX CONCURRENTLY IF EXISTS` (ADR 0080). A plain `CREATE INDEX` is allowed only on a table created in the same file. A unique constraint on an existing table is added from an index built that way (`ADD CONSTRAINT … UNIQUE USING INDEX`). An index is dropped concurrently too. A `.ts` migration holds that one export and nothing else, read with its comments stripped.
3. **A constraint on an existing table is added `NOT VALID`** and validated in a later statement. A new column is nullable or has a constant default.
4. **A migration sets `lock_timeout` first** (5 s). It then fails fast instead of waiting behind a long transaction with every request waiting behind it.
5. **Every constraint and index is named in the migration** (ADR 0092, decision 5).
6. **A merged file is never edited, and a new file sorts after every file on `main`.** File names take node-pg-migrate's UTC prefix, `YYYYMMDDHHMMSSmmm_<slug>`. A branch renames its new files to the current time when it rebases before merging. The test compares the branch's files with `origin/main`'s. On a push to `main` it compares with the commit before the push instead, so a merge that slipped an older file in turns `main` red. The gate before that is the merge script (ADR 0101): a pull request is merged only when it is 0 commits behind `main`, so its last run saw every file on `main`.
7. **A migration is a `.sql` or a `.ts` file.** node-pg-migrate would also run `.js`, `.cjs`, `.mjs`, `.cts` and `.mts`; the lint refuses any such file in the directory, whatever it holds.

**How they are checked.** squawk, pinned exactly and installed for development only, checks rules 1 to 4 with `assume_in_transaction` and `pg_version` 18. Our own checks hold rules 5 to 7, the contract note, the statements rule 1 refuses or wants a note on, and the shape of a `.ts` migration. A statement squawk cannot parse takes an ignore comment with its reason; the rule is not dropped.

**The library's own SQL is exempt.** pg-boss's install plan (ADR 0092) is the library's text: its file carries a file-level ignore and a `-- vendor:` line that names the pinned version, at its top, and the lint lists the file by name. squawk and rule 5 do not apply to it; every other check does. A marker on a file the lint does not list is refused.

## Alternatives considered

| Alternative | Why not |
|---|---|
| Review alone | These are the rules a tired reviewer misses, and the cost of a miss is a locked table or a release that cannot roll back. |
| Checks of our own over the SQL text for every rule | A parser for Postgres's grammar that nobody else uses. squawk exists, is maintained and is used widely for exactly this. |
| Sequence numbers (`0001_`, `0002_`) for file names | Two branches take the same number, as two took the same ADR number twice. |
| Let `migrate` run out of order (`checkOrder: false`) | A file could then be applied on staging in an order production never sees. |
| Down migrations as the way back | Production is rolled back by deploying the previous image against the expanded schema, which rule 1 keeps compatible. A `-- Down Migration` section is kept for local work. |

## Consequences

- A change that renames a column takes three pull requests: add and write both, move the readers, drop. That is the price of deploying without downtime.
- **What the lint cannot prove.** It reads the text of a migration's Up section, so it holds the rules above and no more. A reviewer still has to look for:
  - old code on the new schema: that the previous release's code runs against it. A check that runs `main`'s database tests against the branch's migrations is proposed for the ticket that writes the first contract step;
  - the body of a function or procedure, and a call to one: as hidden as a `DO` block's body was;
  - other drops and renames that break the previous release: views, functions, types, sequences, triggers, policies, constraints (`DROP CONSTRAINT`), `DROP OWNED`, and a rename of anything but a column or a table;
  - a change of meaning without a drop: `DROP IDENTITY`, a default dropped on a view or a foreign table, `SET DEFAULT`, `SET SCHEMA`, `CREATE OR REPLACE` with new behaviour, a new rule, trigger or policy, row-level security switched on;
  - data changes: `UPDATE`, `DELETE`, `MERGE`, `COPY`;
  - blocking statements beyond rules 2 and 4: `LOCK TABLE`, `VACUUM FULL`, `CLUSTER`, `REINDEX` or `REFRESH MATERIALIZED VIEW` without `CONCURRENTLY`, `SET LOGGED` or `UNLOGGED`, a stored generated column;
  - rights and roles beyond the four refused shapes: a role granted to a role, `TRUNCATE`, `TRIGGER` or `REFERENCES` granted on a table, `ON ALL TABLES IN SCHEMA`, `CREATE`, `ALTER` or `DROP ROLE`, and a privilege written as a quoted identifier (`GRANT "create" ON SCHEMA`), which the refused shapes read past (the PM's review, 2026-12-11). The role check at start, the roles tests and the data map catch several of these later (ADR 0092), but not at lint time;
  - anything in a Down section, and anything in a listed vendor file.
- A branch that sat for a day renames its migration files before it merges. The lint says so when it must; nobody has to remember.
- squawk does not see inside a `.ts` migration, so our own check limits one to a single concurrent index.
- squawk and its 16 to 25 MB binary are development-only and must not reach the image; the smoke checks the production install for it (ADR 0090).
- Revisit when node-pg-migrate 10 is stable (`-- noTransaction` in `.sql`, ADR 0080), which would let squawk read concurrent-index migrations too.
