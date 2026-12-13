# 0112. The admin console as built: served by the API at `/console`, a registry client and a YAML editor

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-13 |
| **Ticket** | `CMS-01` (issue #46), pull request 2 of 2 |
| **Requirements** | ADM-01, SAFE-07, A11Y-10, DLY-08, SEC-08, L10N-01; roadmap §3.1 (Admin console), §3.3 A7, §7 (Architecture and reuse); ADRs 0041, 0068, 0079, 0082, 0085, 0090, 0102, 0111; `docs/plans/CMS-01.md` D4, D5, D6 |

> Amends ADR 0068: the console calls the API through the registry, not `hc`; its editor is the file as YAML, not a map of forms keyed by `QuestionType`; and the API serves it. Amends roadmap §3.3 A7 the same way, and adds the fourth exception to roadmap §7's first line.

## Context

ADR 0111 built the admin endpoints and the staff session. This pull request builds the console that calls them. Three of ADR 0068's lines did not survive the build:

- `mountEndpoints` registers routes in a loop over the registry, so Hono's `hc` would infer no types from the app (`docs/research/CMS-01-react-admin-and-better-auth.md`, D).
- Per-type editor forms with a block editor are a large build with no wireframes until DS-08, and authors already write questions as YAML that `@repo/content-tools` checks.
- A separate static host would need CORS, a cookie sent across sites and an account that waits for FND-07b. The staff session is `SameSite=Strict` and `Path=/admin` (ADR 0111), which a page on the API's own origin satisfies with no further setting.

The owner ruled on 2026-12-13 that the API may serve the console's files as a fourth route outside the registry.

## Decision

1. **The API serves the built console at `GET /console/*`.** `apps/api/src/console.ts` mounts `serveStatic` from `@hono/node-server` over `apps/admin/dist`. It is the fourth exception to "an endpoint exists in `packages/contracts` first" (roadmap §7), after `/health`, `/openapi.json` and Better Auth's session route.
   - It is mounted only when the admin endpoints are, so leaving `ADMIN_DATABASE_URL` unset turns the console off with them, and only when a build exists, so a checkout that never built it serves nothing.
   - It sits after the middleware, as `/openapi.json` does: a request has an id and a log line. It is not rate limited: the files are public and hold no data.
   - Any path under `/console` that is not a file answers the page. A missing file under `/console/assets/` answers 404, never the page.
   - Vite names each asset by its hash, so a file found under `/console/assets/` is `immutable`. The page and a missing asset are `no-cache`, so a browser that asks mid-deploy for an asset this instance lacks does not keep the 404.
2. **The page runs under a content security policy.** `default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'`, with `X-Content-Type-Options: nosniff` and `Referrer-Policy: no-referrer`.
   - No inline script and no `eval`. The smoke fails if the page holds an inline script.
   - `img-src` allows `data:` because math is drawn as an image (decision 5).
   - `style-src` allows `'unsafe-inline'` because MUI writes its rules into `<style>` elements at run time. A nonce would need the page rendered per request. The cost is accepted: an injected style cannot run code, and the page shows no secret that a style could read out.
   - React Admin's telemetry image is turned off (`disableTelemetry`); the policy would refuse it anyway.
3. **The console calls the API through the registry.** `apps/admin/src/api.ts` takes an endpoint from `@repo/contracts/admin`, fills its path, and parses the answer with the endpoint's own schema, so a response the contract does not describe fails loudly. It sends `credentials: 'same-origin'` and stores nothing: the staff session stays a cookie the page cannot read. A refusal is thrown with the problem's status, code and detail, and the screens show the detail as it is.
4. **React Admin on its stock layout, with our own providers.**
   - The auth provider is `admin.signIn`, `admin.whoAmI` and `admin.signOut`. `canAccess` hides the audit log from the `reviewer` staff role; the API is what refuses it.
   - The data provider maps React Admin's page number to the cursor the page before it answered, and reports `hasNextPage` with no total. A page opened cold is walked to from the last page whose cursor is known.
   - Every string goes through React Admin's `i18nProvider` (`src/messages.ts`), which ADR 0102's lint holds it to. Some strings are still joined in code, and the server's and `@repo/content-tools`' messages are shown as they come, in English. Both stay so until the translation ticket.
5. **The review screen shows a version as the server holds it.** The prompt, the options with the key marked, the key as written, the explanation, the sources and the fact-check record.
   - The mark covers choice questions only, whose key names an option by its id. An ordering's or a true-or-false question's key shows in the Key section as written.
   - The console draws this preview itself. Roadmap §3.1's "the player preview is the app's web build in a frame" moves to CMS-02; framing that build will need this policy's `default-src` and `frame-ancestors` changed then.
   - Math is the server's SVG in an `<img>` with a `data:` address, never markup in the page, so nothing inside it can run or load. Its alt text is the formula's speech. In the dark theme the image is inverted, because `currentColor` is black inside an image.
   - Code is the server's tokens. An image or a clip shows its asset id and its alt text or transcript: no original exists before the media bucket does (ADR 0109).
   - A link is followed only when it is an `https:` address, whatever an unchecked file holds.
6. **`A` approves, `E` edits, `R` rejects.** The version after this one in the queue is read ahead, and a decision opens it, so an older version left undecided is not offered again. After the last version of the ten read, or a waiting version not among them, the queue opens instead. The three keys and the Approve button do nothing for 500 ms after a version opens, so the second press of a double-tap never decides the next version unread. A held key, a key with a modifier and a key typed into a field do nothing. A switch on the screen turns the three keys off (WCAG 2.1.4). A refusal's detail is shown beside the buttons and the version stays open; `content_conflict` means another reviewer decided it, so the console says so and moves on.
7. **The editor is the version's file as YAML.** Each change is checked in the browser by `readYaml` and `validateQuestion` from `@repo/content-tools`'s pure entry, the same code the server runs on a save. Issues are listed with their line and column, and Save is disabled while the file is below `ready`. Only the issue count is a live region, not the list. Save sends the version the edit started from. On a 409 the dialog keeps the text and shows the refusal; when a newer version exists, it offers "Open version N". A quiz is not edited here: the server refuses it (ADR 0111).
8. **The image.** A Dockerfile stage installs `@repo/admin` and builds it; the runtime image gets `apps/admin/dist` alone, 1.3 MB. No package enters the production install, which the smoke's dev-only check proves: React and Vite are on its list. CI measured the amd64 image at 374 MB (run 49075731190), 2 MB over the accepted 372, so the image budget stays 397 MB (ADR 0090).
9. **`pnpm --filter @repo/api review-timing <handle>`** prints the mean time between a reviewer's approvals and rejections since their latest `sign_in`, read from the audit log: CMS-01's "a timed review of 20 questions averages under a minute each". The reviewer signs in and reviews 21 questions in one sitting, which gives 20 gaps; decisions from an earlier sitting do not count.

## Alternatives considered

| Alternative | Why not |
|---|---|
| `hc`, with the admin routes chained on a typed sub-app | A second way to declare a route, beside the registry every other client and the OpenAPI document read |
| Per-type editor forms now | No wireframes, and a block editor to build, for a format authors already write. Proposed as a ticket after DS-08 |
| A separate static host | CORS, a cross-site cookie and a hosting account, for a page a few staff open |
| A nonce for styles | The page would be rendered per request; the files would no longer be static |
| Drawing the SVG as markup, relying on the SVG grammar of `contracts` | The grammar is a second line of defence (SEC-08); an image needs none |

## Consequences

- `docker compose -f apps/api/compose.yaml up --build` gives the whole tool at `http://127.0.0.1:3000/console`.
- The console deploys with the API, so the page and the endpoints it calls are always one version.
- The console's bundle is one 1.3 MB script (412 kB compressed). Nobody has asked for less.
- The editor's preview draws edited math as its LaTeX: the server draws a formula only once the version is saved.
- A stored file comes back with its keys in the database's order, not the author's, so the editor shows them in that order.
- **Not built, proposed as tickets:** per-type forms and a blank-form create; a translation workflow; media intake and preview; a staff screen.
- **Revisit** when DS-08 draws the editor, when a second locale is planned, or when the console needs an origin of its own.
