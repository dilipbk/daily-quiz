# CMS-01 Review queue and question editor: implementation plan

**Ticket:** CMS-01 (roadmap §6, Phase 0; GitHub issue #46) · **Status:** APPROVED by the owner on 2026-12-13, with the rulings below · **Owner:** fullstack engineer · **Size:** L, confirmed: a new app, a new database role, new tables and grants, sign-in, roles and three write paths.

**Spec and references:** ADM-01, SAFE-07, A11Y-10, DLY-08; spec §11.1–11.3, §11.6 · roadmap §3.1 (admin console), §3.3 A7, §4, §7, row CMS-01 · ADRs 0020, 0041, 0068, 0082, 0085, 0090, 0091, 0092, 0101, 0102, 0106 to 0109 · `docs/plans/BE-03.md`, `docs/plans/BE-04.md` · `docs/research/CMS-01-react-admin-and-better-auth.md` · CS-38 to CS-40.

**Branch:** `feat/CMS-01-review-queue`, cut from `main` at `c89cfb1`. **ADR numbers:** 0111 and 0112.

---

## Rulings (2026-12-13)

- **Owner.** D1 yes: a handle and a password in our own tables, no second factor, made by `staff add`; Google sign-in with a second factor replaces it after BE-16 (proposed ticket 1). D3 yes: a reviewer may approve a version they edited. D5 yes: the API serves the console at `/console/*`, the fourth exception to roadmap §7's first line. ADM-01: create-by-import plus edit is enough for the MVP's minimal tool. D7: local compose runs `bootstrap.sql` and sets `ADMIN_DATABASE_URL`; hosted environments get both in FND-07b's brief, and `apps/api/db/README.md` documents them.
- **PM, D6 changed.** No token in `sessionStorage`. Sign-in sets the staff session as a cookie: `HttpOnly`, `SameSite=Strict`, `Path=/admin`, 12 hours, and `Secure` when the API is served over https. The resolver reads it for `/admin/*` paths only, and a state-changing `/admin/*` request must carry an `Origin` equal to the API's own (`ADMIN_ORIGIN`). `POST /admin/session` answers handle, role and expiry, never the token. Sign-out clears the cookie and deletes the row.
- **PM, two pull requests.** PR 1 is §5's steps 1 to 5 with ADR 0111 and the glossary terms, on this branch, "Part of #46". PR 2 (the console, its mount, the Dockerfile, the smoke, ADR 0112, the timing script) follows on `feat/CMS-01-console` and closes #46.
- **Changes during the build of PR 1.** The admin endpoints are a registry of their own, `adminEndpoints`, so the app's client and fake server never carry them. The data map's gate still reads the application role only: an admin-only table's entry lists no grant, and `staff.db.test.ts` holds the admin role's grants. `admin_audit_log` has no `request_id`: a handler is not given one, and the request's log line names the endpoint and the time.

## 1. What gets built, in one paragraph

A `staff` module in `apps/api` (sign-in, two roles, an append-only audit log) and `admin` endpoints in `contracts` that mount BE-04's publish and retire functions behind it, all on a second database role that alone may publish. `apps/admin` is a React Admin console on the stock layout with three screens: a review queue, a review screen (blocks as a player will see them, options, key, explanation, sources, fact-check record; approve, edit or reject from the keyboard) and an audit log. An edit is a new version, checked in the browser and again on the server by `@repo/content-tools`, which is what enforces alt text and transcripts (A11Y-10).

## 2. Decisions

Each is a recommendation with its alternative. **D1, D3, D5 and D7 need the owner**; the rest stand unless the PM objects.

### D1. Staff sign in with a handle and a password, in our own tables (owner)

- `staff` (`handle` primary key, `role`, `password_hash`, `created_at`, `disabled_at`) and `staff_sessions` (`token_hash` primary key, `handle`, `expires_at`). No email is stored: a handle is the same handle content files use for a drafter and a checker (ADR 0082), so BE-04's "a reviewer is never the drafter or checker" rule compares like with like.
- Password: `node:crypto` scrypt with a per-row salt, 12 characters minimum. Session: 256 random bits, stored as its SHA-256, fixed 12 hours, not refreshed; sign-out deletes the row.
- `POST /admin/session` is a registry endpoint (as `POST /auth/guest` is). Limits copy ADR 0106's: every call counts against the address; only a refused password counts against the handle, so nobody can lock a reviewer out by guessing.
- **The first admin, and every later one, is made by a command:** `pnpm --filter @repo/api staff add <handle> --role admin|reviewer`, with `disable` and `password` beside it. The password is read from the terminal, never from an argument. Each run writes an audit row with the actor `cli`. No staff screen in the console.
- Why not Better Auth (ADR 0057)? Checked in the 1.7.30 source: email and password needs the `account` table BE-16 owns, `role` and ban columns on `auth_users`, and a nullable `auth_users.player_id` (a staff member has no player), which every player request reads. Staff would also sit in the players' personal-data table under an email. Our tables keep staff and players apart: a player's token can never be an admin's.
- Alternative: Better Auth's `emailAndPassword` and `admin` plugins now. More schema shared with BE-16, no password code of ours.
- No second factor in this ticket. Proposed ticket 1 replaces the password with Google sign-in once BE-16 has it.

### D2. Two roles; both may publish

| Role | May |
|---|---|
| `reviewer` | Read the queue and any version; approve (which publishes); edit; reject |
| `admin` | All of that; retire an item; read the audit log |

The registry's access level stays `admin` for every endpoint; the two `admin`-role endpoints check the role in their handler, with a test each. Approve and publish are one action: a publication is an approval (ADR 0108), and scheduling is a later, separate step (CMS-02).

### D3. A reviewer who edits may approve their own edit (owner)

A version gains `edited_by`. Publishing still refuses the file's drafter and checker (EG-02). It does not refuse the editor: with one human reviewer, a fixed typo could otherwise never be published. The audit log shows the edit and the approval under the same handle. An edit keeps the file's fact-check record; the server stores it only if the file is still `ready`.
Alternative: the editor may not approve. Needs a second reviewer for every corrected question.

### D4. The editor is the file as YAML, with live checks and a preview

One text editor holding the version's file, re-checked on each change by `readYaml` and `validateQuestion` from `@repo/content-tools` (its pure entry was built for this, ADR 0082). Issues are listed with their paths; Save is disabled while any issue keeps the file below `ready`. This departs from ADR 0068's "editor forms in a map keyed by `QuestionType`": per-type forms with a block editor are a large build with no wireframes (DS-08 draws them later), and authors already write this format. ADR 0112 records the departure.
Alternative: per-type forms now. Proposed ticket 2.

### D5. The API serves the built console at `/console/*` (owner: a fourth exception to §7's first line)

- A Dockerfile stage builds `apps/admin` with Vite; the runtime image gets `apps/admin/dist` only, served by `serveStatic` from `@hono/node-server` (already installed) with `index.html` as the fallback. It is mounted after the middleware, as `/openapi.json` is, with a strict `Content-Security-Policy` (`default-src 'self'`, no inline script).
- Same origin, so no CORS, and `docker compose up` gives the owner the whole tool at `http://127.0.0.1:3000/console`.
- **Image budget (ADR 0090):** static files only, no package enters the production install. Predicted +3 to +6 MB (React Admin with MUI, minified; not measured). The budget stays 397 MB unless CI's measure says otherwise; the report shows the measured size.
- Alternative: a separate static host. Needs CORS, cross-site credentials and an account (FND-07b).

### D6. The console calls the API through the registry, not `hc`

`mountEndpoints` registers routes in a loop, so `hc` would infer no types here (research note, D). A small fetch client in `apps/admin` reads `adminEndpoints` from `@repo/contracts` and parses each response with the endpoint's schema. This amends ADR 0068 and roadmap §3.3 A7 ("`hc` only for the admin console"); ADR 0112 records it. The session is a cookie the page's script cannot read, and an `Origin` check guards every write (the PM's ruling above). `security-review` checks it.

### D7. A second database role, and the application role loses publish and retire (owner runs `bootstrap.sql` again)

- `bootstrap.sql` adds `app_admin_runtime` (no login, holds grants) and `app_admin` (login), as it made the first pair. `ADMIN_DATABASE_URL` connects as it through a second, small pool; `checkApplicationRole` checks it at start too. Without the variable the admin endpoints answer 404, which is this surface's kill switch.
- Grants to `app_admin_runtime`: `SELECT` on the four content tables; `INSERT` on `content_versions`, `content_publications` and `media_assets`; `UPDATE (retired_at)` on `content_items`; the new tables below.
- Revoked from `app_runtime`: `INSERT` on `content_publications` and `UPDATE (retired_at)` on `content_items`. The player-facing role can then neither publish nor retire (DLY-08; ADR 0108's accepted gap closes).
- **Un-retire guard:** no code clears `retired_at`, there is no un-retire endpoint, and only the admin role may write the column. Spec §11.2 says a retired question is never served again, so nothing needs to undo it. No trigger: it would be a function to maintain for a statement nobody writes.
- `content:import` and the seed keep `DATABASE_URL` for importing; the seed's publish step moves to `ADMIN_DATABASE_URL`.

### D8. New tables (all granted to `app_admin_runtime` only)

| Table | Holds | Grants |
|---|---|---|
| `staff` | D1 | `SELECT`, `INSERT`, `UPDATE (password_hash, disabled_at)` |
| `staff_sessions` | D1 | `SELECT`, `INSERT`, `DELETE` |
| `content_rejections` | `(kind, id, version)` primary key, `reviewer`, `reason` (a fixed set), `note`, `rejected_at` | `SELECT`, `INSERT` |
| `admin_audit_log` | `id`, `at`, `actor`, `action` (a fixed set), `kind`, `item_id`, `version`, `detail` jsonb, `request_id` | `SELECT`, `INSERT` |

Also: `content_versions.edited_by` (nullable), and foreign keys from `content_publications.reviewer`, `content_rejections.reviewer` and `content_versions.edited_by` to `staff (handle)`, added `NOT VALID` then validated. "A named reviewer" is then a fact the database holds: a publication cannot name someone who is not staff. A handle is never deleted or renamed; a leaver is disabled. The seed adds a `seed` staff row with no usable password.

Status stays derived (ADR 0108): no publication and no rejection is in review; a rejection is rejected; a fixed file imported again is a new version and re-enters the queue.

### D9. Every action and its audit row commit together

- Approve: rendering and uploads run first, outside any transaction (ADR 0108). Then one transaction locks the item row, refuses a version that is rejected or no longer the newest, inserts the publication with `ON CONFLICT DO NOTHING`, and inserts the audit row only if the publication was inserted. A retry or a second reviewer gets the stored publication and adds no row.
- Reject, edit and retire: the same shape, lock first.
- Audited actions: `sign_in`, `sign_in_refused`, `sign_out`, `approve`, `reject`, `edit`, `retire`, `staff_add`, `staff_disable`, `staff_password`. Reads are not audited. `detail` never holds a password or a token; a test reads every row for them.
- The publish functions take the reviewer from the principal. The request bodies are strict objects with no reviewer field, so one sent is refused as `invalid_request`.

### D10. `ContentRefusal` carries a reason, mapped to problem codes

| Reason | Code | Status |
|---|---|---|
| No such item or version | `not_found` (existing) | 404 |
| Retired, rejected, or superseded by a newer version | `content_conflict` | 409 |
| The reviewer drafted or checked the file | `reviewer_is_author` | 409 |
| Below `ready`, or a block that cannot be rendered | `content_refused` | 422 |
| Wrong handle or password | `staff_credentials_invalid` | 401 |

The refusal's message goes in the problem's `detail` (2,000 characters at most), which the console shows as is.

## 3. Endpoints (`packages/contracts/src/areas/admin.ts`, area `admin`)

| Id | Method and path | Role | Notes |
|---|---|---|---|
| `admin.signIn` | `POST /admin/session` | public | `{ handle, password }` → handle, role, expiry; sets the cookie |
| `admin.whoAmI` | `GET /admin/session` | any | For React Admin's `checkAuth` and `getIdentity` |
| `admin.signOut` | `DELETE /admin/session` | any | 204 |
| `admin.queue` | `GET /admin/review-queue` | any | Cursor on `(created_at, kind, id)`; filters `kind`, `domain`; answers the count left |
| `admin.version` | `GET /admin/content/:kind/:id/versions/:version` | any | The file, its level and issues, math and code as they will be drawn, its publication or rejection, the item's other versions |
| `admin.approve` | `POST …/versions/:version/approve` | any | |
| `admin.reject` | `POST …/versions/:version/reject` | any | `{ reason, note? }` |
| `admin.edit` | `POST /admin/content/:kind/:id/versions` | any | `{ file, baseVersion }`; 200 with the item's newest version and `added`: false when nothing changed; 409 when `baseVersion` is no longer the newest |
| `admin.retire` | `POST /admin/content/:kind/:id/retire` | admin | |
| `admin.auditLog` | `GET /admin/audit-log` | admin | Cursor on `id`; filters `actor`, `action` |

The preview's math and code come from BE-04's renderers on the server, so a reviewer sees the SVG a player will. The console draws an SVG through an `<img>` data address, never as markup. Images: no original can exist before FND-07b's bucket (ADR 0109), so an image block shows its asset id and alt text; audio is refused at publish already.

`Principal`'s admin variant becomes `{ kind: 'admin', handle, role }`. The resolver tries a staff session only for a path under `/admin/`, so a player request costs no extra query.

## 4. Files

**`packages/contracts`:** `src/areas/admin.ts` (new), `endpoint.ts` (area `admin`), `errors.ts` (four codes), `endpoints.ts`, `index.ts`, `fixtures/admin.ts`.

**`apps/api`:**
- `db/bootstrap.sql`, `compose.yaml` (the role's password, `ADMIN_DATABASE_URL`), `.env.example`, `db/README.md`.
- `migrations/<timestamp>_staff-and-review.sql`: D7's grants and revokes, D8's tables, column and keys.
- `src/staff/` (ADR 0091's six): `tables.ts` with data-map entries, `queries.ts`, `service.ts` (sign-in, sessions, `principalOf`, `record`), `handlers.ts`, `index.ts`.
- `src/content/`: `service.ts` (D9's transaction, the newest-version and rejection checks, `rejectVersion`, `editVersion`, the queue and version readers), `queries.ts`, `refusal.ts` (a `reason`), `tables.ts`, `handlers.ts` (new), `index.ts`.
- `src/http/access.ts` (the principal), `src/http/problem.ts` (map a `ContentRefusal`), `src/console.ts` (D5's mount), `src/app.ts`, `src/routes.ts`, `src/env.ts`, `src/main.ts` (second pool and role check).
- `scripts/staff.ts`, `scripts/review-timing.ts`, `seed/content.ts`, `Dockerfile`, `smoke/` (the console answers 200 inside the image).

**`apps/admin` (new):** `package.json`, `vite.config.ts` (a dev proxy to the API), `index.html`, `src/main.tsx`, `src/api.ts` (D6), `src/auth-provider.ts`, `src/data-provider.ts` (React Admin's page number mapped to the cursor of the page before it; `pageInfo.hasNextPage`, no total), `src/messages.ts` (every string, through React Admin's `i18nProvider`, for the lint rule of ADR 0102), `src/review/` (queue, review screen, block preview, YAML editor), `src/audit/`.

**Root:** `vitest.config.js` (an `admin` project on jsdom), `eslint.config.js` if the new paths need it, `README.md` (how to run the console locally).

**New dependencies, checked on npm on 2026-12-13 (research note A):** `react-admin` 5.15.8 (MIT; peers React 18 or 19), `@mui/material`, `@mui/icons-material`, `@emotion/react`, `@emotion/styled`, `react`, `react-dom`, `ra-i18n-polyglot`, `ra-language-english`, and `@vitejs/plugin-react`, `@testing-library/react`, `jsdom` for development. All in `apps/admin` only; `apps/api` gains none. Audit log and role components are Enterprise Edition only, so ours are plain lists. Exact versions are checked again on install.

## 5. Order of work (each step test-first, one commit or a few)

1. `contracts`: the area, endpoints, codes and fixtures; registry and OpenAPI tests.
2. Migration, `bootstrap.sql`, data map; `roles.db.test.ts` and `data-map.db.test.ts` extended.
3. `staff` module and `scripts/staff.ts`; the resolver; sign-in limits.
4. Content: refusal reasons and the problem mapping; D9's approve; reject; edit; retire; the readers.
5. Handlers, wiring, the second pool, the seed.
6. `apps/admin`: client and providers, then the queue, the review screen and its keys, the editor, the audit log.
7. The console mount, Dockerfile stage, smoke, image size.
8. ADRs 0111 and 0112, the glossary terms (staff, reviewer, rejection, audit log) through `domain-modeling`, README.
9. Verify (§7), `security-review`, `code-review`, then the report.

Steps 1 to 5 are the API and step 6 the console. If the PM wants two pull requests, that is the seam.

## 6. Tests

- **Access:** every `admin` endpoint refuses nobody (401), a player's token (401: it is never read on an admin endpoint, ADR 0111 decision 5) and an expired or disabled staff session (401); the two admin-role endpoints refuse a reviewer (403).
- **Named reviewer (DLY-08, SAFE-07):** `app_api` is refused `INSERT` on `content_publications` and `UPDATE (retired_at)` (SQLSTATE 42501); a publication naming a handle not in `staff` is refused by the key; a body carrying `reviewer` is refused; the publication's reviewer is the session's handle; the drafter and the checker are refused.
- **Audit log:** one row for each action in D9, in the same transaction (a forced failure after the publication leaves neither); the role is refused `UPDATE` and `DELETE` on it; no password or token in any row or log line.
- **Parallel duplicates (§7):** two approves of one version give one publication and one audit row; approve against reject gives exactly one outcome; two identical edits add one version; an approve of a version just superseded is refused.
- **Cookie and origin:** sign-in's answer holds no token and sets `HttpOnly; SameSite=Strict; Path=/admin`; a write with no `Origin`, or another site's, is refused before its body is read; a staff cookie on a player's path is nobody's; sign-out clears the cookie and deletes the row.
- **Sign-in:** a wrong password and an unknown handle answer the same and take the same time class; the handle limit counts refusals only; a session dies at 12 hours on the app's clock.
- **A11Y-10:** an edit with an image that has no alt text, or an audio clip with no transcript, is refused by the server (`content_refused`, the issue's path in `detail`); in the console the same file disables Save and lists the issue.
- **Query budgets:** one asserted for each endpoint, in `query-budget.db.test.ts`.
- **Console (jsdom):** the review screen shows prompt, options, the key marked, explanation, sources and the fact-check record; `A`, `E` and `R` act and the next item loads; controls expose role, label and state; the data provider maps pages to cursors.
- **Module boundaries and migration lint:** the existing tests cover the new module and migration.

## 7. How each done-when line and requirement is proven

| Line | Proof |
|---|---|
| A timed review of 20 questions averages under a minute each | `scripts/review-timing.ts <handle>` reads the audit log's last 21 decisions of one reviewer and prints the mean gap. I run 20 seeded questions through the console in Chrome and attach the output, which proves the mechanism (two keys per decision, the next item already loaded). **A person reading real questions is the owner's pass:** the report lists it under "Not done or not verified" with the checklist (`docker compose up`, `content:import`, `staff add`, review 20, run the script). The repository holds 12 example files, so the run needs CT-03's files or the examples imported under more ids |
| Nothing publishes without a named reviewer | §6, "Named reviewer" |
| Every action is in the audit log | §6, "Audit log" |
| ADM-01 | Edit, review, publish, sources, taxonomy labels and versions: the endpoints and screens above. **Create** is `content:import` plus an edit; a blank-form create and a translation workflow are not built (proposed tickets 2 and 3). The PM rules whether that meets ADM-01 for the MVP's "minimal internal tool" |
| SAFE-07 | Sources and the fact-check record on the review screen; reviewer on the publication, by key; status derived and shown. Auto-suspension is BE-14's |
| A11Y-10 | §6, "A11Y-10" |
| DLY-08 | Only the admin role can insert a publication, and only through an approve by signed-in staff |

## 8. Edge cases

| Case | Handling |
|---|---|
| Empty | An empty queue says so and offers nothing to approve |
| Error | A refusal's `detail` is shown beside the action; the item stays open |
| Offline, slow | React Admin's error notice; approve is safe to press again (D9). A slow render (MathJax's first load) shows the button busy |
| Duplicate and retry | D9; an unchanged edit answers 200 and adds nothing |
| Concurrent | §6, "Parallel duplicates"; a version another reviewer decided meanwhile answers `content_conflict` and the console moves on |
| Time zone and DST | Times are stored as instants and shown in the browser's zone; `review-timing` subtracts instants |
| Largest text, screen reader, Reduce Motion | The console is a desktop web page: checked in Chrome at 200% zoom, by keyboard alone, with VoiceOver on the review screen, in light and dark. The simulator and emulator lines of step 4 do not apply; the report says so |

**Guardrails (§7) that apply:** registry first (D5 is the one exception asked for); access declared; cursor lists, no `OFFSET`; one transaction per command with no network call inside; get-or-create by `ON CONFLICT`; parallel-duplicate tests; expand-only migration with named constraints; admin actions audited; ADRs in the pull request. No table here will pass 100,000 rows, so no `EXPLAIN` is attached. No endpoint takes an `Idempotency-Key`: each write is idempotent by its primary key or its file hash. The flag is D7's variable.

## 9. ADRs

- **0111. Staff sign in with a handle and a password, on a database role of their own.** D1, D2, D7, D8, D9 and the un-retire guard. Amends ADR 0108 (its accepted gap closes; a version may carry `edited_by`) and ADR 0092 (a second role pair).
- **0112. The admin console as built.** D3 to D6 and D10: served by the API at `/console`, the registry client instead of `hc`, the YAML editor instead of per-type forms, the image budget's measure. Amends ADR 0068 and roadmap §3.3 A7, and adds the fourth exception to roadmap §7's first line.

## 10. Proposed tickets

1. Staff sign-in through Google with a second factor, replacing the password (after BE-16).
2. Per-type editor forms and a blank-form create, from DS-08's wireframes.
3. A translation workflow for ADM-01, when a second locale is planned.
4. Image and audio intake: upload an original with its licence, then preview it in review (after FND-07b).
5. A staff screen in the console, if the command proves awkward.
6. A sweep of expired `staff_sessions`, with the guest sweep ADR 0106 proposes.

## 11. Questions for the owner

1. **D1:** a handle and a password in our own tables until BE-16, with no second factor, or Better Auth's email and password now?
2. **D3:** may a reviewer approve a version they edited themselves?
3. **D5:** may the API serve the console's files at `/console/*`, as a fourth route outside the registry?
4. **D7:** will you run `bootstrap.sql` again on each database (local compose does it itself), and set `ADMIN_DATABASE_URL` where secrets live?
5. **ADM-01:** is create-by-import, with no translation workflow, enough for the MVP's minimal tool?
