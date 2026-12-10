# 0097. The migrate command's output names a failure by its SQLSTATE and migration, never by a message

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-10 |
| **Ticket** | `BE-20` (issue 122), from BE-08's report |
| **Requirements** | PRIV-08; roadmap §7 (Security and privacy); ADRs 0080, 0087 |

## Context

`migrate` printed `migrate failed: <message>`, the driver's message with only the password taken out. BE-02 adds the first data migrations, and their errors quote rows: a cast that fails prints `invalid input syntax for type uuid: "<value>"`, and a unique violation's detail prints the key. Roadmap §7 says personal data is never written to logs. ADR 0087 already withholds messages from crash output and from Sentry; this line was the one place left that printed one.

node-pg-migrate 9.0.0's own output was read in its source (`dist/bundle/index.js`). With a client we pass it, it writes through the logger we give it:

- `info`: `> Migrating files:`, `> - <name>`, `### MIGRATION <name> (UP) ###`, `No migrations to run!`. Fixed text and migration names.
- `warn`: `> Rolling back attempted migration ...` and two fixed `#> WARNING` lines; also the raw message of an error from releasing the lock.
- `error`: on every failed query, `Error executing:`, the statement and the driver's message. This is the same leak, printed before our line.
- `debug`: every statement of a migration, only with `verbose`.

## Decision

1. **The failure line carries no message.** It is `migrate failed: <what> <where> (<objects>; message withheld)`, written by `failureLine` in `apps/api/src/migrate-output.ts`.
   - *What* is the error's SQLSTATE when it is a pg `DatabaseError`, an error the server sent, whose `code` has five characters from 0–9 and A–Z. A Node code such as `EPIPE` has that shape too, so the error's class decides. Otherwise it is the error's name, as BE-08's crash output shows it (an identifier of at most 64 characters, `CODE_NAME`), followed by a Node error code such as `ECONNREFUSED`.
   - *Where* is `in migration <name>`, `before any migration ran`, or `at commit, after migration <name>`. A commit fails on a deferred constraint, either at the run's last commit or at the `COMMIT;` that node-pg-migrate sends before a migration calling `pgm.noTransaction()`.
   - *Objects* are the error's `table`, `column` and `constraint` when each is a plain unquoted identifier. A quoted name could hold anything, so it is left out.
   - Never the message, the detail, the hint or the context (`where`), which is where Postgres quotes values.
   - node-pg-migrate's three refusals are recognised by their text and rewritten, never printed:
     - the lock refusal becomes `another run holds the migration lock`;
     - the order check becomes `migration <a> has not run but sorts before <b>, which has`, with both names matched as file names;
     - a load failure becomes `the migration files could not be loaded`, because the loader's message quotes whatever it caught;
     - a failure to check or create the history table becomes `the migrations table could not be checked or created`. node-pg-migrate throws a new Error holding the cause's stack, with no `code` and no `cause`, so its SQLSTATE can't be recovered.
2. **node-pg-migrate's output passes through an allow-list.** A line passes when it matches one of the fixed shapes above, with a migration name of word characters, dots and hyphens. Any other line is replaced with `migrate: a line of node-pg-migrate output was withheld (<level>)`, so an operator still sees that something was said. `verbose` is set to false.
3. **The migration is found from what node-pg-migrate did, not from its last log line.** `### MIGRATION <name>` is written after a migration's `up` function has run. A query inside a TypeScript migration's `up` therefore fails before its own line, under the previous migration's. Instead, the run's list comes from its `> - <name>` lines, and a migration is done once its history row is written, the last statement of each. node-pg-migrate is given the client behind a wrapper that reports each statement that succeeds or fails. The migration a failure stopped in is the first on the list that is not done. A failed `COMMIT` or `COMMIT;` puts the failure on the commit instead, after the last migration recorded.
4. **Exit codes are unchanged:** 0, 1, 143 and 130, as ADR 0080 says.

## Alternatives considered

| Option | Why not |
|---|---|
| Redact quoted values from the message (`"…"`, `(…)=(…)`) | A message's shape belongs to Postgres and its locale. One missed shape prints a row, and the test can't enumerate them. |
| Print the message for an allow-list of SQLSTATEs (syntax errors, missing tables) | Even a 42601 message quotes the statement, and a data migration's statement can hold a literal. An operator has the SQLSTATE, the migration and the file; the message adds little. |
| Name the migration from the last `### MIGRATION` line | Wrong for a TypeScript migration that queries in `up`, the shape a data migration may take. It also puts a commit-time failure on the last migration. |
| Silence node-pg-migrate entirely | Its progress lines are fixed text, and the smoke and operators use them, for example to see that a run rolled back. |
| Withhold the migration's name too | It is a file name in this repository and holds no data. Without it the line says almost nothing. |

## Consequences

- An operator reads the SQLSTATE and the migration and reproduces the failure on a copy, as the line no longer says which value failed. That is the price of §7, as it is for crash output (ADR 0087).
- The attribution and the allow-list depend on node-pg-migrate 9's text: its `> - <name>` line, its history-row `INSERT` and its fixed lines. An upgrade that changes them fails `migrate.test.ts`, which runs the real runner with a fake client, and the `api-smoke` steps that read the line. It can't print a message, because nothing reaches the output except the fixed shapes and our own line.
- `migrate.test.ts` fails migrations with a Postgres error whose message, detail, hint and context hold a marker. The `api-smoke` check fails a real cast on a real row in Postgres. Neither output holds the marker.
- `runMigrate` takes an optional `newClient`, so tests can give it a fake client. Production uses pg's `Client`.
- Known limit: a failure while checking or creating the history table prints no SQLSTATE, for the reason in decision 1. It happens before any migration runs, on a role or schema problem that `psql` with the same role reproduces.
- The old password redaction is gone: nothing printed comes from a message or from the connection string.

## Sources

- node-pg-migrate 9.0.0, `dist/bundle/index.js`: `db()` (the `Error executing` log), `runner()`, `getLogger()`, `Migration._getMarkAsRun` and `_apply`. Read on 2026-12-10.
- PostgreSQL 18 manual, Appendix A, "PostgreSQL Error Codes", and section 55.8, "Error and Notice Message Fields" (`table`, `column`, `constraint`, `where`, `detail`).
