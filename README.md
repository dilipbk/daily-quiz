# Daily quiz

A daily-habit quiz app: an Expo mobile app (iOS, Android and web share pages), a Hono API and an admin console, in one pnpm monorepo.

The product is described in [`docs/spec.md`](docs/spec.md) and the delivery plan in [`docs/roadmap.md`](docs/roadmap.md). How the team works, ticket by ticket, is in [`CLAUDE.md`](CLAUDE.md).

## Getting started

You need git and [pnpm 11](https://pnpm.io/installation). Nothing else: pnpm downloads the workspace's Node version (26.13.1) on the first install and runs every script with it.

```bash
pnpm install
pnpm verify
```

If your pnpm is a different version, it switches itself to the one pinned in `package.json`. `pnpm verify` should finish green in a few seconds. It is the same command CI runs, and it must pass before you report a ticket as done.

Use `pnpm`, `pnpm exec` and `pnpm dlx` at the repository root. `npm` and `npx` refuse to run there unless your own Node is exactly the pinned version.

## Commands

| Command          | What it does                                                                        |
| ---------------- | ----------------------------------------------------------------------------------- |
| `pnpm verify`    | Typecheck, lint, format check and tests, in that order. Stops at the first failure. |
| `pnpm typecheck` | `tsc --noEmit` in every workspace package                                           |
| `pnpm lint`      | ESLint over the whole repository; warnings fail                                     |
| `pnpm format`    | Rewrite files with Prettier (`pnpm format:check` only reports)                      |
| `pnpm test`      | Every package's tests, once (`pnpm exec vitest` watches)                            |

## Run the API locally

Docker is needed for this section only; `pnpm verify` never uses it. From the repository root:

| Command                                                   | What it does                                                                                                                                                                                                                                                                                                                                |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm --filter @repo/api smoke`                           | Builds the API image, checks its Node and time-zone data, runs the migration step against Postgres in its failure and success cases, starts the API, probes `/health`, the routes that need a player, `/openapi.json` and BE-01's done-when, starts it again with Sentry on, stops it with SIGTERM and tears it all down. CI runs the same. |
| `docker compose -f apps/api/compose.yaml up --build`      | Postgres, then the migrations, then the API at http://127.0.0.1:3000/health. `docker compose -f apps/api/compose.yaml down` removes them.                                                                                                                                                                                                   |
| `docker build -f apps/api/Dockerfile -t daily-quiz-api .` | The image alone. It starts as the API, or runs the migrations: `docker run daily-quiz-api migrate`.                                                                                                                                                                                                                                         |
| `pnpm --filter @repo/api start`                           | The API on your machine, without Docker or a database, on `PORT` (3000 by default).                                                                                                                                                                                                                                                         |
| `pnpm --filter @repo/api probe http://127.0.0.1:3000`     | Checks BE-01's done-when against a running API: `GET /config` parses with `contracts`, answers 304 to its ETag, and answers 429 with `Retry-After` over the limit. It spends the limit of the address it runs from (up to 700 requests; `--max-requests n` to change). Exits 1 if a check fails, and 64 on a usage error.                   |

### The admin console

The API serves the console at `/console` (ADR 0112). To review the example questions locally:

```bash
docker compose -f apps/api/compose.yaml up --build --detach
export POSTGRES_HOST_PORT="$(docker compose -f apps/api/compose.yaml port postgres 5432 | cut -d: -f2)"
export DATABASE_URL="postgresql://app_api:app-api-local-only@127.0.0.1:$POSTGRES_HOST_PORT/app?sslmode=disable"
export ADMIN_DATABASE_URL="postgresql://app_admin:app-admin-local-only@127.0.0.1:$POSTGRES_HOST_PORT/app?sslmode=disable"
pnpm --filter @repo/api content:import        # the files under content/ join the review queue
pnpm --filter @repo/api staff add <handle> --role admin
```

Then sign in at http://127.0.0.1:3000/console. `A` approves, `E` edits and `R` rejects.

To time a review: sign in, review 21 questions in one sitting, then run `pnpm --filter @repo/api review-timing <handle>`. It prints the mean time between the decisions made since that sign-in; 21 decisions time 20 reviews.

An API started without Docker (`pnpm --filter @repo/api start`) serves `/console` only after `pnpm --filter @repo/admin build`: it serves `apps/admin/dist`, and nothing at `/console` while that is missing.

To work on the console itself, run `pnpm --filter @repo/admin dev` beside the API and open http://localhost:5173/console/. Vite reloads on each change. It proxies `/admin` to the API on port 3000 and gives the dev page's own requests the API's origin, so the API keeps `ADMIN_ORIGIN=http://127.0.0.1:3000` and http://127.0.0.1:3000/console keeps working. A request from any other page keeps its origin and is refused.

The API reads its settings from the environment; [`.env.example`](.env.example) lists them. The image is described in ADR 0079 and the migration step in ADR 0080.

## Layout

```
apps/
  mobile/            Expo app: iOS, Android, web share and marketing pages   (FND-05)
  api/               Hono API and worker                                     (FND-07a)
  admin/             React Admin console                                     (CMS-01)
packages/
  contracts/         zod schemas, endpoint registry, error codes, fixtures, fake server
  quiz-engine/       question-type schemas, graders, normalization, scoring
  game-rules/        streak and day-boundary logic, XP, levels, badge rules
  content-blocks/    block schema and validation
  content-tools/     content:validate, import, drafting helpers
  design-tokens/     tokens as data: Unistyles themes, CSS variables
  config/            tsconfig, ESLint and Prettier presets
content/             question drafts and daily sets, as files until the CMS owns them
docs/                spec.md, roadmap.md, traceability.md, adr/, plans/, design/
```

The `apps/` folders arrive with the tickets shown. Apps depend on packages; packages never depend on apps.

## Conventions

**Packages are source-only.** Each one is a private ES module named `@repo/<folder>` that exports `./src/index.ts` directly. There is no build step: the app's bundler, the API and the test runner compile the source they import. To use one, add `"@repo/<name>": "workspace:*"` to your dependencies.

**Shared code stays portable.** Packages extend `@repo/config/tsconfig/base.json`, which loads no Node or DOM types, so code shared by the app and the server can't reach for a platform API by accident. A package that runs only on Node adds `"types": ["node"]` in its own `tsconfig.json`.

**Tools live at the root.** TypeScript, ESLint, Prettier and Vitest are installed once, in the root `package.json`. A package lists only what its own code imports.

**Dependencies are installed cautiously.** pnpm 11 won't install a version published less than a day ago, and it stops the install when a dependency wants to run a build script nobody has approved. Approve one by adding it to `allowBuilds` in `pnpm-workspace.yaml`, after checking what the script does.

**Tests sit beside the code.** Name a file `*.test.ts` under a package's `src/` or `tests/` and `pnpm test` picks it up. Import `describe`, `it` and `expect` from `vitest`.

**A new package** needs a `package.json`, a `tsconfig.json` and `src/index.ts`: copy them from `packages/content-blocks`. `packages/config/tests/workspace.test.ts` checks the rules above for every folder in `packages/`. A new package changes a package boundary, so it also needs an ADR. Every TypeScript project adds to the memory `pnpm lint` needs: after adding one, run `/usr/bin/time -l pnpm lint` and keep the peak well under the 4096 MB heap (ADR 0102, decision 7).

**Commits** follow [Conventional Commits](https://www.conventionalcommits.org/) and cite the ticket, for example `feat(quiz-engine): grade ordering questions (ENG-02)`. A git hook checks the format when you commit. Branches are named `<type>/<ticket-id>-<slug>`: one ticket, one branch, one pull request.

**Decisions** that choose a library, change a package boundary or depart from the spec get an ADR in the same pull request. See [`docs/adr/README.md`](docs/adr/README.md).

**Secrets** never enter the repository. `.env` files are ignored by git; real values live in each platform's secret store (roadmap §7).

## CI

Every pull request runs `pnpm verify` and checks its commit messages ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)). The job is named `verify`, and the ruleset on `main` requires it: a failing typecheck, lint rule, format check or test blocks the merge.

A second job, `api-smoke`, runs the API smoke script (see [Run the API locally](#run-the-api-locally)) on every pull request and on `main`. It isn't a required check yet.

`main` takes changes through pull requests only. A branch must be up to date with `main` before it merges, and `main` can't be force-pushed or deleted.

The ruleset is kept in [`.github/rulesets/main.json`](.github/rulesets/main.json). To apply it to a new repository, after the workflow has run once on a pull request:

```bash
gh api -X POST "repos/{owner}/{repo}/rulesets" --input .github/rulesets/main.json
```

GitHub enforces rulesets on a private repository only on a paid plan (Pro for a personal account, Team for an organization).
