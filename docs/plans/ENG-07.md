# ENG-07 plan: API image budget tooling

Issue #129. Size **M**, confirmed: root pnpm config, the lockfile, the Dockerfile and the smoke. No schema, contract or auth change. ADR 0100 stays unused: every choice below is ADR 0090's.

## Facts found

- **Before:** the API image is **327 MB on CI amd64** (run 48984089350, `main` at 6bdc255). BE-02's `drizzle-orm` and `pg-boss` take it from ADR 0090's 304 MB to 327 MB.
- **Sentry stays** (ADR 0104, decision 1), so nothing leaves the image for ENG-10.
- **The dev-only peers come from `drizzle-orm@0.45.4`.** pnpm links two of its optional peers, `@types/pg` (which brings `@types/node`) and `kysely`, because other workspace projects install them. `pnpm --filter @repo/api why --prod` shows `@types/node`, `@types/pg` and `kysely`, each pulled in through `drizzle-orm`.
- **The fix was tried here and then reverted.** A `readPackage` hook has to delete each peer from both `peerDependencies` and `peerDependenciesMeta`; deleting only the first leaves the lockfile unchanged. With both deleted:
  - `pnpm install` rewrites drizzle's snapshot to `0.45.4(@opentelemetry/api@1.10.0)(pg@8.23.1)` and adds `pnpmfileChecksum`;
  - `why --prod` finds none of the three packages;
  - `pnpm --filter @repo/api typecheck` passes.
- The build context's ignore file is the root `.dockerignore`, not `apps/api/.dockerignore`.

## Files and order of work

1. **`.pnpmfile.cjs`** (new, root). A `readPackage` hook removes `@types/pg` and `kysely` from `drizzle-orm`'s peers. It matches by name only, because only the API uses drizzle. BE-03 adds its `better-auth@1.7.30` entry next to this one. `pnpm-lock.yaml` is regenerated.
2. **`apps/api/Dockerfile`.** `.pnpmfile.cjs` joins the `COPY pnpm-lock.yaml pnpm-workspace.yaml ./` line in the `node` and `deps` stages, because `--frozen-lockfile` checks `pnpmfileChecksum`.
3. **`.dockerignore`.** Add `!.pnpmfile.cjs`.
4. **`apps/api/smoke/checks.ts`, with a test first** (`mattpocock-skills:tdd`). Add `imageSizeFailure(megabytes, budget)`, which returns the failure message or nothing:
   - over the budget: "the image is N MB, over its B MB budget";
   - more than 25 MB under it: "the image is N MB, more than 25 MB under its B MB budget: set IMAGE_BUDGET_MB to N+25".
   - Tests go in `apps/api/tests/smoke-checks.test.ts`: over the budget, inside the window at both edges, and under it.
5. **`apps/api/smoke/smoke.ts`:**
   - `IMAGE_BUDGET_MB` becomes the measured amd64 size plus 25. The prediction is about 348: 327 minus about 4 MB of dropped peers, plus 25. The stale comment above it shrinks to one line.
   - The build step reads `{{.Size}} {{.Architecture}}`. It always prints the size and architecture, and compares only on `amd64` (rule 1).
   - `devOnlyPackages` becomes rule 4's list plus the current entries: vitest, vite, rolldown, jsdom, react, react-dom, typescript, eslint, prettier, `@types`, testcontainers, `@testcontainers` and squawk-cli. The existing walk already matches a scope through `name.split('/')[0]`.
   - The step is renamed to "the production install holds no dev-only package".
   - A hit's path, such as `.pnpm/drizzle-orm@…/node_modules/kysely`, names both the package and what pulled it in. No new code is needed for that.
6. **The exact number.** Build for amd64 locally (`DOCKER_DEFAULT_PLATFORM=linux/amd64`) and set the constant from that build. CI's run on the pull request then confirms the number.

## How each done-when line is proven

| Done-when | Proof |
|---|---|
| CI fails when the image grows past the ratchet | A throwaway commit on the PR branch sets `IMAGE_BUDGET_MB` below the measured size. `api-smoke` fails at the build step with the over-budget message. Link the run. |
| CI fails when a dev-only package lands in the image | A throwaway commit removes the drizzle entry from the hook and regenerates the lockfile. `api-smoke` fails naming `…/drizzle-orm@…/node_modules/kysely` and `@types`. Link the run. This also proves the hook is what keeps them out. |
| Image size before and after | Before: 327 MB, from run 48984089350. After: the green `api-smoke` run on the final head. |
| Both directions (rule 3) | The unit tests in step 4, plus `pnpm verify`. |

Each throwaway commit is pushed alone and its failing run recorded. Then the branch is force-pushed back to the real head, so `main` never sees those commits. The local smoke runs too: arm64 shows the print-only path and the dev-only walk, and amd64 shows the comparison.

## Edge cases

- **Laptop on arm64:** prints and doesn't compare.
- **Intel laptop:** compares, like CI. That is the same image CI ships, so it is correct.
- **Lockfile out of step with the hook:** `--frozen-lockfile` fails in `verify` and in the Docker build. That is the wanted behaviour.
- **A drizzle upgrade that adds a new optional peer** already installed by another workspace project: the dev-only walk catches it.
- **The mobile app:** its lockfile entries only lose drizzle's two peers. `kysely` stays in its tree through `@better-auth/core`.

## Question for the PM

Read literally, rule 3 fails CI when the image is more than 25 MB under the budget, which means any shrink below the accepted size. A 1 MB drop then fails until the budget moves. ADR 0090's Consequences expect exactly that ("must lower the budget"), so the plan implements the literal reading. Say if you want tolerance below the accepted size instead.

## Out of scope

BE-03's `better-auth` entry, the other BE-02 proposals, and comment trimming outside the lines this ticket changes.
