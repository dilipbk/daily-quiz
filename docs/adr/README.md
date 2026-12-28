# Architecture decision records

An ADR records one significant decision: what was decided, what else was considered and what follows from it. Write one when you choose a library, change a package boundary or depart from the spec, and commit it in the same pull request as the change (`CLAUDE.md`, roadmap §7).

## Writing one

1. Take a number your ticket holds in the register below. If the ticket holds none, ask the PM for one before you write: twice, two parallel branches picked the same "next free" number.
2. Copy `0000-template.md` to `NNNN-short-title.md`.
3. Fill in every section. Keep it to one page: a reader should learn the decision from the first two sections.
4. Set the status to `Proposed`. The PM moves it to `Accepted` at review.

## Changing one

An accepted ADR isn't edited to say something new. Write a new ADR that supersedes it, then set the old one's status to `Superseded by NNNN`.

## Statuses

| Status | Meaning |
|---|---|
| `Proposed` | Written, waiting for the PM's review |
| `Accepted` | In force |
| `Superseded by NNNN` | Replaced by a later ADR; kept for its reasoning |
| `Rejected` | Considered and turned down; kept so the question isn't reopened without new facts |

## Reserved numbers

The PM reserves numbers per ticket. A number can be in use on a branch that hasn't merged yet, so this table says what is taken, and the folder listing doesn't. A number in no row is free: `node scripts/check-adr-numbers.mjs` prints the next one (ADR 0101), and the PM takes from it.

| Numbers | Ticket |
|---|---|
| 0001–0002 | FND-01 |
| 0003–0005 | ENG-03 |
| 0006, 0007, 0009–0019 | FND-05 and FND-05b (0006, 0007 and 0009 to 0013 are in use) |
| 0008 | ENG-01 |
| 0020–0021 | ENG-02 |
| 0022–0024 | ENG-04 |
| 0025–0029 | not assigned |
| 0030–0078 | FND-03 |
| 0079–0081 | FND-07a and FND-07b (0079 and 0080 are FND-07a's; 0081 is kept for FND-07b) |
| 0082–0083 | CT-02 (0082 and 0083 are in use) |
| 0084 | ENG-04 follow-up (Untimed is scored against the Standard limit) |
| 0085–0088 | BE-01 (all four are in use) |
| 0089 | The design role split and the design critique (pull request 118; in use) |
| 0090 | The API image budget, decided by the owner before BE-03 and accepted at ENG-07's fold-in (in use) |
| 0091–0094, 0098–0099 | BE-02 (all six are in use) |
| 0095 | BE-07 (in use) |
| 0096 | ENG-05 (in use) |
| 0097 | BE-20 (in use) |
| 0100 | ENG-07 (not used) |
| 0101 | ENG-08 (in use) |
| 0102 | ENG-09 (in use) |
| 0103 | BE-22 (not used) |
| 0104 | ENG-10 (in use) |
| 0105 | BE-23 (in use) |
| 0106–0107 | BE-03 (in use) |
| 0108–0109 | BE-04 (in use) |
| 0110 | DS-05 (in use) |
| 0111–0112 | CMS-01 (in use) |
| 0114 | BE-13 (in use) |
| 0115 | DS-04 (in use) |
| 0116 | DS-06 (in use) |
| 0117 | DS-07 (in use) |
| 0118 | FE-01 (in use) |
| 0119 | BE-05 (in use) |
| 0120 | FE-02a (in use) |
| 0121 | BE-06 (in use) |
| 0122 | FE-05 (in use) |
| 0123 | FE-02b (in use) |
| 0124 | BE-13b (in use) |
| 0125 | BE-25 (in use) |
| 0126 | FE-02c (in use) |
| 0127 | FE-04b (in use) |
| 0128 | the PM, for the owner's direction of 2026-12-20 (in use) |
| 0129 | FE-03 (in use) |
| 0130 | FE-07 (in use) |
| 0131 | ENG-16 (in use) |
| 0132 | FE-26 (in use) |
| 0133 | DS-13 (in use) |
| 0134 | FE-27 (in use) |
| 0135 | ENG-18 (in use) |
| 0136 | the owner's decision of 2026-12-22 on player types (in use) |
| 0137 | the owner's decisions of 2026-12-22 on Today's full-page scene (in use) |
| 0138–0139 | FE-30, on its own branch |
| 0140 | hashed session tokens, from the comparison of the two quiz servers on 2026-12-28 (in use) |
| 0141 | expired sessions, the follow-up to 0140 (in use) |

## Stack and spec-amendment decisions (FND-03)

ADRs 0030 to 0078 record the decisions of roadmap §3.1 and §3.3, one ADR per decision. The owner approved those decisions with roadmap v1.1 on 2026-11-14, so that is their date and they are `Accepted`; they were written down on 2026-11-21. Where an amendment in §3.3 and a row of §3.1 are the same decision, one ADR covers both.

Versions and compatibility facts in them come from the roadmap (checked 2026-11-14) and from the FND-05 smoke build (2026-11-15, ADR 0006). Check the official docs again on the day you install or upgrade.

| Roadmap row | ADR | Decision |
|---|---|---|
| Mobile: Framework; A1 | 0030 | Expo SDK 58 from the start, in development builds, with strict TypeScript |
| Mobile: Navigation | 0031 | Expo Router with NativeTabs, the native stack and form sheets |
| Mobile: Native UI | 0032 | @expo/ui, expo-symbols and expo-glass-effect for native chrome |
| Mobile: Styling and themes | 0033 | Unistyles 3 on Nitro Modules for styles and themes |
| Mobile: Animation and gestures | 0034 | Reanimated 4 with Worklets, and Gesture Handler at Expo's pin |
| Mobile: Graphics; A8 | 0035 | Skia for confetti and share cards only; the timer ring is SVG |
| Mobile: Lists | 0036 | FlashList 2 for long lists, with Legend List as the fallback |
| Mobile: Session state | 0037 | XState 5 for the session machine, behind our own versioned persistence adapter |
| Mobile: Server state | 0038 | TanStack Query 5 for server state, persisted to MMKV |
| Mobile: App and UI state | 0039 | Zustand 5 for app and interface state |
| Mobile: Storage | 0040 | MMKV for local data, SecureStore for secrets, SQLite deferred to V1 |
| Mobile: API client; A7 | 0041 | A thin API client, driven by the contracts registry, that validates every response |
| Mobile: Mocks; A4 | 0042 | An in-process fake server at the client's transport, not MSW |
| Mobile: Component workbench; A5 | 0043 | An in-app gallery route, not Storybook |
| Mobile: i18n | 0044 | expo-localization and i18next with ICU messages |
| Mobile: Auth (device) | 0045 | Better Auth's Expo client, with native Apple and Google sign-in |
| Mobile: Notifications | 0046 | expo-notifications with the Expo push service |
| Mobile: Analytics and flags | 0047 | PostHog for analytics and experiments; feature flags and kill switches come from `GET /config` (amended by FE-01) |
| Mobile: Crashes and performance | 0048 | Sentry for crashes, EAS Observe for startup and navigation timing |
| Mobile: Updates | 0049 | expo-updates and EAS Update, with fingerprint runtime versions |
| Mobile: Tests | 0050 | Jest and Testing Library for the app, Maestro for end-to-end tests |
| API: Framework and runtime | 0051 | Hono 4 on Node 26, in one image that runs an API process and a worker process |
| API: Hosting | 0052 | Fly.io, on at least two machines |
| API: Database | 0053 | Postgres on Neon |
| API: Data access | 0054 | Drizzle, using its SQL-style builder only |
| API: Jobs and schedules | 0055 | pg-boss for jobs and schedules, in the same database |
| API: Cache and rate limits; A6 | 0056 | Postgres and the CDN for caching and rate limits; no Redis at MVP |
| API: Auth | 0057 | Better Auth, pinned exactly, with all game data keyed to our own player_id |
| API: Email | 0058 | The transactional email service is chosen in BE-16 |
| API: Media | 0059 | Cloudflare R2 for media, with image variants generated at publish |
| API: Edge | 0060 | Cloudflare in front: CDN, WAF and per-IP rate limits |
| API: Search | 0061 | Postgres full-text search with pg_trgm and unaccent |
| API: Moderation | 0062 | Generated usernames, a blocklist and OpenAI moderation behind our own interface |
| API: Publish-time rendering | 0063 | Math, code and images are rendered when content is published |
| API: Errors | 0064 | RFC 9457 problem details with stable codes, from one error handler |
| API: Tests | 0065 | API tests run on Vitest against real Postgres |
| API: Observability | 0066 | Sentry, structured logs with a request id, and uptime and cron monitors |
| Web: share, landing and legal pages | 0067 | Web pages are Expo Router routes with server output, on EAS Hosting |
| Admin console | 0068 | The admin console is a React Admin single-page app on the same API |
| Monorepo | 0069 | One pnpm 11 workspace |
| Lint and format | 0070 | ESLint 9 and Prettier |
| CI/CD | 0071 | GitHub Actions for checks and API deploys; EAS for app builds, submissions and updates |
| A2 | 0072 | The API is built now, in this monorepo |
| A3 | 0073 | Revocable server-side sessions and a device-held secret, not access and refresh tokens |
| A9 | 0074 | The roadmap's phases replace the spec's solo timeline |
| A10 | 0075 | This repository starts its own ADR series |
| A11 | 0076 | The birth-year age screen stays; age assurance is a question for counsel |
| A12 | 0077 | The brand name and mascot are decided in DS-01, with a trademark check before any store upload |
| A13 | 0078 | Five prototype sessions before G1, not ten to fifteen interviews |

## The API image and migrations (FND-07a)

| ADR | Decision |
|---|---|
| 0079 | The API image: Debian slim, the lockfile's Node, TypeScript run as source |
| 0080 | Migrations run from the API image with node-pg-migrate on `pg`, under their own connection |

## The content pipeline and the Untimed setting (CT-02, ENG-04 follow-up)

| ADR | Decision |
|---|---|
| 0082 | Content files are one YAML item per file around the engine's own triple, and the build writes `maxTypos` 0 into every typed key unless the author opts in |
| 0083 | The content lints' word lists (region codes, country names, element names) are TypeScript constants with a recorded source, version and licence |
| 0084 | `timed` means scored against the Standard limit, and the timer setting never reaches scoring, so Untimed is scored as Standard |

## The API skeleton (BE-01)

| ADR | Decision |
|---|---|
| 0085 | Routes are mounted from the registry through one pipeline, and access comes from a principal resolver |
| 0086 | The API's limiter keys on the player or the client address, and counts in memory until BE-02 |
| 0087 | Errors go to Sentry through our own reporter, which is never loaded without a DSN; logs are JSON lines without a library |
| 0088 | `/config` is built from code constants, versioned by a hash of its values, and served with a weak ETag |
| 0089 | Two design roles (product and UI), written design standards, and an independent critique before the owner sees a design |
| 0090 | The image budget is a tripwire 25 MB above the accepted size, and the production API image holds no dev-only package (ENG-07) |
| 0095 | The API server sets its own limits, sends the adapter's refusals through the app, and stops without waiting on connections with no response (BE-07) |
| 0096 | `contracts` requires a typed answer's `maxTypos`, so the wire refuses a typed key the build didn't finish (ENG-05) |
| 0097 | The migrate command names a failure by its SQLSTATE and migration, never by the driver's message (BE-20) |

## Schema v1 and migrations (BE-02)

| ADR | Decision |
|---|---|
| 0091 | A feature module in the API: handlers, a service, queries and tables, behind one index |
| 0092 | Schema v1 is the shared foundation, under two roles and a data map; `rate_limit_windows.key_hash` is pseudonymised personal data by the owner's accepted exception (d6) |
| 0093 | Migrations are expand, then contract, and a lint holds the rules |
| 0094 | The limiter counts in Postgres: an unlogged table, keyed hashes and a pool of its own |
| 0098 | Database tests share a container, not a database, and every handler has a query budget |
| 0099 | A database error is logged by its SQLSTATE and identifiers, never its text |

## Merge gate and lint rules (ENG-08, ENG-09)

| ADR | Decision |
|---|---|
| 0101 | Merges are gated by `scripts/merge-pr.sh` while `main` is unprotected |
| 0135 | CI is optional to merge: `main` requires no checks, and `scripts/merge-pr.sh` warns about them instead of refusing |
| 0102 | Local lint rules keep styles to tokens and text to i18n |

## Running cost (ENG-10)

| ADR | Decision |
|---|---|
| 0104 | Soft launch runs on free tiers, Sentry's free plan and Android first; iOS waits for the Apple account |

## The limiter's windows (BE-23)

| ADR | Decision |
|---|---|
| 0105 | No scheduled sweep for the limiter's windows: traffic, scale to zero and a dump that leaves them out |

## Identity (BE-03)

| ADR | Decision |
|---|---|
| 0106 | Guest identity: our handler creates the guest from a device credential, and Better Auth holds its sessions |
| 0107 | Better Auth's own routes are served outside the registry, behind an allowlist |

## Content store and publishing (BE-04)

| ADR | Decision |
|---|---|
| 0108 | The content store appends versions and publications, keyed by the file's id |
| 0109 | Publish-time rendering as built: MathJax 3 with speech, Shiki, sharp and R2 |

## Onboarding and accounts (DS-05)

| ADR | Decision |
|---|---|
| 0110 | The platform text field is a native component |

## Admin console (CMS-01)

| ADR | Decision |
|---|---|
| 0111 | Staff sign in with a handle and a password, and act through a database role of their own |
| 0112 | The admin console as built: served by the API at `/console`, a registry client and a YAML editor |

## Catalogue (BE-13)

| ADR | Decision |
|---|---|
| 0114 | The catalogue serves live publications: a card stored at publish, a keyset on the item's creation, and the serving rule |

## Core loop screens (DS-04)

| ADR | Decision |
|---|---|
| 0115 | At accessibility text sizes the question screen is one page that scrolls, the timer setting defaults to Untimed and "Your turn" closes to one row; on phones the answer zone is about half the screen, with no letters |

## Explore screens (DS-06)

| ADR | Decision |
|---|---|
| 0116 | Explore and quiz detail at MVP: no creator or rating until V1, interest chips filter the collections, no language filter while there is one content language, and a completed quiz's replay is Practice |

## Compete, profile and settings screens (DS-07)

| ADR | Decision |
|---|---|
| 0117 | One person takes a challenge, the first to accept; points decide and equal points is a draw; a first launch from a challenge link starts with the age screen; Report on a player and Block (player) live in the challenge screens' menus until profiles exist; profile visibility is V1; the MVP has three notification channels |

## App shell (FE-01)

| ADR | Decision |
|---|---|
| 0118 | A build ticket waits only for the designs it uses: an FE ticket depends on the merged design tickets it builds, not on DS-11 or G1 (it amends roadmap §2, rules 1 and 2), and FE-01 exports the tokens |

## Dailies (BE-05)

| ADR | Decision |
|---|---|
| 0119 | A Global Daily is a content item published as its body, under a random content version; a session is got or created on a unique key, for any date that is today or tomorrow somewhere |

## Completions (BE-06)

| ADR | Decision |
|---|---|
| 0121 | A completion is credited once per session, whenever it arrives, to the local date it finished on; XP and streak days are two ledgers, and the percentile is counted among the date's other ranked players |

## Component library (FE-02a)

| ADR | Decision |
|---|---|
| 0120 | Component icons are SVG paths drawn from one map, alike on every platform and safe under Android's high-contrast text; native chrome keeps SF Symbols and Material Symbols |

## App data layer (FE-05)

| ADR | Decision |
|---|---|
| 0122 | The API client sends once and TanStack Query retries; a device credential is saved before it is used, never replaced on a failed read or a refusal, and moves to a new iPhone; the query cache is dropped by a new bundle or a new player; the fake server loads in development builds only |

## Screens first (FE-02b)

| ADR | Decision |
|---|---|
| 0123 | A frontend ticket ends in a screen, and a component is built with the first screen that shows it, only in the states that screen reaches; its gallery entry grows with it (it amends ADR 0043) |

## Quiz sessions (BE-13b)

| ADR | Decision |
|---|---|
| 0124 | A quiz is one session per player until it is completed, then each replay is a Practice session; a session expires after 30 days and pins its question versions; the mode decides whether an answer is timed |

## Replay of a daily (BE-25)

| ADR | Decision |
|---|---|
| 0125 | A finished daily is replayed on the device only, from the end of its review until the end of its date; nothing is saved or sent, and leaving ends it |

## Today and the result (FE-02c)

| ADR | Decision |
|---|---|
| 0126 | A duration is written by an ICU message per form, with `Intl` writing the numbers and plurals, because Hermes on iOS lacks `Intl.DurationFormat` and writes unit numbers wrongly |

## Typed answers, ordering and keys (FE-04b)

| ADR | Decision |
|---|---|
| 0127 | `react-native-keyboard-controller` keeps the pinned answers above the keyboard; `expo-key-event`, one listener in the question screen, gives the §9.2 keys; the typed answer is React Native's `TextInput` on both platforms |

## Frontend on the fake server (the owner's direction of 2026-12-20)

| ADR | Decision |
|---|---|
| 0128 | A frontend ticket finishes its screen on the fake server and never depends on a backend ticket; a missing shape lands first in `packages/contracts`, and wiring to the real API is its own ticket |
| 0131 | Username and avatar sit on `/me/profile`, beside the player; challenges are listed one status at a time; the fake reads a session's source from the id it made |
| 0132 | Today's modules each load and fail alone; only the Global Daily stands in with a skeleton; one function picks the primary; the goal is saved optimistically and resent from the device |

## The timed session (FE-03)

| ADR | Decision |
|---|---|
| 0129 | The session machine owns each deadline, one delayed transition per moment, and the UI thread draws the clock from a shared value, so no tick renders React; `loading` and `error` stay with the query; a question with pictures holds its clock up to 5 s; saved progress is our own record, restored paused; one `paused` state for every pause; practice saves nothing |

## The outbox and kept dailies (FE-07)

| ADR | Decision |
|---|---|
| 0130 | A completion waits in the outbox under one key made once, sent on launch, reconnection and return, never dropped while waiting; a daily is kept per date outside the query cache and prefetched at a random time; the fake keeps a ledger of each arrival |

## Header and tab bar (DS-13)

| ADR | Decision |
|---|---|
| 0133 | On Android the app draws its own header and tab bar (DS-13); iPhone keeps NativeTabs and the native header; a standard title on both, never a large title; Compete's badge on iPhone is the system red badge |
| 0134 | Android's tabs are `expo-router/js-tabs` with the app's bar, in `(tabs)/_layout.android.tsx`; one set of screen options drives both headers; Explore's Android search is a mode of the app's header |

## Player types (the owner's decision of 2026-12-22)

| ADR | Decision |
|---|---|
| 0136 | Today sorts players into five types by habit (First day, Building, Regular, Occasional, Returning), once per local date; the words, mood and modules change, the layout never does |

## Today's scene (the owner's decisions of 2026-12-22)

| ADR | Decision |
|---|---|
| 0137 | Today is one full-page scene: Play is the only button, at most two other things lie on the seabed, the daily goal is the sea level, Android's tab bar floats, and Octo moves while Today waits |

## Session tokens (2026-12-28)

| ADR | Decision |
|---|---|
| 0140 | The database holds a session token only as its SHA-256, made before Better Auth sees it |
| 0141 | Expired auth and staff sessions are deleted at sign-in, up to 100 at a time, and the answer doesn't wait; no scheduled job |
