# 0111. Staff sign in with a handle and a password, and act through a database role of their own

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-13 |
| **Ticket** | `CMS-01` (issue #46), pull request 1 of 2 |
| **Requirements** | ADM-01, SAFE-07, A11Y-10, DLY-08; roadmap §7 (Security and privacy; Data, queries and concurrency); ADRs 0057, 0068, 0082, 0085, 0091, 0092, 0106, 0108; `docs/plans/CMS-01.md` D1, D2, D3, D7 to D10 |

> Partly superseded by ADR 0141 (2026-12-28): the consequence "Expired `staff_sessions` rows stay until a sweep exists". A staff sign-in now deletes them. The rest stands.
>
> Amends ADR 0108: its accepted gap (the application's role could clear `retired_at`) closes, a version may carry `edited_by`, decision 8's "publish is a function with no route" ends, and decision 12's refusal gains a reason. Amends ADR 0092: a second pair of roles. The console itself, its mount and its client are ADR 0112's, in the second pull request.

## Context

CMS-01's done-when says nothing publishes without a named reviewer and every action is in the audit log. ADR 0108 left the publish functions with no route and asked CMS-01 for an admin role, a reviewer taken from the session, a guard on un-retiring and problem codes for a `ContentRefusal`. No sign-in for a person exists: BE-03 built guests only, and BE-16 owns Google and email sign-in and the tables they need.

Checked in the `better-auth` 1.7.30 source (`docs/research/CMS-01-react-admin-and-better-auth.md`): its email and password sign-in needs the `account` table, its admin plugin adds role and ban columns to the user table, and our `auth_users.player_id` is `NOT NULL`, which a member of staff has no value for.

The owner ruled on 2026-12-13: a handle and a password in our own tables until BE-16, with no second factor; a reviewer may approve a version they edited. The PM ruled the same day: the session is a cookie the page cannot read, never a token in browser storage.

## Decision

1. **Staff are their own tables, apart from players.** `staff` holds a handle, a staff role and a password hash; `staff_sessions` holds sessions. A handle is the handle content files already name a drafter and a checker by (ADR 0082), so "the reviewer is not the drafter or the checker" compares like with like. No email is stored. A handle is never deleted or renamed, because a publication names it for good: a leaver is disabled.
2. **Sign-in is `POST /admin/session`, a registry endpoint.**
   - The password is hashed with `node:crypto`'s scrypt (N 2^15, r 8, p 1) and a salt per member. It is 12 to 200 characters.
   - An unknown handle, a disabled member and a wrong password get the same answer, `staff_credentials_invalid`, after the same work.
   - Every call counts against the address: 30 in 10 minutes, in the limiter (ADR 0086).
   - Ten attempts for one handle that did not succeed, in 10 minutes, lock the handle: sign-in then answers `rate_limited` before it looks at the password, right or wrong, until the first of the ten is 10 minutes old. A limit that still let the right password through would not stop guessing at all.
   - An attempt is counted before the password is hashed: one short transaction takes an advisory lock on the handle, counts, and appends a `sign_in_attempt` row to the audit log, then commits. So a burst of parallel guesses is counted in turn, and no transaction is held across the hash. The log is append-only, so nothing is marked afterwards: a success appends `sign_in` with its attempt's time, and the count is attempts less successes. A refusal appends `sign_in_refused` as well, for the record, and so does a try refused because the handle is locked, which is not counted as an attempt. The count starts afresh at the handle's latest `staff_password` row, stamped by the database's clock, so `staff password` lifts a lock.
   - The cost is accepted: someone who guesses can hold a handle locked. Its holder waits, or an admin runs `staff password`, and the address limit slows the guesser (PM rulings, 2026-12-13).
3. **The session is a cookie.** `staff_session` holds 256 random bits; the table holds their SHA-256. The cookie is `HttpOnly`, `SameSite=Strict`, `Path=/admin`, lasts 12 hours and is `Secure` when `ADMIN_ORIGIN` is https, which it must be unless its host is loopback. The session is not refreshed. The answer to sign-in names the member and the expiry, never the token. Sign-out deletes the row and clears the cookie.
4. **A write under `/admin/` must carry `Origin` equal to `ADMIN_ORIGIN`,** the origin the API is reached at. A missing or different one is refused with 403 before the cookie or the body is read. This is the defence against another site's request, beside `SameSite`.
5. **Two kinds of caller never meet.** Each registry is mounted with its own resolver: a staff session is read on an admin endpoint and nowhere else, and a player's bearer token never on one.
6. **Two staff roles.** `reviewer` reads the queue and any version, approves, edits and rejects. `admin` also retires an item and reads the audit log. Every endpoint declares the registry's `admin` access level; the two that need the `admin` staff role check it in the handler. The admin endpoints are a registry of their own, `adminEndpoints` at `@repo/contracts/admin`, so the app's client never carries them.
7. **Staff are made by a command,** `pnpm --filter @repo/api staff add|disable|password`, which asks for a password on the terminal. The first member is made this way too. `disable` and `password` end that member's sessions.
8. **A second pair of database roles.** `app_admin_runtime` holds grants and `app_admin` logs in, through `ADMIN_DATABASE_URL` and a pool of its own, checked at start as the application's role is. Without the variable the admin endpoints answer 404: that is the console's off switch.
   - Only this role may insert a publication, write `retired_at`, or touch the staff tables, the rejections and the audit log.
   - The application's role loses `INSERT` on `content_publications` and `UPDATE (retired_at)` on `content_items`. It still imports.
   - The data map's gate reads the application's role only. An admin-only table's entry lists no grant, and a test holds the admin role's grants as a list.
9. **A named reviewer is a key.** `content_publications.reviewer`, `content_rejections.reviewer` and `content_versions.edited_by` reference `staff (handle)`. The reviewer comes from the session; no request body has a field for one.
10. **Approve is publish.** A decision is made on an item's newest version only: an older one, a rejected one and a retired item are refused. A rejection is a row in `content_rejections` with a reason from a fixed set and an optional note. A fixed file imported again is a new version and re-enters the queue.
11. **An edit is a new version** of a question, stored only if `validateQuestion` still finds the file `ready` (ADR 0082), which is where alt text and transcripts are enforced (A11Y-10). Its editor may approve it. The file's drafter and checker still may not. So an edit must keep the file's drafter and fact-check record as they were, and a retired item takes no edit. An edit names the version it was made from, and is refused with `content_conflict` when that is no longer the newest, so one reviewer's edit never silently replaces another's (SAFE-07). Approving a question checks its check-by date on the day, and refuses one that has come (EG-53). It checks only the date: the file's other rules call any question with an image a draft, and publishing one is built and tested (ADR 0109).
12. **Nothing un-retires.** No code or endpoint clears `retired_at`, and only the admin role may write the column (spec §11.2).
13. **Every action and its audit row commit together.** `admin_audit_log` is appended to and never changed: the admin role holds `SELECT` and `INSERT` on it. Each decision locks the item's row first, so an approve racing a reject or an edit leaves one outcome, and a repeated approve adds no second row. Sign-in, a refused sign-in, sign-out and the staff command are recorded too. Reads are not.
14. **A `ContentRefusal` carries a reason,** answered as `not_found`, `content_conflict` (409), `reviewer_is_author` (409) or `content_refused` (422), with the refusal's own words as the problem's `detail`.

## Alternatives considered

| Alternative | Why not |
|---|---|
| Better Auth's email and password with its admin plugin | It needs BE-16's `account` table, role columns on the players' user table and a nullable `player_id`, and puts staff in the players' personal-data table under an email |
| A bearer token kept in `sessionStorage` | Any script on the page could read it |
| Derive the allowed origin from the request | Behind a proxy the API sees its own address, not the one a browser used |
| One database role with the checks in code | A bug or an injected query in a player's route could then publish |
| A trigger that refuses to clear `retired_at` | A function to maintain against a statement nobody writes |
| A `reviewer` field in the request body | The caller would name the reviewer |
| A mutable status column on a version | Status would rest on every writer's `WHERE` clause; it stays derived (ADR 0108) |
| Extend the data map's gate to the admin role | A second set of grant rules across partitions and library schemas, for eight tables a list covers |

## Consequences

- An environment made before this ticket runs `bootstrap.sql` again before it deploys, and sets `ADMIN_DATABASE_URL` and `ADMIN_ORIGIN` (FND-07b's brief; `apps/api/db/README.md`).
- The seed needs both connection strings: it imports as the application's role and publishes as the admin role, under a member of staff `seed` who has no password.
- A publish costs seven statements, up from three: the lock, a second read and the audit row.
- A password is the only factor. Proposed ticket: Google sign-in with a second factor, after BE-16.
- A dump holds password hashes and session hashes. Neither signs anyone in, but a weak password could be searched for, which is one more reason for the ticket above.
- A sign-in that is checking a password while `staff password` changes it can still start a session with the old one (proposed ticket: compare the hash again as the session is stored).
- Expired `staff_sessions` rows stay until a sweep exists (proposed ticket, with ADR 0106's).
- A 401 from an admin endpoint carries `WWW-Authenticate: Bearer`, as every 401 does, though the session is a cookie.
- **Revisit** when BE-16 ships a provider staff can use, when a second console origin is needed, or when the review team outgrows a command for adding members.
