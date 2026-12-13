# 0090. The API image budget is a tripwire that ratchets 25 MB above the accepted size

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-10 |
| **Amended** | 2026-12-12, ENG-07 (pull request 147): BE-02's `drizzle-orm` and `pg-boss` made the accepted size 322 MB on CI amd64, so the image budget is 347 MB, not 329. The first entry in the `.pnpmfile.cjs` hook strips `drizzle-orm`'s optional peers `@types/pg` and `kysely`. The ignore file is the root `.dockerignore`. Decision 6 is enforced by `scripts/merge-pr.sh` (ADR 0101), as GitHub Free can't require a check. 2026-12-12, BE-03 (pull request 156): `better-auth` 1.7.30 made the accepted size 330 MB, so the image budget is 355 MB (ADR 0106). 2026-12-13, BE-04 (pull request 157): MathJax with its speech engine, Shiki and sharp made the accepted size 373 MB, after the Dockerfile removes the MathJax folders and speech maps the API never loads, so the image budget is 398 MB (ADR 0109). The owner approved the raise on 2026-12-13. |
| **Ticket** | None: the owner decided it before BE-03 starts, as `docs/plans/BE-01.md` §11 item 5 asked |
| **Requirements** | Roadmap §7 (Architecture and reuse; Availability and recovery), §3.1 (Framework and runtime, Auth); ADR 0079, 0087 |

## Context

ADR 0079 made the smoke fail an API image over 400 MB. It never said what the 400 MB protects, and nobody has measured what a Fly.io deploy tolerates. The budget has caught one real mistake: `pnpm fetch` made the image 1,777 MB.

Measured on 2026-12-10 with `docker image inspect --format '{{.Size}}'`, the number `apps/api/smoke/smoke.ts` checks:

- **Today:** 327 MB on arm64 (a laptop) and 304 MB on amd64 (CI's `api-smoke`, run 48597316466). FND-07b deploys amd64 only (ADR 0079).
  - The arm64 image is Debian slim 101 MB, Node 150 MB, `node_modules` 74 MB and source 1 MB.
  - Sentry is about 55 MB of `node_modules`. About 31 MB of that is bundler tooling the API never loads (`sentry@0.50.0`, `@sentry/bundler-plugins`, `oxc-parser`). All of it is a required dependency of `@sentry/node` 11 (ADR 0087).
- **BE-02 and BE-03 add `better-auth` 1.7.30 and `drizzle-orm` 0.45.4.** These were built into a copy of the image.
  - The image grows to 410 MB on arm64, which is +84 MB and over 400.
  - Only 18 MB of that is their own tree.
  - The other 66 MB is Better Auth's optional peer dependencies: vitest, vite, rolldown, lightningcss, react-dom, jsdom and terser. pnpm links them into the production install because other workspace projects already have them (`pnpm --filter @repo/api why --prod vitest` gives `better-auth@1.7.30 → @repo/api`).
  - A root `.pnpmfile.cjs` whose `readPackage` hook deletes those peers from `better-auth@1.7.30` brings the image to 348 MB on arm64 (pnpm.io/pnpmfile). `resolvePeersFromWorkspaceRoot: false` changes nothing.
  - Later, pg-boss 12.41 adds 7 MB and sharp adds 20 MB (BE-04).
- **400 MB on amd64 would not have caught the 66 MB leak:** 304 + 18 + 66 = 388 MB passes.
- **`api-smoke` is not a required check on `main`;** only `verify` is.

## Decision

The **image budget** is a tripwire against things that don't belong in the image, not a ration on how much the API may grow. It sits 25 MB above the **accepted size**, and it moves with the accepted size.

1. **What is measured.** Only the amd64 image CI builds counts, measured as today. A laptop run prints the size and architecture and compares nothing; arm64 is about 23 MB larger, nearly the whole margin.
2. **The number.** One constant in `smoke.ts`, starting at 329 MB (304 + 25). It replaces ADR 0079's 400 MB.
3. **Both directions.** CI fails when the image is over the budget. It also fails when the image is more than 25 MB under it, with a message naming the budget to set, so slack never builds up.
4. **What is inside.** The smoke fails, on every machine, if the production install holds a **dev-only package**: vitest, vite, rolldown, jsdom, react, react-dom, typescript, eslint, prettier or any `@types/*`. The failure names the package and what pulled it in. This catches leaks too small for the size to notice.
5. **Going over.**
   - An M or L ticket's plan predicts its change in image size from the registry.
   - The ticket's pull request raises the constant and shows the change by package.
   - The PM accepts or rejects it at review. A raise of more than 50 MB in one ticket needs the owner.
   - Growth the ticket can't explain is a defect, fixed in that pull request.
6. **Enforcement.** `api-smoke` becomes a required check on `main` now. The owner changes the ruleset.
7. **Known exception.** Sentry's unused bundler tooling stays: removing a package's required dependencies by hook is a bet against its maintainers. We open an upstream issue, and the exception ends if Sentry drops them.

## Alternatives considered

| Alternative | Why not |
|---|---|
| A hard limit that rations packages | No cost of a larger image has been measured at this size, so the limit would ration against a price nobody can name |
| Keep a fixed 400 MB | Leaks of up to about 90 MB pass it, today's 66 MB included |
| A fixed lower number, such as 350 MB | It catches leaks, but sharp in BE-04 hits it within weeks and the question returns |
| Hold arm64 and amd64 to the same number | A laptop fails on an image nobody ships, or passes one CI fails |
| Accept Better Auth's optional peers and size the budget to fit | 66 MB of test and bundler tools in a production container, for nothing |
| Strip Sentry's tooling with the same hook | Those are required dependencies; any Sentry upgrade could break the hook silently |
| The PM approves every raise before the ticket goes on, as BE-01 did | That made sense while the budget's purpose was unknown; review can carry it now |

## Consequences

- **A fullstack ticket before BE-03** (the PM assigns its ID):
  - adds `.pnpmfile.cjs` at the root;
  - copies it in the Dockerfile's `node` and `deps` stages, because `--frozen-lockfile` checks `pnpmfileChecksum`, and allows it in `.dockerignore`;
  - puts rules 1 to 4 into `smoke.ts`.
- **BE-03** adds the `better-auth@1.7.30` entry to the hook in the same pull request as the dependency. The dev-only check proves it. The entry is pinned to that version because, without the pin, it also strips react from the mobile app's `better-auth` 1.7.23 and `@better-auth/expo`. Every Better Auth upgrade on the API moves the entry with it.
- ADR 0079's line "the smoke holds the image to a 400 MB budget" no longer holds; the rest of 0079 stands.
- A pull request that shrinks the image must lower the budget, which is a small chore that keeps the tripwire sharp.
- **Revisit** when a deploy or a machine start on Fly.io is measured to suffer from image size (then a hard limit has a price), when Sentry drops its bundler tooling, or when the API gets a bundler (ADR 0079).
