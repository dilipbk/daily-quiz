# 0099. A database error is logged by its SQLSTATE and identifiers, never its text

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-10 |
| **Ticket** | `BE-02` |
| **Amended** | 2026-12-18, BE-24 (issue #182): `databaseTimeoutOf`, beside `dbErrorFields`, compares an error's message with five fixed texts to tell a timeout from a fault, because the allowed fields can't: a statement timeout and any other cancel are both `57014` from one routine, and a lock timeout and `NOWAIT` are both `55P03`. The message is compared, never logged, reported or shown. A text that changes, or a server that answers in another language, makes the timeout a `500` again. |
| **Requirements** | Roadmap §7 (Security and privacy); CS-26, CS-27; ADRs 0054, 0064, 0066, 0087, 0092 |

## Context

Roadmap §7 keeps personal data out of logs and analytics. ADR 0087 therefore withholds every error's message from the log and from Sentry, and says: "Bring it back per error class once BE-02 knows which messages are safe." With a database, the API meets a new kind of error, and an event that is only a name and frames says too little about it.

Read on 2026-12-10:
- `pg` reports a server error as a `DatabaseError` whose fields are the protocol's (pg-protocol 1.16.1): `message`, `severity`, `code`, `detail`, `hint`, `position`, `internalPosition`, `internalQuery`, `where`, `schema`, `table`, `column`, `dataType`, `constraint`, `file`, `line`, `routine`.
- `detail` quotes rows: `Key (email)=(a@b.c) already exists.` `message` quotes values a cast refuses. `where` and `internalQuery` quote statements.
- Drizzle 0.45.4 wraps a failed query in a `DrizzleQueryError` whose message is `Failed query: <sql>` followed by `params: <values>`, with the `pg` error on `cause` and the name `Error`.
- Postgres's protocol documentation says the object-name fields hold names, and warns that a user-defined function may use them in other ways.

## Decision

1. **No database error's message is safe.** None is brought back. This settles ADR 0087's open point.
2. **These fields may be logged and reported:** `code` (as `sqlstate`), `severity`, `schema`, `table`, `column`, `constraint`, `dataType` and `routine`. Each is a fixed code or an identifier that a migration wrote (ADR 0092, decision 5).
3. **These never are:** `message`, `detail`, `hint`, `where`, `internalQuery`, `position`, the query text, its parameters, and the message of any error that wraps a database error.
4. **One function reads a database error.** `dbErrorFields(error)` in `src/db/errors.ts` walks the `cause` chain, at most five deep, and copies the allowed fields. It drops an `sqlstate` that is not five characters of `A` to `Z` and `0` to `9`, and any other field that is not a plain identifier of at most 63 characters. Nothing else in the API reads those fields, except `src/migrate-output.ts`, which prints a failed migration for an operator under ADR 0097's own, narrower rules.
5. **Where they go.** The request's error log line gains them. The error report gains `sqlstate`, `constraint` and `table` as tags, added to the allow-list of ADR 0087's `beforeSend`. The limiter's failure line gains `sqlstate`.
6. **A service may act on a constraint's name:** it maps a unique violation on a known constraint to a registry code. The name itself is never shown to a caller.

## Alternatives considered

| Alternative | Why not |
|---|---|
| Bring back the message for "safe" SQLSTATE classes | Safety is not a property of the class: a `22` (data exception) message quotes the value, and a `23` detail quotes the row. A list of safe classes would be wrong the first time Postgres words a message differently. |
| Scrub the message with patterns | A pattern has to know every way a value can be quoted. An allow-list of fields has to know nothing. |
| Log only the SQLSTATE | `23505` without the constraint does not say which rule was broken, and the constraint's name is ours. |
| Trust the object-name fields without a pattern check | The protocol lets a function put anything there. The check costs a regular expression. |
| Let each module read the error's fields | The rule would then be as strong as its most hurried caller. |

## Consequences

- An error event for a database failure now says which constraint or table, which is usually enough to find the query from the frames.
- A constraint's name is part of what operations read, so it is named with care and never renamed casually (ADR 0093, rule 5).
- No function of ours raises an error with `TABLE`, `COLUMN`, `CONSTRAINT`, `DATATYPE` or `SCHEMA` set from data (ADR 0092). pg-boss's functions raise none that way in 12.41.0.
- A new field in a later `pg` or Postgres version stays out until someone adds it here.
- `docs/coding-standards.md` gains a rule (CS-37) that cites this ADR.
- Revisit if a class of failure cannot be told apart by these fields. The answer is then a named constraint or a narrower catch, not the message.
