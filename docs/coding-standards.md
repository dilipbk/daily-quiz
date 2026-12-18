# Coding standards

The rules a diff is checked against. Each rule is one line a reviewer can answer yes or no to, followed by where it comes from. Nothing here is new: every rule is already enforced, decided in an ADR, listed in the roadmap's §7 guardrails, or was made a rule by a reviewer. `mattpocock-skills:code-review` reads this file for its Standards axis.

Cite a rule by its number (`CS-12`). Numbers are stable: add new rules at the end and never renumber. A rule that a lint rule or a test already enforces is not a review finding; the diff fails `pnpm verify` first.

## What lint enforces

**CS-1** `pnpm verify` is green and lint allows no warnings. Lint runs typescript-eslint `strictTypeChecked` and `stylisticTypeChecked`, fails on an unused disable directive, and leaves layout to Prettier. Beyond that base, lint enforces two purity zones: `packages/quiz-engine` (no clock, `Intl`, randomness, locale methods, platform or React imports, module-level mutable state or caches; `src/core` also imports no question type) and `packages/content-tools` outside `src/node` (no `node:` imports, `process`, clock, `Intl` or randomness; no locale methods anywhere in the package). In `apps/mobile/src` it checks tokens-only styling and i18n-only text with `repo/tokens-only-styles` and `repo/i18n-only-text`, in the places ADR 0102 lists (CS-12), and `repo/no-motion-in-stylesheet` keeps CSS animations and transitions out of Unistyles styles; `apps/admin/src` gets the i18n rule only. The plugin loads as TypeScript, so run lint through pnpm, which uses the pinned Node. Source: `eslint.config.js`, `packages/config/eslint.js`, `packages/config/eslint-plugin`, ADRs 0070 and 0102, roadmap §7 (Quality).

## Simplicity and developer experience

**CS-38** The diff is the simplest code that meets the done-when: no handling for cases that cannot happen, no option or abstraction that has one caller. Source: the owner, 2026-12-12.
**CS-39** A comment explains a non-obvious why, in one line where it can. It never restates the code and never records a ticket, review or ruling; that belongs in the commit, the PR or an ADR. Source: the owner, 2026-12-12.
**CS-40** Developer experience (setup, scripts, test speed and flakiness, tooling friction) counts as much as features. Work on it is proposed as a ticket like any other. Source: the owner, 2026-12-12.

## Contracts and package boundaries

**CS-2** An endpoint is in the `packages/contracts` registry before the API or the app uses it. The only exceptions are the four roadmap §7 lists: `/health`, `/openapi.json`, Better Auth's session route and `/console/*`. Source: roadmap §2 rule 4, §7 (Architecture), ADRs 0023, 0079, 0085, 0107, 0112.
**CS-3** Grading, scoring, streak and XP logic live in shared packages (`quiz-engine`, `game-rules`) and nowhere else; the server's result is authoritative. Source: roadmap §7, ADR 0020.
**CS-4** A question type is one registry module. No code outside it switches on a type, and the core names none. Source: ADR 0020.
**CS-5** Schemas are embedded from their package, never restated. Source: ADR 0020 (Consequences), ADR 0023.
**CS-6** Reading rules: what a client sends is a strict object; what the server answers is a plain object; nothing transforms or defaults on read; a timestamp has one spelling. Source: ADR 0023.
**CS-7** The app calls the API only through the one registry-driven client, which parses every response; no per-feature `fetch`. The admin console has a registry-driven client of its own, which parses every response too. Source: ADRs 0041, 0112.
**CS-8** Data that has not passed validation has its own type, and no cast crosses that boundary. Only a validated value builds an engine question. Source: CT-02 review (PR #16, items 1 and 2), ADR 0082.
**CS-9** Missing input is refused, never read as the host's own: a missing time zone or locale. A default that matters (`maxTypos`, 0) is written in one place that cannot be bypassed. Source: ENG-03 review (`docs/plans/ENG-03.md`), ADRs 0005, 0082, `eslint.config.js` locale rules.
**CS-10** A rule or ruling changes every place that states it: spec, ADR, contract comment, fixtures, roadmap. A superseded ADR is never edited to say something new; a new one supersedes it. Source: PR #18, `docs/adr/README.md` ("Changing one").

## The app

**CS-11** A component is built once in the design system and shown in the gallery in every state; screens compose components. Source: roadmap §7, ADR 0043.
**CS-12** Colours, spacing, radii and font sizes come from `packages/design-tokens` through Unistyles; user-facing text comes from i18n (i18next, ICU messages). No literals. Lint catches a literal written where ADR 0102 lists: style properties and colour strings; JSX text and children, the listed text props, navigation titles, and the listed alert, toast, announcement and share calls. Check the rest by eye: values that arrive through a variable, a function's return or an array, text props and APIs not on that list, and token names passed as props. Source: roadmap §7, ADRs 0033, 0044, 0102.
**CS-13** A value has one home: server data in TanStack Query, the session in XState behind the versioned adapter, client-only state in Zustand. Server data is never copied into a store. Source: ADRs 0037, 0038, 0039.
**CS-14** Session tokens and the device secret go in SecureStore, never MMKV; sign-out and account deletion clear both. Source: ADR 0040, ADR 0073.
**CS-15** Skia is imported only by confetti and share cards, never by web share pages; long lists use FlashList. Source: ADRs 0035, 0036.
**CS-16** Interactive components expose role, label and state, and a test asserts them. Animation runs on the UI thread, and the timer causes no React render per tick. Source: roadmap §7 (Quality, Performance).
**CS-17** A new feature sits behind a flag, and a risky surface has a kill switch. Source: roadmap §7 (Architecture).

## The API

**CS-18** Every route comes from the registry through the one pipeline and declares `public`, `player` or `admin`. A handler returns a body and never builds a response. Source: ADR 0085, roadmap §7 (Security).
**CS-19** Access comes only from `resolvePrincipal`, never from a header the caller names (`X-Player-Id`, `Cookie`). Source: BE-01 review (PR #20), ADR 0085.
**CS-20** The order of checks holds: counted, then allowed, then body read. A refused caller's body is never read. Source: BE-01 review (PR #20, item 1), ADR 0085.
**CS-21** Every error is an RFC 9457 problem with a stable registry `code`, built by the one error handler. A thrown value that is not an `Error` takes the same path as one that is. Source: ADR 0064, ADR 0085 (decision 7), PR #20.
**CS-22** Object access filters by `player_id` inside the query, and a test proves another player's id is refused. Source: roadmap §7 (Security).
**CS-23** Data access is Drizzle's SQL-style builder only. All game data keys to our own `player_id`, never the auth library's user id. Source: ADRs 0054, 0057.
**CS-24** Queries and concurrency follow roadmap §7 (Data, queries and concurrency) as written: a query-count budget test, cursor pagination with no `OFFSET`, one short transaction per command, `INSERT … ON CONFLICT`, `Idempotency-Key`, append-only ledgers, a parallel-duplicates test per write path, expand-migrate-contract migrations. Source: roadmap §7.
**CS-25** Versioned content is immutable under an ETag equal to its version; per-player responses are `private`. Source: roadmap §7 (Caching).

## Logging, errors and privacy

**CS-26** Personal data is never written to logs or analytics. A log line is JSON and carries time, level, message, request id, endpoint id, method, status and duration; never an address, a path as sent, a query string, a header value or an error's message. Source: roadmap §7 (Security), ADR 0087 (decision 9), ADR 0066.
**CS-27** Errors reach Sentry only through `ErrorReporter`; only `src/observability/sentry.ts` imports Sentry, and nothing loads it without a DSN. The error's message is never sent. Source: ADR 0087, BE-01 review (PR #20).
**CS-28** Content renders from structured blocks only; links are `https`. Users never exchange free text. Source: roadmap §7 (Security), ADR 0008.

## Tests and process

**CS-29** Logic is written test-first, and a test is named for the requirement it proves (`DLY-04`). A test builds its expected value without the code under test. Source: roadmap §7 (Quality), ENG-03 review (zone helpers must not call `localDateOf`), PR #16.
**CS-30** A check that guards a rule is shown to fail when the rule is broken: a negative control, or a red run recorded in the pull request. Source: PR #12 (done-when 6), PR #20 (probe's controls).
**CS-31** A significant decision (a library, a package boundary, a departure from the spec) gets an ADR in the same pull request, numbered from the register in `docs/adr/README.md`. Source: roadmap §7, `docs/adr/README.md`.
**CS-32** A library is installed after reading its official docs. Expo-managed packages go in with `npx expo install`. A library that touches privacy or identity is pinned exactly (Sentry, Better Auth). Source: `CLAUDE.md` ("Versions move fast"), ADRs 0057, 0087.
**CS-33** A pull request covers one ticket, cites its requirement IDs, and uses conventional commits (commitlint). Source: roadmap §7 (Quality), `commitlint.config.js`.

## The API's modules and database

**CS-34** API code sits in a feature module, `apps/api/src/<module>/`: route handlers in `handlers.ts`, business logic and the command's one transaction in `service.ts`, every Drizzle statement in `queries.ts`, table definitions in `tables.ts`, behind `index.ts`. Imports run one way (handlers, service, queries, tables), code outside a module imports its `index.ts` only, and only the owning module writes a table. Source: ADR 0091, `eslint.config.js`.
**CS-35** A migration only adds, unless it is a marked contract step; builds an index on an existing table concurrently, alone in its file; adds a constraint on an existing table `NOT VALID`; sets `lock_timeout` first; names every constraint and index; is never edited once merged; sorts after every file on `main`; and is a `.sql` or a `.ts` file. Source: ADR 0093, roadmap §7, `apps/api/tests/migration-lint.test.ts`.
**CS-36** Every table has a data-map entry in its module's `tables.ts` and explicit grants in its migration. A personal column sits only in an identity or device table; no table holds a contact list or a precise location; a ledger grants `SELECT` and `INSERT` only and has a unique natural key. Source: ADR 0092, PRIV-08, roadmap §7. A job's payload carries ids and never personal data: pg-boss's tables sit outside the data map's column rules, so nothing else checks them.
**CS-37** Only `dbErrorFields` reads a database error, and only `databaseTimeoutOf` compares its message, to name a timeout. Its SQLSTATE and identifiers may be logged and reported; its message, detail, hint, query text and parameters never are, nor is the message of an error that wraps it. Source: ADR 0099, ADR 0087.
