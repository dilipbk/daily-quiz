# Delivery roadmap

| | |
|---|---|
| **Version** | 1.1, approved by the owner on 2026-11-14. |
| **Date** | 2026-11-14 |
| **Amended** | 2026-11-21: rulings from the Phase 0 reviews, in the rows for FND-05, FND-05b, FND-06, ENG-04, CT-02, BE-06 and FE-04, gate G0 and O-2. 2026-12-01: FND-07 is split into FND-07a (merged as pull request 12) and FND-07b, and BE-01 depends on each half separately; FND-06 and CT-02 are resized; CT-03's done-when and two lines of §7 are made exact. 2026-12-01, from spec 1.2 (the owner's ruling of 2026-11-30 on PLAY-07): FE-17's done-when gains the card state "in progress" and resuming a challenge until its `expiresAt`, and its row cites PLAY-07; FE-15's done-when says that a challenge left midway stays in "Your turn". 2026-12-02, from CT-02's review (pull request 16, ADR 0082): ENG-05 is added after ENG-04 so that a `type_answer` key must carry `maxTypos` in `contracts`, and BE-04 depends on it; BE-04's done-when gains that an import refuses a file whose level is below `ready`. 2026-12-10, from BE-01 (pull request 20, ADRs 0085 to 0088): BE-01 is merged, proven on the container image, and its staging run is in FND-07b's done-when; that pull request also changed FND-07b's row, BE-02's row and §7's line on endpoints outside the registry; BE-07 (API server limits) and BE-08 (crash output carries no error message) are added after BE-04 from its review, and the rows for BE-02, BE-03 and BE-04 name the one that must merge first. 2026-12-10, from the owner's agreement of that day to split the design role: the owner `DES` becomes `PD` (product designer) or `UI` (UI designer) in every DS row and in §6's list of owners, and the Phase 1 note names both roles, `docs/design-standards.md` and the design critique. Scope, order and stack were unchanged until 2026-12-11, when ENG-10 (pull request 136, ADR 0104) took the owner's rulings of that day: the app is built, beta-tested and soft-launched on Android first; iOS keeps building for the simulator and becomes a proposed Phase 6 (IOS-01 to IOS-08) that waits for the Apple Developer account (new O-9); Sentry stays on its free Developer plan; Google Play uses a personal account, so QA-10 starts at least 21 days before REL-01; FND-04, FND-05b, BE-16, FE-11, FE-13, WB-01, QA-01, QA-03, QA-04, QA-06, QA-07, QA-10, REL-01, O-2, the cost note, the ENG-10 row, §3.1's stack table, gates G0, G2 and G3 and §9's deadlines row change with it. 2026-12-11, the PM's catch-up fold-in for pull requests 135, 137 and 140, which merged before their fold-ins: rows for ENG-08 (ADR 0101) and ENG-09 (ADR 0102) are added after ENG-05; DS-03's row records its merge; FE-01's done-when says the smoke shell's lint exemption is removed instead of restating ENG-09's rules; gate G0 and the cost note say the merge script is in force. 2026-12-11, BE-02's fold-in (pull request 141): BE-02's row takes BE-20 as its merge-first ticket, its scope per plan D1 and the owner's exception for `rate_limit_windows.key_hash` (ADR 0092 d6); BE-23 is added after BE-20, and FND-07b waits on it before setting `RATE_LIMIT_HASH_KEY`. 2026-12-12, BE-23's fold-in (pull request 144, ADR 0105): the owner's ruling of that day drops the scheduled sweep, so BE-23's row loses "runs on a schedule" and is resized to L, and FND-07b's done-when gains the staging proof that scale to zero empties `rate_limit_windows` and the check that production scales to zero. 2026-12-12, ENG-12 (pull request 146): the owner's feedback of that day adds ENG-12. 2026-12-12, ENG-07's fold-in (pull request 147, ADR 0090 accepted): ENG-07 is added after ENG-05, and BE-03 waits on it and adds its `better-auth` hook entry. 2026-12-12, ENG-13 (pull request 151): the owner's request of that day adds ENG-13. 2026-12-12, ENG-14: the owner's request of that day adds ENG-14. 2026-12-12, ENG-11's fold-in (pull request 154): ENG-11 is added after ENG-10, and ENG-09's row says its lint heap is kept. 2026-12-12, BE-22's fold-in (pull request 155): BE-22 is added after BE-23. 2026-12-12, BE-03's fold-in (pull request 156, ADRs 0106 and 0107 accepted): BE-03 is resized to L and records the owner's rulings; §7's first line gains a third exception, Better Auth's `GET /api/auth/get-session`; BE-16 takes ADR 0011's Google-library check and widens the allowlist. 2026-12-13, CMS-01's fold-in (pull requests 159 to 161, ADRs 0111 and 0112 accepted): §7's first line gains a fourth exception, the console's files at `/console/*`; §3.3 A7's client serves the admin console too, with no `hc`; §3.1's player preview moves to CMS-02. 2026-12-13, BE-13's fold-in (pull request 163, ADR 0114 accepted): BE-13 is split and its quiz sessions move to the new BE-13b, after BE-13; FE-15 waits on BE-13b (ADR 0114 decision 15). 2026-12-14, DS-04's fold-in (pull request 165, ADR 0115 accepted): DS-04's row records its merge. 2026-12-15, DS-06's fold-in (pull request 167, ADR 0116 accepted): DS-06's row records its merge. 2026-12-15, DS-07's fold-in (pull request 168, ADR 0117 accepted): DS-07's row records its merge. 2026-12-15, FE-01's fold-in (pull request 169, ADR 0118 accepted): §2's rule 1 lets a build ticket start once the designs it builds are merged; FE-01 is resized to L, depends on DS-03, DS-04 and DS-05 instead of DS-11, and records its merge; BE-05 depends on DS-04 instead of G1; FE-02 depends on DS-03 instead of DS-11; §2's rule 2 no longer puts the first slice after G1; DS-11 loses the token export. 2026-12-15, FE-02a's fold-in (pull request 176, ADR 0120 accepted), which also catches up BE-05 (pull request 170, ADR 0119 accepted) and FE-01c (pull request 175): BE-05 is L and records its merge; FE-02 is split into FE-02a, FE-02b and FE-02c by `docs/plans/FE-02.md` §7, and FE-02a records its merge; FE-01b and FE-01c are added; FE-03 depends on FE-02b and FE-02c, and FE-06 on FE-02c. 2026-12-16, FE-01b's fold-in (pull request 179): FE-01b's row records its merge. 2026-12-16, the fold-ins of FE-05a (pull request 177) and BE-06 (pull request 178, ADR 0121 accepted): FE-05 is split into FE-05a and FE-05b by `docs/plans/FE-05.md` §10; FE-05a and BE-06 record their merges; FE-07 depends on FE-05b; question statistics move from BE-06 to BE-18. 2026-12-16, BE-26's fold-in (pull request 187): ENG-15, BE-24, BE-25, BE-26, BE-27, FE-22 and FE-23 are added; BE-26's row records its merge. 2026-12-17, the fold-ins of FE-05b (pull request 189, ADR 0122 accepted) and ENG-15 (pull request 190): their rows record their merges. 2026-12-17, BE-13b's fold-in (pull request 191): its row is resized from M to L, because it changes the `sessions` schema, and records its merge. 2026-12-18, the docs update after FE-02b (pull request 192, ADR 0123, the owner's ruling of 2026-12-17 that screens come first): FE-02b becomes the question screen and is resized from L to M; FE-02c becomes Today and the result; FE-03 becomes the timed session and takes the timer and progress components; FE-04 depends on FE-02b, not FE-03, and takes the remaining content blocks. From the owner's ruling on the replay of a daily (ADR 0125): BE-25 is closed, its app work goes to FE-03, FE-16 and FE-12, and FE-15 no longer cites DLY-03. BE-28 (pull request 194) and FE-24 are added. 2026-12-18, FE-24's fold-in (pull request 199): its row records its merge, and BE-29 (pull request 198) is added. 2026-12-18, BE-24's fold-in (pull request 200): its row records its merge. 2026-12-19, the fold-in of FE-04a's review fixes (pull request 203), which also catches up FE-02c (pull request 201, ADR 0126 accepted) and FE-04a (pull request 202), both merged before their fold-ins: FE-02c's row records its merge; FE-04 is split into FE-04a and FE-04b by `docs/plans/FE-04.md`, FE-04a records its merge, and FE-04b takes what FE-04a's review moved to it. 2026-12-20, the fold-in of FE-04b (pull request 206, ADR 0127 accepted), which also catches up FE-25 (pull request 205), merged before its fold-in: FE-04 records FE-04b's merge and its departures; FE-25 is added after FE-24 and records its merge; FE-12 takes the flame-lighting motion of DS-03 12.1. 2026-12-20, ADR 0128 (the owner's direction): no frontend ticket depends on a backend ticket; FE-06, FE-10 to FE-17, FE-19 and FE-20 drop their backend dependencies, FE-06's done-when runs on the fake server, ENG-16 is added for the contracts Today still lacks, and FE-12a and FE-17a take FE-12's and FE-17's parts of Today. 2026-12-20, ENG-16's fold-in (pull request 209): ENG-16 records its merge and ADR 0131 is accepted. 2026-12-20, FE-03's first fold-in (pull request 210): FE-03 records its first pull request and ADR 0129 is accepted. 2026-12-20, the fold-in on pull request 218: FE-03 is done (pull request 214), FE-07 records its merge (pull request 211) and ADR 0130 is accepted, FE-26 records its first pull request and ADR 0132 is accepted, FE-12a is built in FE-26, and FE-29 is added. |
| **Maintained by** | PM / PO |
| **Inputs** | `docs/spec.md` v1.0 (2026-09-27); stack research against primary sources on 2026-11-14 |
| **Covers** | Everything from an empty repository to soft launch (the spec's MVP), then the path to V1: design, mobile app, API, admin console, web pages and content. |

**How to read this.** §1 and §2 say what the plan protects. §3 holds the decisions that set direction. §5 and §6 are the plan itself: phases, gates and tickets. §7 is the definition of done for every ticket. §8 lists what only the owner can decide or do.

Where this roadmap and the spec disagree, §3.3 lists the difference, and the roadmap wins until the spec is revised (FND-06).

---

## 1. What we are building, and what must be true at launch

A daily knowledge habit: two minutes a day, for anyone curious. The owner's top goal is that people come back tomorrow (spec D6).

Five things make the app worth choosing (spec §2). The roadmap is ordered to prove them early.

| # | Differentiator | Where the roadmap proves it |
|---|---|---|
| 1 | A daily ritual: Global Daily, Daily 5, streaks, challenges | Phase 2 builds the Global Daily end to end before anything else |
| 2 | A premium feel: native, fast, tactile | Design is complete before any screen is built; performance budgets block releases from Phase 2 on |
| 3 | Question formats for every field | The question-type registry and rich content blocks are foundations (Phase 0) |
| 4 | Learning, not only scoring | Explanations and sources ship with the first playable question; content review starts in week 1 |
| 5 | Personal | Daily 5 and ratings arrive in Phase 3 (M2) |

**Launch means** the soft-launch gates in spec §3 can be measured: D1 ≥ 35%, D7 ≥ 15%, Global Daily completion ≥ 85%, crash-free sessions ≥ 99.5%, weekly active days ≥ 3.0.

---

## 2. Shape of the plan

Six rules explain every sequencing choice below.

1. **Design first.** No screen and no player-facing behaviour is built before its design is merged: a build ticket waits for the design tickets whose artboards and tokens it builds, not for the design gate (G1). Amended on 2026-12-15 by ADR 0118. Work that design cannot change runs beside the design phase: the repository, pipelines, pure logic packages, content, the API foundations (skeleton, schema, identity, content store) and the internal review tool. The owner approved that last group on 2026-11-14.
2. **The daily loop first.** Once the designs it uses are merged (rule 1), the team builds one thin slice (open the app, play the Global Daily, watch the streak go up) on the real API, with real content, on real devices, and holds it to the performance budgets. Breadth comes after that slice feels right.
3. **Backend now, not later.** The spec planned the backend as a later project for a solo developer (D5). With a team, the larger risk is an app built on assumptions. Streaks, XP and results are server-authoritative, so the loop can't be trusted until the server exists.
4. **Contract first.** Every endpoint is a zod schema in `packages/contracts` before either side implements it. The app, the API and the fake server all parse with the same schemas.
5. **Content is the critical path.** Launch needs ≥ 3,000 human-reviewed questions and ≥ 60 days of daily sets (spec §11.6). Drafting can run in parallel; human review can't. Content starts in week 1 and the review tool is built early.
6. **Boring, portable infrastructure.** One container, plain Postgres, a CDN. Nothing the product couldn't leave in a day.

---

## 3. Decisions

### 3.1 Stack

Versions were verified on npm and vendor docs on 2026-11-14. They are a starting point: check the official docs again on the day you install, and install Expo-managed packages with `npx expo install` so they match the SDK's pins.

**Mobile app (`apps/mobile`)**

| Concern | Choice | Note |
|---|---|---|
| Framework | Expo SDK 58 (58.0.25), React Native 0.88, React 19.3, development builds, TypeScript ~6.0 strict | SDK 58 has been stable since 2026-10-15. It already meets Apple's April 2027 SDK rule. |
| Navigation | Expo Router: NativeTabs (`expo-router/native-tabs`) on iPhone, JavaScript tabs with the app's own tab bar on Android (ADR 0133), native stack, form sheets | |
| Native UI | `@expo/ui`, `expo-symbols`, `expo-glass-effect` | Native chrome, branded content (spec D9) |
| Styling and themes | Unistyles 3.8 on Nitro 0.37 | Themes switch from C++ without re-rendering. Light, dark and high contrast come from `packages/design-tokens`. |
| Animation and gestures | Reanimated 4.7 with Worklets 0.13, Gesture Handler at the SDK's pin | |
| Graphics | Skia 2.14 (`@shopify/react-native-skia`), loaded lazily, for confetti and share cards only | The timer ring is `react-native-svg` plus Reanimated. |
| Lists | FlashList 2.3 | Legend List is the fallback. |
| Session state | XState 5, behind our own versioned persistence adapter | XState 6 is in beta and changes persistence. |
| Server state | TanStack Query 5, persisted to MMKV | |
| App and UI state | Zustand 5 | |
| Storage | MMKV 4.3 for key-value, query cache and the outbox (one key per entry); `expo-secure-store` for tokens | SQLite arrives in V1 with offline packs. |
| API client | A thin client driven by the `contracts` endpoint registry that validates every response at runtime | App binaries lag the server, so types alone aren't enough. |
| Mocks | An in-process fake server injected at the client's transport, shared with tests | Replaces MSW, which has no working React Native path today. |
| Component workbench | A development-only gallery route in the app: every component, in every state built so far (ADR 0123), × theme × text size | Replaces Storybook for now; its on-device UI is broken on current React Native. Revisit at V1. |
| i18n | `expo-localization`, i18next 27 with ICU | |
| Auth (device) | Better Auth Expo client, Google sign-in; `expo-apple-authentication` arrives with iOS (IOS-03) | First integration is tested in BE-03; Better Auth's Expo guide targets an older SDK. |
| Notifications | `expo-notifications`, Expo push service | |
| Analytics and flags | PostHog | |
| Crashes and performance | Sentry (free Developer plan) for crashes; EAS Observe for startup and navigation timing | Observe doesn't replace Sentry yet. GlitchTip is the recorded fallback (ADR 0104). |
| Updates | `expo-updates`, EAS Update, fingerprint runtime versions | |
| Tests | Jest 30 with `jest-expo` 58, React Native Testing Library 14.1, Maestro in GitHub Actions on an Android emulator (EAS Workflows has no Maestro on the free plan) | |

**API and data (`apps/api`)**

| Concern | Choice | Note |
|---|---|---|
| Framework and runtime | Hono 4.13 on Node 26 LTS; one container image running an API process and a worker process | Web-standard handlers keep it portable. Hono 5 is a release candidate: stay on 4. |
| Hosting | Fly.io, at least two machines (512 MB each, in the owner's personal organization), in the region nearest the soft-launch market and the database | A container and Postgres, so the host is replaceable. |
| Database | Postgres on Neon: Launch for production (point-in-time recovery), a free project for staging and the branch per pull request | PlanetScale Postgres is the scale-up fallback. |
| Data access | Drizzle 0.45, SQL-style builder only | Joins, locks and transactions stay explicit. Move to 1.0 before the first production migration if it is stable by then. |
| Jobs and schedules | pg-boss 12, in the same database | Jobs are enqueued inside the business transaction. |
| Cache and rate limits | Postgres plus the CDN. No Redis at MVP. | A league cohort of 30 is an indexed query. Redis is reconsidered for live events (V2). |
| Auth | Better Auth 1.7, pinned exactly: anonymous (guest) plugin, account linking, Google, magic link; Apple arrives with iOS (IOS-03) | All game data is keyed to our own `player_id`. |
| Email | A transactional email service for magic links, chosen in BE-16 from current docs and recorded as an ADR | Not chosen yet. |
| Media | Cloudflare R2; AVIF and WebP variants generated at publish | The 150 KB limit is a publish gate. |
| Edge | Cloudflare in front: CDN, WAF, per-IP rate limits | |
| Search | Postgres full-text search with `pg_trgm` and `unaccent` | |
| Moderation | Generated default usernames, a blocklist, and OpenAI moderation behind our own interface; failures go to a review queue | |
| Publish-time rendering | MathJax to SVG, Shiki for code tokens, `sharp` for images | |
| Errors | RFC 9457 problem details with stable codes, from one error handler | |
| Tests | Vitest 5 against real Postgres (Testcontainers) | |
| Observability | Sentry (free Developer plan), structured logs with a request id, an uptime monitor on UptimeRobot's free plan and cron monitors on Healthchecks.io's free plan | ADR 0104. |

**Web, admin and tooling**

| Concern | Choice | Note |
|---|---|---|
| Web share, landing and legal pages | Expo Router web with server output on EAS Hosting (the free `expo.app` address until a trigger in ADR 0104 buys EAS Starter); Open Graph tags from `generateMetadata()`; share images rendered by the API | Keeps the session UI reusable for in-browser play in V1. |
| Admin console (`apps/admin`) | React Admin SPA on `/admin/*` routes of the same API, which serves it at `/console` (ADR 0112) | Reuses the shared validators and graders. The console draws its own review preview; the player preview, the app's web build in a frame, comes with CMS-02 (ADR 0112). |
| Monorepo | pnpm 11 workspaces, Node ≥ 22.13 | The EAS build image ships pnpm 11. FND-01 fixes one Node version for the workspace. |
| Lint and format | ESLint 9, Prettier | `eslint-config-expo` doesn't support ESLint 10 yet. |
| CI/CD | GitHub Actions for checks and API deploys; EAS Build, Submit, Update and Workflows for the app | |

### 3.2 Alternatives considered

| Decision | Rejected | Why |
|---|---|---|
| Hosting | Cloudflare Workers | The completion write path is a multi-statement transaction with row locks, and jobs must be enqueued inside it. Workers' pooled connections and queues fit that poorly. |
| Framework | Fastify, Elysia, NestJS, tRPC/oRPC | Fastify is a sound fallback. Elysia ties us to Bun, Nest is heavy, and RPC frameworks fight ETag caching, idempotency keys and webhooks. |
| Database | Supabase, Aurora | Supabase charges far more for point-in-time recovery; Aurora is more operations than this team needs. |
| Jobs | BullMQ, Inngest, Trigger.dev | BullMQ needs Redis; the hosted services add cost and a second place where state lives. |
| Styling | NativeWind, plain StyleSheet | NativeWind's Tailwind 4 version isn't stable; StyleSheet with context re-renders on theme change. |
| Web pages | HTML rendered by the API | Simpler today, but the spec needs question types to work on the web (QT-05, A11Y-11) and in-browser play in V1, so web support has to be honest from the start. |
| Mascot runtime | Rive | Its Nitro version range conflicts with Unistyles today. The mascot stays static until that clears (re-check at V1). |

### 3.3 Spec amendments

| # | Spec says | Roadmap says | Reason |
|---|---|---|---|
| A1 | Start on SDK 57, move to 58 when stable (D4, §18.1) | Start on SDK 58 | Stable since 2026-10-15 |
| A2 | Backend is a separate, later project (D5) | The API is built now, in this monorepo | §2 rule 3 |
| A3 | Short-lived access tokens with rotating refresh tokens (SEC-02, §19.2) | Revocable server-side sessions, held in SecureStore | That is how Better Auth works. A guest's identity must outlive any session: see §4.3. |
| A4 | MSW mocks (§18.2, §19.6) | In-process fake server with the same scenarios | §3.1 |
| A5 | Storybook for React Native (§12.9, §18.2, §21.1) | In-app gallery route with the same state × theme × text-size matrix | §3.1 |
| A6 | Redis or Valkey for leagues and rate limits (§19.1) | None until V2 | §3.1 |
| A7 | Hono `hc` client or a fetch wrapper (§18.2) | Registry-driven validating client, for the admin console too (ADR 0112) | §3.1 |
| A8 | Skia draws the timer ring (§18.2) | SVG plus Reanimated; Skia for confetti and share cards | Smaller startup cost |
| A9 | P0 of 3–4 weeks and an MVP of 4–5 months, solo (§22) | The phases in §5 | A team working in parallel |
| A10 | ADR 0008–0012 are cited throughout | This repository starts its own ADR series; FND-06 renumbers the references | Those ADRs belong to an earlier codebase. The behaviours they describe are restated in the spec text. |
| A11 | A neutral birth-year age screen (ONB-06) | Unchanged for now; `expo-age-range` and new age-assurance laws are an open question for counsel (O-7) | New since the spec |
| A12 | Brand name and mascot are open (Q1) | Decided in DS-01, with a trademark check before any store upload | A bundle identifier is permanent once uploaded |
| A13 | 10–15 interviews across the personas (§22, P0) | At least 5 prototype sessions before G1; more sessions follow on real builds in Phase 2 | Enough to catch the large usability problems without holding the gate |

---

## 4. System design

### 4.1 Overview

```
 iOS and Android app ─┐
 Web share pages ─────┼─▶ Cloudflare (CDN, WAF, per-IP limits) ─▶ API  (Hono, Fly.io, ≥ 2 machines)
 Admin console ───────┘                                            │
                                                                   ├─▶ Postgres (Neon): the source of truth
                                                                   │      └─ pg-boss job tables
                                                                   ├─▶ Worker (same image): jobs and schedules
                                                                   └─▶ R2: media and pre-rendered variants ─▶ CDN
```

### 4.2 Repository layout

```
/
├── apps/
│   ├── mobile/            Expo app: iOS, Android, web share and marketing pages
│   ├── api/               Hono API and worker
│   └── admin/             React Admin console (internal)
├── packages/
│   ├── contracts/         zod schemas, endpoint registry, error codes, fixtures, fake server
│   ├── quiz-engine/       question-type schemas, graders, normalization, scoring
│   ├── game-rules/        streak and day-boundary logic, XP, levels, badge rules (pure functions)
│   ├── content-blocks/    block schema and validation
│   ├── content-tools/     content:validate, import, drafting helpers
│   ├── design-tokens/     tokens as data: Unistyles themes, CSS variables
│   └── config/            tsconfig, eslint and prettier presets
├── content/               question drafts and daily sets, as files until the CMS owns them
└── docs/                  spec.md, roadmap.md, traceability.md, adr/, plans/, design/
```

Apps depend on packages; packages never depend on apps. Inside `apps/mobile/src`, the feature layout of spec §18.4 applies: thin route files, one folder per feature with a public `index.ts`, no deep imports across features.

### 4.3 Three flows that must be right

**Guest identity.** Most players never sign in, so the guest account is the account.
- At first launch the app creates a guest player. All game data is keyed to our own `player_id`, never to the auth library's user id.
- A device-held secret in SecureStore can mint a new session at any time, so an expired session never orphans a streak.
- Linking Apple, Google or email merges into the same `player_id` in one transaction.

**Fetching the daily.**
- The Global Daily body is identical for everyone on a date. It is built once and served from the CDN under a URL that includes the date and content version.
- The per-player session is get-or-create, unique on player, date and source, written with `INSERT … ON CONFLICT`. Two devices get the same session.
- The app prefetches today and tomorrow at a randomized time, so local midnight doesn't become a spike.

**Completing a session.**
1. The app writes the completion to its outbox before the first send, and retries with the same `Idempotency-Key`.
2. Before any transaction, the API validates the request, re-grades it with the shared engine against the session's immutable question snapshot, and runs the plausibility checks.
3. In one short transaction it locks the player row and inserts the completion with `ON CONFLICT DO NOTHING`. If the completion already exists, it returns the stored response. Otherwise it appends the XP and streak-day ledger rows, updates the progress snapshot and enqueues follow-up jobs.
4. Streaks derive from the set of credited local dates, so late, duplicate and out-of-order arrivals all converge on the same answer.
5. The worker batches question statistics and rating updates, because everyone answers the same daily questions.

---

## 5. Phases and gates

Week numbers assume the owner answers review requests within one working day. Owner review, device testing and content review set the calendar, not coding speed.

| Phase | Weeks | Outcome | Gate |
|---|---|---|---|
| 0. Foundations | 1–3, beside Phase 1 | Repository, pipelines, logic packages, API foundations, the review tool and the content pipeline exist | G0 |
| 1. Design | 1–3 | Brand, design system and every MVP screen in every state, on the design canvas | G1 |
| 2. The daily, end to end | 4–6 | One real loop on real devices, held to the budgets | G2 |
| 3. MVP breadth | 7–12 | Milestones M1–M5: every MVP requirement built | per milestone |
| 4. Hardening and beta | 13–15 | Checklists, load, security, store compliance, beta on Google Play | G3 |
| 5. Soft launch | 16–21 | 4–6 weeks of measurement in 1–2 markets, on Android | G4 |
| 6. iOS (proposed) | after the Apple account (O-9); no date | iOS device builds, sign-in with Apple, push, universal links, TestFlight and the App Store | none yet |

**G0. Foundations hold.**
- CI runs on every pull request and is optional to merge (ADR 0135). Every merge goes through `scripts/merge-pr.sh`, which warns about a check that isn't green (ENG-08, ADR 0101).
- The native dependency smoke build passes on iOS, Android and web, locally (FND-05), and on EAS for Android and web; on EAS, iOS is a simulator build until the Apple account exists (FND-05b, IOS-02).
- Staging deploys on merge, and the API foundations (BE-01 to BE-04) pass their checks there.
- `quiz-engine` and `game-rules` pass their property tests.
- 300 drafted questions are in the review tool (CMS-01), with the owner.

**G1. Design sign-off.**
- The screen index (`docs/design/screens.md`) maps every MVP requirement that has a user interface to an artboard on the canvas.
- Tokens pass contrast and colour-vision checks in light, dark and high contrast.
- Today, session and results exist at the largest text size.
- The daily-loop prototype has been tried by at least 5 people and the findings are folded in.
- The owner has approved the brand direction and the screens.

**G2. The daily is real.** Measured on a low-end Android reference device (the current iPhone half waits for IOS-06):
- Fresh install to first question, then a completed Global Daily, without an account.
- A daily completed offline syncs later and raises the streak exactly once, including under a storm of duplicate retries.
- Cold start, tap feedback, next-question transition and frame rate meet spec §15.2.
- TalkBack can complete the loop (VoiceOver waits for IOS-06).
- 500 reviewed questions exist and 14 days of dailies are scheduled.
- The owner has played it for three consecutive days and accepts how it feels.

**G3. Ready to launch.**
- Every row of `docs/traceability.md` is done and verified, except the IOS-xx parts of rows, which gate Phase 6.
- Every budget in spec §15.2 is met; the accessibility checklist (A11Y-14) passes.
- The end-to-end suite is green on `main`; the load test and the restore drill have passed.
- The store compliance pack is complete for Google Play (the iOS half is IOS-05).
- ≥ 3,000 reviewed questions and ≥ 60 days of dailies are in place.
- Beta on Google Play shows crash-free sessions ≥ 99.5%.

**G4. Gate to V1** is the spec's: D1 ≥ 35%, D7 ≥ 15%, crash-free ≥ 99.5%, Global Daily completion ≥ 85%.

---

## 6. Tickets

**Owners:** PD product designer, UI UI designer, FE frontend engineer, BE backend engineer, FS fullstack engineer, PM, OWN owner. Where a row names two owners, the first leads.
**Sizes:** S build straight away; M plan first; L plan first, in its own session and branch. `CLAUDE.md` defines the loop each ticket follows.
Tickets that touch the same files run one at a time. Everything else runs in parallel.

**Device passes.** The team drives simulators and emulators. Where a done-when line needs a real device, the engineer proves it on a simulator or emulator and hands over an internal build with a short checklist. The owner, or the device service chosen in O-6, runs the pass, and the PM marks the row verified afterwards.

### Phase 0. Foundations

BE-01 to BE-04 and CMS-01 run in this phase because they have no player-facing screen (§2, rule 1).

| ID | Ticket | Owner | Size | Depends on | Spec | Done when |
|---|---|---|---|---|---|---|
| FND-01 | Monorepo scaffold: pnpm workspaces, TypeScript strict, ESLint 9, Prettier, commit lint, ADR template, one `verify` script | FS | S | approval | §18.3, §18.6 | `pnpm verify` passes; the layout matches §4.2 |
| FND-02 | CI as a required check from the first pull request; branch protection on `main` | FS | S | FND-01 | §21.2 | A failing test blocks a merge |
| FND-03 | ADRs for every row of §3.1 and §3.3 | PM | S | approval | §18.6 | Each ADR states the decision, the alternatives and the consequence |
| FND-04 | Accounts, environments and secrets: EAS, Fly.io (personal organization), Neon (Launch for production, a free project for staging), Cloudflare, Sentry (free Developer plan), PostHog, Google Play (personal account; the owner pays the $25 once, when they open it), a domain (about $0.90 a month, for Cloudflare in front of the API and for email sending), UptimeRobot and Healthchecks.io (free plans); no Apple account (ADR 0104); `development`, `preview`, `production` | FS, OWN | M | O-2 | §21.2, SEC-01 | Secrets live only in platform stores; the README gets a new member running |
| FND-05 | Native dependency smoke build, local half: an empty SDK 58 shell with every planned native library builds and launches on an iOS simulator, an Android emulator and web export, with no account; Android passes the 16 KB page-size check | FE | M | FND-01 | §18.2 | Three green local builds; versions recorded; any incompatibility has an ADR |
| FND-05b | Smoke build, EAS half (the ADRs call it "the EAS half of FND-05"): the same shell builds on EAS with the real identifiers and keys; EAS Observe comes back (ADR 0009); an iOS simulator build on EAS stands in for iOS, and ADR 0010's plugin keeps the Sign in with Apple entitlement out until IOS-02 (the iOS device half, ADR 0104); the shared fixtures of `quiz-engine` run on Hermes | FE | M | FND-05, FND-04, ENG-02 | §18.2, QT-02 | Green EAS builds for Android and an iOS simulator; every shared fixture passes on Hermes on both |
| FND-06 | Spec v1.1: fold §3.3 into the spec and renumber its ADR references; add `link` to §11.3 and say which `alt` and `transcript` is rendered, the block's or the asset's (ADR 0008); drop the STK-03 time-zone credit limit (ADR 0003); fold in the game rules of ADR 0004 | PM | M | FND-03 | — | No spec section contradicts this roadmap or an accepted ADR |
| FND-07a | Staging pipeline, local half (FND-07 was split on 2026-11-23; ADRs written before the split say "FND-07" for both halves): the API container with `/health`, a migration command and the `api-smoke` CI job, with no account and no secret (ADR 0079, 0080) | BE | M | FND-02, ENG-03 | §21.2 | One command builds the image; it runs the pinned Node as a non-root user, answers `/health` with 200 and exits cleanly on SIGTERM; the migration command exits 0 on an empty Postgres and changes nothing on a second run, and a broken migration or an unreachable database stops the smoke before the API starts; `api-smoke` runs on every pull request and on `main`; no secret exists |
| FND-07b | Staging pipeline, hosting half: a merge deploys the FND-07a image to staging, with the migration at release and a database branch per pull request (ADR 0081 is reserved for it) | BE | M | FND-04, FND-07a; BE-23 before `RATE_LIMIT_HASH_KEY` is set | §21.2 | A merge reaches staging on its own; production is promoted by hand; the API accepts traffic only through Cloudflare (ADR 0060); `CLIENT_IP_HEADER` is set to the header the proxy writes; BE-01's probe (`pnpm --filter @repo/api probe`) passes on staging; staging shows that a scale to zero empties `rate_limit_windows`, and production's compute has scale to zero on (ADR 0105) |
| ENG-01 | `content-blocks`: block schema and validation | FS | S | FND-01 | §11.3, QT-04, SEC-08 | Content that isn't structured blocks, or links that aren't https, fail validation |
| ENG-02 | `quiz-engine`: `{type, payload, key}` schemas, graders, answer normalization and scoring for the 5 MVP types | FS | L | ENG-01 | QT-01, QT-02, QT-03, §10.5, D13 | Graders are pure and property-tested against shared fixtures; a sixth type would touch no engine code |
| ENG-03 | `game-rules`: streak day boundary, time-zone credit, DST, freezes, milestones, XP, levels and daily goal as pure functions | BE | M | FND-01 | STK-01, STK-03, STK-04, STK-06, XP-01, XP-02, XP-03, XP-04 | Property tests cover DST changes and time-zone hops; arrival order can't change a streak |
| ENG-04 | `contracts` v0: schemas, endpoint registry, error codes and fixtures for config, identity, content, dailies, sessions and progress. The engine's question, answer and tunables schemas are embedded, not restated (ADR 0020). The session snapshot and the completion carry what `quiz-engine` grades and scores with: per question the difficulty multiplier, the Standard limit and the locale; per session the scoring config and tunables it started with, or a version of them (ADR 0021). Published blocks have their own schema, with math as SVG and code as tokens (ADR 0008). `game-rules` inputs have validation schemas | FS | M | ENG-02, ENG-03 | §19.2, §19.3 | The registry generates OpenAPI 3.1 and every fixture parses with its schema |
| ENG-05 | A `type_answer` key carries `maxTypos` in the contract: `packages/contracts`' published and session question schemas refuse a typed-answer key without it, so no path can reach a device or the grader with the engine's tolerant default (CT-02's review, pull request 16; ADR 0082) | FS | M | ENG-04, CT-02 | QT-03 | A key with no `maxTypos` fails the contract's schemas; every fixture and the content pipeline's built questions pass. Merged as pull request 124 (ADR 0096) |
| ENG-07 | API image budget tooling (issue #129): a root `.pnpmfile.cjs` that keeps dev-only packages out of the production API image, the Dockerfile and root `.dockerignore` changes, and ADR 0090's rules 1 to 4 in `smoke.ts` | FS | M | BE-02 | §7 | CI fails when the API image grows past its image budget or a dev-only package lands in it (runs 48997838136 and 48998317950). Merged as pull request 147 (ADR 0090 accepted): the amd64 image went from 327 MB to 322 MB, and the image budget is 347 MB |
| ENG-08 | Retro guards (the Phase 0 retro, G1 to G3; issue #130): a CI check that fails when two ADRs share a number or one isn't in the register; `scripts/merge-pr.sh`, which merges only the reviewed head, up to date with `main`, with `verify`, `api-smoke` and `adr-numbers` passed on it; a hook that stops a worktree session committing in the root checkout (ADR 0101) | FS | M | ENG-05 | §7 | Each guard fails on a seeded bad case and passes on a good one. Merged as pull request 135 (ADR 0101): from then on every merge goes through `scripts/merge-pr.sh` |
| ENG-09 | Lint for tokens-only styling and i18n-only text (issue #131): local ESLint rules, no new dependency, for `apps/mobile` and, for text only, `apps/admin`; the FND-05 smoke shell's files are exempt by name until FE-01 replaces it (ADR 0102) | FS | M | ENG-05 | §7, L10N-01, A11Y-01 | `pnpm verify` runs both rules; a seeded violation of each kind fails with a clear message; the current code passes. Merged as pull request 137 (ADR 0102). ESLint runs with a 4096 MB heap, kept by ENG-11 |
| ENG-10 | Running cost on a small budget, the error tracker and no Apple account: a research note and ADR 0104, no product code (issue #133; the owner's rulings of 2026-12-11) | FS | M | FND-03 | §3, §15, §21 | Merged as pull request 136 (ADR 0104, accepted with the owner's rulings): Sentry stays on its free plan, Android first, soft-launch cost about $23 to $29 a month |
| ENG-11 | Lint memory headroom on CI (issue #139; proposed by ENG-09) | FS | S | BE-02 | §7 | Lint needs about 2.2 GB of heap and runs with 4096 MB (ADR 0102, decision 7); the README says how to check lint memory after adding a TypeScript project. Merged as pull request 154 |
| ENG-12 | Simple code and short comments in the coding standards (issue #145; the owner's feedback of 2026-12-12) | FS | S | none | none | CS-38 to CS-40 in `docs/coding-standards.md`; `CLAUDE.md`'s verify step and PM review cite them |
| ENG-13 | Skill use in the ticket loop (issue #150; the owner's request of 2026-12-12) | FS | S | none | none | `CLAUDE.md` names `mattpocock-skills:pr` for pull request bodies, has the PM run `mattpocock-skills:domain-modeling` on fold-in wording, and adds a Skills line to the report that the brief asks for and the PM review checks |
| ENG-14 | The developer-experience rule (CS-40) in `CLAUDE.md` (issue #152; the owner's request of 2026-12-12) | FS | S | none | none | Every ticket's verify step checks CS-40 and the PM review flags DX regressions as should-fix |
| ENG-15 | Mobile tests can't be skipped in silence: with a broken `watchman`, Jest in `apps/mobile` prints nothing and exits 0, so `pnpm verify` is green with no mobile test run (issue #181; found by FE-02a, FE-01b and FE-05a) | FS | S | FE-01 | CS-1, CS-40 | On a machine where `watchman` is broken, `pnpm verify` runs the mobile tests and prints their count, or fails. Merged as pull request 190: Jest no longer uses `watchman` |
| ENG-16 | Contracts and fake data for the rest of Today (ADR 0128): the Daily 5 set and its summary, a challenge and the "Your turn" list, and the player's username and avatar, in `packages/contracts` with fixtures and fake-server scenarios; the fake answers `createSession` by its `source` | FS | M | none | D5-01, CHL-01, CHL-03, PRF-05, §9.1 | Each new shape has a schema, a fixture and a scenario; the fake server answers `daily_5` and challenge requests from them; the contract tests pass. Merged as pull request 209 (ADR 0131). The rest of the challenge contract (send, open by code, accept, comparison, blocks) is left for a later ticket |
| ENG-18 | CI is optional to merge (the owner's decision of 2026-12-22): the ruleset on `main` requires no checks, and `scripts/merge-pr.sh` warns about them instead of refusing | FS | S | ENG-08 | §7 | The script's tests show a merge with a warning for each failed, running or missing check, and a refusal for every other rule (ADR 0135) |
| CT-01 | Taxonomy for the 11 launch domains, editorial guidelines, fact-check checklist | PM, OWN | M | approval | §11.4, §11.6 | The owner has approved all three |
| CT-02 | Content pipeline v0: file formats for questions, quizzes, collections and daily sets; `content:validate`; separate drafting and fact-check passes; the file format defaults a typed answer's `maxTypos` to 0, and an author opts in per question (owner ruling, 2026-11-21; CT-01's guidelines, EG-33); lints that flag a typed answer for the reviewer (ADR 0021): an accepted answer within typo distance of another real answer, a grouped number or an initial with no alias, an accepted number outside its tolerance, a rejected entry that equals an accepted one once articles are dropped | FS | L | ENG-02, CT-01 | SAFE-07, A11Y-10, DLY-08, L10N-06 | The validator rejects a question with no source, no alt text or a duplicate answer; a typed answer with no `maxTypos` set forgives no typo; each lint flags its example from ADR 0021 |
| CT-03 | First 300 questions drafted and fact-checked, queued for human review | PM, OWN | L | CT-02 | §11.6 | 300 pass the validator, which means `pnpm content:validate --ready` exits 0, and wait as files until CMS-01 imports them |
| BE-01 | API skeleton: structure, validation from `contracts`, RFC 9457 errors, request ids, Sentry, OpenAPI, route access levels (public, player, admin), per-player rate limiter; `GET /config` with ETag, server time, tunables, flags and `minAppVersion` | BE | M | FND-07a, ENG-04; FND-07b for the staging proof | §19.2, ADM-04 | On staging, `GET /config` parses with `contracts`, answers 304 to a matching ETag, and answers 429 with `Retry-After` over the limit. Merged as pull request 20 on 2026-12-10, with each line proven on the container image in `api-smoke`; the staging run is in FND-07b's done-when |
| BE-02 | Schema v1 and migrations; separate application and migration roles; seed data; a test harness on real Postgres with a query-count helper; the rate limiter's Postgres store behind `RateLimitStore` (ADR 0086) | BE | L | BE-01; BE-20 before it merges | §19.5, PRIV-08 | Migrations are expand-then-contract; personal data sits only in identity and device tables, with the one exception the owner accepted (`rate_limit_windows.key_hash`, ADR 0092 d6); two instances of the app share one rate limit (ADR 0086). Scope (PM ruling on plan D1): BE-02 builds the roles, the rules, the checks and the shared tables (`players`, `rate_limit_windows`, pg-boss's schema); every other §19.5 entity comes with the ticket that builds its write path, as `docs/traceability.md`'s §19.5 row lists. Merged as pull request 141 (ADRs 0091 to 0094, 0098, 0099) |
| BE-03 | Identity: guest player at first launch, auth sessions, the device secret, device registration; first Better Auth and Expo integration test; the `better-auth@1.7.30` entry in `.pnpmfile.cjs` (ADR 0090) | BE | L | BE-02; BE-07 and ENG-07 before it merges | ONB-02, SEC-02 | A guest whose session has expired gets a new one from the device secret and keeps the same `player_id`. Merged as pull request 156 (ADRs 0106, 0107; owner's rulings of 2026-12-12: a third §7 exception, the API on Better Auth 1.7.30 and the app on 1.7.23, guest limits of 600 per 10 minutes per address and 10 refused secrets per 10 minutes per device); resized to L |
| BE-04 | Content store and publish pipeline: import, versioning, math to SVG, code tokens, image variants on R2 | BE | L | BE-02, CT-02, ENG-05; BE-07 before a route of its own takes a body | §11.1–11.3, §15.2 | Publishing a version never changes a session already played; an image over 150 KB can't be published; an import refuses a file whose level is below `ready` (ADR 0082: building a question is not approval). Merged as pull request 157: `content:import` and the publish functions in `apps/api/src/content/`, with no route until CMS-01; ADRs 0108 and 0109; the image budget is 397 MB (ADR 0090) |
| BE-07 | API server limits (BE-01's review, pull request 20; `docs/plans/BE-01.md` §11 item 6): explicit `headersTimeout`, `requestTimeout`, `keepAliveTimeout` and a connection cap, where Node's defaults apply today (60 s, 300 s, 5 s and no cap); a request the adapter refuses itself (`POST /a\b`, `Host: a b`, `OPTIONS *`) is counted, is answered with `Connection: close` and has its body drained within a bound; on SIGTERM, a connection with no response in progress is closed, so a half-sent request head can't hold the stop to its deadline; a test for the start-up line that names the trusted address source, which `src/main.ts` calls with no test | BE | M | BE-01 | — | Each limit is set in code and a test trips it; a refused request is counted and its connection closes; with a half-sent request head open, SIGTERM exits 0 without waiting for the stop deadline; `api-smoke` stays green. Merged before the first route that takes a body has a handler. Merged as pull request 125 (ADR 0095) |
| BE-08 | Crash output carries no error message (ADR 0087's fourth gap; `docs/plans/BE-01.md` §11 item 7): a process-level handler of our own prints a crash's error name and frames and never its message, with and without a DSN, because a message can quote a row and §7 keeps personal data out of logs | BE | S | BE-01 | — | A test crashes the process with an error whose message holds a marker: stderr has the error's name and frames and not the marker, and the exit code is unchanged, with and without a DSN. Merged before BE-02. Merged as pull request 56, with each line proven in `crash.test.ts` |
| BE-20 | The migrate failure line quotes no row values (BE-08's report, proposed ticket 1): `migrate failed: <driver message>` printed the driver's message, so a data migration's cast error could put a row value in the log; the line now names the SQLSTATE and the migration (or the commit) and never the message, and node-pg-migrate's own output passes only where its text is fixed (ADR 0097) | BE | S | BE-01, BE-08 | PRIV-08 | A test fails a migration with an error whose message holds a marker: the output has the SQLSTATE and the migration's name and not the marker, and the exit code is unchanged; node-pg-migrate's failure output holds no marker; `migrate.test.ts` and `api-smoke` stay green. Merged before BE-02. Merged as pull request 123 |
| BE-23 | `rate_limit_windows` rows don't outlive their window, and dumps leave them out (issue #143; the owner's rulings of 2026-12-11 on BE-02's review, finding 5, and of 2026-12-12, ADR 0105): the key hash is pseudonymised personal data (ADR 0092 d6). No scheduled sweep and no pg-boss in the API: BE-02's traffic sweep deletes ended windows, Neon's scale to zero bounds an idle period (FND-07b proves it), and `db:dump` always adds `--exclude-table-data=public.rate_limit_windows` | BE | L | BE-02 | PRIV-08 | After a sweep only live windows remain and the limiter still counts within them; `db:dump`, run as an operator runs it (with a `--`, under a changed `search_path`), holds no `rate_limit_windows` rows. Merged before FND-07b sets `RATE_LIMIT_HASH_KEY` on staging |
| BE-22 | BE-08's follow-ups (issue #132; ADR 0087's known limits): the crash line names a Node code or SQLSTATE; the API refuses to start under a Node flag that prints a crash's message; frames are found without a class's own `toString`; every exit after a handled crash ends with 1 | BE | S | BE-02 | §7 | Each item has a test that fails before the change and passes after it. Merged as pull request 155 (ADR 0087's known limits closed; ADR 0103 not used) |
| CMS-01 | Review queue and question editor on React Admin's stock layout, with admin sign-in, roles and an audit log: see a draft's blocks, options, key, explanation and sources; approve, edit or reject | FS | L | BE-03, BE-04 | ADM-01, SAFE-07, A11Y-10, DLY-08 | A timed review of 20 questions averages under a minute each; nothing publishes without a named reviewer; every action is in the audit log. Pull request 159 merged the API half: staff sign-in, the review queue and its approve, reject, edit and retire under `/admin`, the audit log, and the admin database role; ADR 0111. Pull request 160 merged the console at `/console` (ADR 0112) before its review finished; pull request 161 fixed the review's findings |

### Phase 1. Design

The product designer owns the flows and the prototype sessions; the UI designer owns the screens, the design system and the handoff. Both work on the design canvas, one artboard per screen and state, as mobile designers would: one-thumb reach, two-minute sessions, largest text size first. `docs/design-standards.md` says when a design is done, and an independent critique checks it before the owner sees it (`CLAUDE.md`, step 5).

| ID | Ticket | Owner | Size | Depends on | Spec | Done when |
|---|---|---|---|---|---|---|
| DS-01 | Brand direction: three directions, each with name candidates, personality, mascot concept, palette and type | UI, PD | M | approval | Q1, §12 | The owner has picked one; the name passes a first trademark and store search (O-3) |
| DS-02 | Experience map: first launch, the daily loop, session states, results, challenge send and accept, save-progress prompts, notification primer, account deletion; empty, error, offline and slow states | PD | M | DS-01 | §6, §8, §10.2, ONB-01 | Every flow reaches its end; the first question is on screen within 30 s of first launch |
| DS-03 | Design system: tokens, light, dark and high-contrast themes, and the MVP components of §12.9 in every state | UI | L | DS-01 | §12, A11Y-05, A11Y-06, A11Y-07, A11Y-12 | Contrast and colour-vision checks pass in all three themes. Merged as pull request 140: tokens in `docs/design/tokens.json`, the record in `docs/design/ds-03-design-system.md`, checks in `docs/design/checks/`, the critique in `docs/design/ds-03-critique.md`; the owner's ruling of 2026-12-11 on category inks is spec 1.4 §12.2 |
| DS-04 | Core loop screens: Today with its four daily-card states; the session for each of the 5 question types in every machine state; pause, exit, results sequence, review, share card | UI | L | DS-02, DS-03 | §9.1–9.3, §10, DLY-04, DLY-05, RES-01 | Each state of spec §10.2 has an artboard. Merged as pull request 165: the record in `docs/design/ds-04-core-loop.md`, the critiques in `docs/design/ds-04-critique.md` and `docs/design/ds-04-critique-round-2.md`, the boards on the canvas page "Core loop (DS-04)"; the owner's and PM's rulings of 2026-12-13 and 2026-12-14 are ADR 0115 and spec 1.6 |
| DS-05 | Onboarding and account screens | UI | M | DS-03 | ONB-01 to ONB-09 | Each step of ONB-01 has an artboard; the under-13 and declined-notification paths have one each. Merged as pull request 158: the record in `docs/design/ds-05-onboarding-account.md`, the critique in `docs/design/ds-05-critique.md`, the boards on the canvas page "Onboarding and account (DS-05)"; the owner's and PM's rulings of 2026-12-13 are spec 1.5 Appendix D |
| DS-06 | Explore, search, filters and quiz detail | UI | M | DS-03 | EXP-01 to EXP-05, PLAY-01 | Loading, empty, no-results and offline states each have an artboard. Merged as pull request 167: the record in `docs/design/ds-06-explore.md`, the critiques in `docs/design/ds-06-critique.md` and `docs/design/ds-06-critique-round-2.md`, the boards on the canvas page "Explore (DS-06)"; the owner's and PM's rulings of 2026-12-14 and 2026-12-15 are ADR 0116 and spec 1.7 |
| DS-07 | Compete and challenges, profile and badges, settings, report, block, forced update | UI | M | DS-03 | §6.6, PRF-01, §7.11, SAFE-01, SOC-03 | Every settings group of spec §7.11 and every challenge state has an artboard. Merged as pull request 168: the record in `docs/design/ds-07-compete-profile-settings.md`, the critiques in `docs/design/ds-07-critique-part-a.md`, `docs/design/ds-07-critique-part-b.md`, `docs/design/ds-07-critique-round-2-part-a.md` and `docs/design/ds-07-critique-round-2-part-b.md`, the boards on the canvas page "Compete, profile and settings (DS-07)"; the owner's and PM's rulings of 2026-12-14 and 2026-12-15 are ADR 0117 and spec 1.8 |
| DS-08 | Web share page, landing and legal pages; admin console wireframes | UI | S | DS-03 | WEB-01, WEB-03, ADM-01, ADM-02, ADM-03 | The share page shows its link preview; each admin task in CMS-02 has a wireframe |
| DS-09 | Accessibility pass on every core screen: largest text size, Reduce Motion, screen-reader order and labels; the screen index (`docs/design/screens.md`) mapping every artboard to the requirement IDs it covers | UI | M | DS-04 to DS-07 | §13 | No clipping at 200% text; every control has a label and a state; the index has no MVP requirement without an artboard |
| DS-10 | Clickable prototype of the daily loop, tried by at least 5 people across the personas | PD, OWN | M | DS-04 | §22 (P0) | Findings are written up and folded into the screens |
| DS-12 | Production assets: app icon and splash, 11 domain illustrations, core badge art, static mascot states, avatar parts, the sound set; font and sound licences confirmed for embedding in an app | UI, OWN | L | DS-03 | §12.3, §12.7, §12.8, BDG-01, PRF-05 | Every asset the MVP screens show exists at export size, with its licence recorded |
| DS-11 | Handoff: component, motion and copy specs and assets in `docs/design/` (FE-01 exported the tokens, ADR 0118) | UI | M | G1, DS-12 | §12 | An engineer can build any screen without asking what it looks like |
| DS-14 | Today after a friend's challenge the player lost or drew, and Today on a day that already counts toward the streak | UI | S | ADR 0136, ADR 0137 | CHL-03, STK-01, ADR 0137 decisions 8 and 12 | A loss and a draw are drawn in light, dark and high contrast, on a small phone, at the largest text size and in German; the critique has no open blocker. Merged as pull request 231: the record in `docs/design/ds-14-challenge-lost-or-drawn.md`, the critique in `docs/design/ds-14-critique.md`, the boards on the canvas "Octoday home, from zero"; FE-30 builds it |

### Phase 2. The daily, end to end

| ID | Ticket | Owner | Size | Depends on | Spec | Done when |
|---|---|---|---|---|---|---|
| BE-05 | Dailies: one Global Daily per date; cached body; get-or-create session per player and date, accepting tomorrow; contract shapes finalised against the approved flows | BE | L | DS-04, BE-03, BE-04 | DLY-01, DLY-02, DLY-07, DLY-08, OFF-01 | 50 parallel creates return one session. Merged as pull request 170: ADR 0119, and amended ADRs 0024 and 0108 |
| BE-06 | Completion write path (§4.3): idempotent complete, re-grade, plausibility v0, XP and streak ledgers, percentile, `GET /me/progress`. The endpoint limits the body's size before it parses anything (ADR 0021). `best` streak is stored as a high-water mark, and a milestone once celebrated is never withdrawn (ADR 0004). A completion from a time zone the server doesn't know is credited through a fallback, and the API image tracks current time-zone data (ADR 0005) | BE | L | BE-05, ENG-03 | STK-01, STK-02, STK-03, XP-01, XP-04, DLY-06, OFF-03, OFF-04, SEC-03, SEC-05 | Parallel duplicates create one ledger entry; a completion that arrives two days late credits the right day; an oversized body is refused unparsed; a completion from an unknown time zone is credited. Merged as pull request 178: ADR 0121, and amended ADR 0084 |
| BE-24 | A database that is too slow is answered as "try again": a statement or lock timeout, or over 2 s waiting for a pool connection, answers `503 service_unavailable` with `Retry-After`, in the shared error handler. Today it answers `500 internal_error` and is reported as a crash (issue #182; found by BE-06 and its review). It amends ADR 0121, which states the 500 as a consequence | BE | S | BE-06 | §19.2, OFF-03 | A test that holds the player's lock, and one that takes every pool connection, each get 503 with `Retry-After`; neither is reported as a crash. Merged as pull request 200: the shared error handler tells a timeout by its message, so ADR 0099 and CS-37 are amended with ADR 0121; Better Auth's `GET /api/auth/get-session` still answers its own 500 |
| BE-26 | Database tests that fail at random: the limiter's flood test in `rate-limit-postgres.db.test.ts`, and the Global Daily's query budget in `query-budget.db.test.ts` (issue #186) | BE | S | BE-06 | CS-40 | The cause of each is shown, not guessed, and the API database suite passes 20 times in a row with four runs at once. Merged as pull request 187: the test database runs without autovacuum, and the limiter tests start with their connections open |
| BE-27 | The pool settings test in `roles.db.test.ts` opens a connection inside the limiter pool's 200 ms, so it can fail on a busy machine (issue #188; found by BE-26) | BE | S | BE-26 | CS-40 | With every new database connection delayed by 1 s, `roles.db.test.ts` passes, and the test still checks the limiter pool's 200 ms. Merged as pull request 230: the test checks both pools' limits before it connects, then gives its own limiter pool 20 s to connect |
| BE-28 | The GIF test in `content-publish.db.test.ts` can run past its 30 s limit on a busy runner (issue #193; failed three unrelated branches) | BE | S | BE-04 | §15.2, CS-40 | The cause is shown, not guessed; the picture tests take a small part of their limit; each refusal is still proven. Merged as pull request 194: the test encoded a full-size GIF, 15 s under load, and now encodes a 64 px one |
| BE-29 | The log-line test in `openapi.test.ts` fails when a request takes 1 ms: it expects `durationMs: 0` but reads the real clock (issue #197) | BE | S | none | CS-40 | The test passes however long the request takes, and still checks the whole log line. Merged as pull request 198: the test has a fixed clock |
| FE-01 | App shell: Router with NativeTabs, providers, themes from tokens, fonts, i18n with a pseudo-locale, error boundaries, environment config, feature-flag client with kill switches, Sentry, development menu | FE | L | FND-05, DS-03, DS-04 and DS-05 (navigation) | §8.1, §18.6, L10N-01, L10N-02, L10N-03, L10N-09 | Web export builds in CI; the smoke shell's lint exemption (ADR 0102) is removed and lint stays green; a flag turned off remotely hides its feature. Merged as pull request 169: the evidence in `docs/plans/FE-01-evidence/`; ADR 0118, and amended ADRs 0047 and 0013. L10N-09's durations wait for a polyfill (`Intl.DurationFormat` is missing on Hermes) |
| FE-01b | Native headers and tab bar: headers use the system typeface as DS-03 draws them; Android tab labels stop growing at 1.6×; Android tab icons are not text (issue #173) | FE | S | FE-01, DS-03 | §12.8, A11Y-03, A11Y-06 | At 200% text in `en-XA` no Android tab label is cut off; with Android high-contrast text on, every tab icon is recognisable; headers show the system typeface on both platforms. Merged as pull request 179: the evidence in `docs/plans/FE-01b-evidence/` |
| FE-01c | Sentry events from the app carry no install id: `scrubEvent` removes `contexts.device.id` (issue #174) | FE | S | FE-01 | PRIV-08, ADR 0048 | A test proves the id is removed, and an event sent from the Android app shows no device id and no location in Sentry. Merged as pull request 175 |
| FE-23 | The iPhone large title follows the app's theme: with the app dark and the system light, "Today" is black on near-black (issue #185; found by FE-01b). It is fixed before the theme setting ships (FE-20) | FE | S | FE-01b | §12.8, A11Y-06 | On iPhone, every large and small header title is readable in each app theme under both system themes |
| FE-02a | Core components, part 1 of 3: the gallery route and capture script; Text, Icon, Tappable, haptics, announcements and the stand-in Mascot; Button, Skeleton, EmptyState, ErrorState, Toast, OfflineBanner; the error boundary on ErrorState (issue #63; the split is `docs/plans/FE-02.md` §7) | FE | L | FE-01, DS-03 | §12.9, A11Y-01, A11Y-03, A11Y-04, A11Y-05, A11Y-06, A11Y-07 | Each of these components renders in every state × theme × largest text size in the gallery; the gallery is absent from a production export. Merged as pull request 176: the evidence in `docs/plans/FE-02-evidence/`; ADR 0120, and a third local lint rule (amended ADR 0102) |
| FE-02b | The question screen: from Today, play the Global Daily's `single_choice` questions on the fake server, with the components it shows (Blocks for text and code, QuestionView, AnswerButton, ExplanationPanel), the first states of the session machine and the renderer map. Behind the flag `globalDaily`, off until FE-03, FE-04 and FE-07 are in (issue #171; ADR 0123; `docs/plans/FE-02b.md`) | FE | M | FE-02a, FE-05b, DS-03, DS-04 | PLAY-03, PLAY-06, §9.2, §10.2, §10.4, §11.3 and §12.9 in part, A11Y-01, A11Y-02, A11Y-03, A11Y-04, A11Y-05, A11Y-06, A11Y-07 | From Today, on the fake server, a player answers every `single_choice` question, sees each result and explanation, reaches the end and returns to Today, in light and dark, at the largest text size and with a screen reader. Merged as pull request 192: ADR 0123 |
| FE-02c | Today and the result: Today's real card (available, completed, next unlock with the countdown) and the streak in the header; the result screen with score, marks, time and streak; the finished result kept on the phone until FE-07's outbox holds it. It builds the duration helper, after a probe of unit formatting on Hermes, StatusTag, StreakFlame, DailyCard and ResultSummary in the states these screens reach. The challenge version of ResultSummary goes to FE-17 (issue #172; ADR 0123; `docs/plans/FE-02b.md` §10 and §11) | FE | L | FE-02b, DS-03, DS-04 | §9.1, DLY-04 in part, §12.9, A11Y-01, A11Y-03, A11Y-04, A11Y-05, A11Y-06, A11Y-07, L10N-09 | A player finishes the daily on the fake server and sees the result, and Today shows it as completed, then the countdown. Merged as pull request 201: ADR 0126 |
| FE-03 | The timed session, in two pull requests: the intro, TimerRing, TimerBar, ProgressSegments, points, time's up and sound; then pause, the Leave quiz question, snapshot and resume, and the daily card in progress, which needs FE-02c. It grows FE-02b's session machine to all of §10.2, with timing on the UI thread. It also runs a replayed daily, a session that is neither saved nor sent (ADR 0125) | FE | L | ENG-02, FE-02b | PLAY-03, PLAY-07, DLY-03, DLY-04 in part, §10, §12.9, A11Y-02, A11Y-04, A11Y-08, A11Y-13 | No React render per timer tick; a killed app resumes paused; a replayed daily leaves no snapshot and no outbox entry. Pull request 1 merged as pull request 210 (ADR 0129): the intro, the timer, points, time's up on all five types, sound, the picture wait and the timer setting. Pull request 2 merged as pull request 214: pause, Leave quiz, saved progress and resume, the daily card in progress and the practice replay. Done. |
| FE-04 | Renderers for the 5 question types, with keyboard, screen-reader and non-drag alternatives. The renderer map is keyed by the engine's `QuestionType`, so a type with no renderer fails the build (ADR 0020). The typed-answer field is capped at the engine's `maxResponseLength` (ADR 0021). It also builds the content blocks FE-02b left (images, maths, links, marks, quotes, lists), their zoom view, and Read more in ExplanationPanel. Whichever of FE-03 and FE-04 merges second adds time's up to the new types | FE | L | FE-02b | QT-01, §11.3, PLAY-06, QT-04, QT-05, A11Y-09, A11Y-11, SEC-08 | Every type can be completed by keyboard alone and by screen reader alone. Split into FE-04a and FE-04b by `docs/plans/FE-04.md`. FE-04a merged as pull request 202, with its review fixes in pull request 203. FE-04b merged as pull request 206 (ADR 0127). Departures: the scroll row (DS-03 8.5) shows the platform's focus highlight, not the 3 pt ring, until React Native turns imperative focus on by default; ordering has no dashed drop target, no fade under Reduce Motion and no selection haptic (DS-04 4.2). The owner's device pass for FE-04a and FE-04b is in `docs/plans/FE-04-evidence/README.md` |
| FE-05a | Data layer, part 1 of 2: the validating client with timeout, backoff and 429 handling; the device credential and guest sessions; the fake server; one client suite over the fake and the real API (issue #66; the split is `docs/plans/FE-05.md` §10) | FS | L | ENG-04, FE-01 | ONB-02, SEC-02, SEC-06, §19.6 | The client suite passes against the fake server and against the real API, with the same schemas. Merged as pull request 177: ADR 0122 |
| FE-05b | Data layer, part 2 of 2: guest creation at first launch; query cache persisted to MMKV; offline indicator; scenario switcher; proof that a production build holds no fake; the identity run on simulator and emulator (issue #66) | FS | M | FE-05a, FE-02a | ONB-02, OFF-06, OFF-07, SEC-02, §19.6 | A first launch makes one guest, also when it starts offline; a saved query shows before the first render; the CI export holds no trace of the fake server. Merged as pull request 189: ADR 0122; the owner's device checklist is in `docs/plans/FE-05b-evidence/` |
| FE-24 | On an Android phone in light mode, the offline strip shows a black background and no readable text (issue #195; found in FE-05b's device pass) | FE | S | FE-05b | OFF-06, A11Y-06, §12.9 | The cause is shown, not guessed; the strip has its light surface and readable text each time it appears, also after the theme changes while it is hidden or showing; the owner confirms it on the phone that showed the fault. Merged as pull request 199, before that phone check: the strip kept the colours of the theme it first appeared in, on iPhone too; the evidence in `docs/plans/FE-24-evidence/` |
| FE-25 | Fixes from the independent review of FE-02c, which merged before it (issue #204; `docs/plans/FE-25.md`): the ready announcement only on a date not yet played, the streak header found by `creditedDate`, a damaged kept result dropped without a crash, the countdown card read once at the largest text, and the card changing at 00:00 only once a press ends (DS-04 §4.3 decision 6) | FE | M | FE-02c | DLY-04, STK-03, A11Y-01, A11Y-03 | Each finding is fixed with a test that fails without it, or recorded as a departure. Merged as pull request 205: the flame-lighting motion of DS-03 12.1 moves to FE-12; the owner's device checklist in `docs/plans/FE-25.md` §9 |
| FE-22 | The API URL must be `https` outside development: `apps/mobile/src/lib/env.ts` refuses a plain `http` `EXPO_PUBLIC_API_URL` in staging and production builds, because the client sends the device secret to it (issue #183; found by FE-05a and its review) | FS | S | FE-05a | SEC-02 | A test proves that an `http` URL stops a staging or production build at start-up, and that a local `http` URL still works in development |
| FE-07 | Outbox and prefetch: completions written before the first send and retried under one idempotency key; sync on launch, reconnect and foreground; jittered prefetch of today and tomorrow; optimistic streak; capped offline XP | FS | L | FE-05b | OFF-01, OFF-03, OFF-04, DLY-07, STK-02, XP-04 | A daily played in airplane mode syncs exactly once on reconnect, in an emulator test that kills the app mid-send Merged as pull request 211 (ADR 0130). |
| FE-06 | Today and the Global Daily loop: the four card states, results with score, grid, streak and percentile, pending-sync indicator. It puts the real API, the rank, XP and sync states on the screens FE-02c built | FE | M | FE-02c, FE-03, FE-04, FE-07 | DLY-02, DLY-03, DLY-04, DLY-06, RES-05, §9.1 | The loop completes on simulator and emulator on the fake server, in every state of DS-04 boards 3 and 5 and 17.16 to 17.18 (ADR 0128); its wiring ticket runs it against staging and carries the G2 device pass |
| QA-01 | Harness: Maestro smoke test of the daily loop in GitHub Actions on an Android emulator (EAS Workflows is bought only on a trigger in ADR 0104); a script that records startup, frame and memory figures; the device-pass checklist | FS, OWN | M | FE-06 | §15, §21.1 | Budgets are recorded per build; the owner's device pass fills in the reference-device figures |
| CT-04 | 500 reviewed questions; 14 days of Global Daily sets scheduled | PM, OWN | L | CMS-01 | §11.6, DLY-01 | G2's content check passes |

### Phase 3. MVP breadth

Each milestone ends with a build to internal testers and a PM check against `docs/traceability.md`.

**M1. Onboarding and accounts**

| ID | Ticket | Owner | Size | Depends on | Spec | Done when |
|---|---|---|---|---|---|---|
| BE-10 | Onboarding server side: the age gate, interests stored on the player, and a first-quiz session of 5 easy questions from those interests | BE | M | BE-06 | ONB-01, ONB-06, PRIV-01 | A birth year under 13 is refused and nothing about that player is stored |
| BE-16 | Sign-in and linking: Google and magic link, with the email service (Apple's provider moves to IOS-03); linking merges into the same player; restore on a new device; confirms or replaces the Google sign-in library (ADR 0011, moved from BE-03 by ADR 0106) and widens ADR 0107's allowlist | BE | L | BE-03 | ONB-04, ONB-05, ONB-08 | A linked guest keeps streak and XP; signing in on a second device shows the same progress |
| BE-17 | Usernames and deletion: availability check, filter and moderation; the account deletion job | BE | M | BE-16 | ONB-07, ONB-09, PRIV-02, PRIV-07, SAFE-03 | A blocked word is refused before anyone can see it; a test proves deletion removes every row of personal data |
| FE-10 | Onboarding: welcome, age, interests, first quiz, celebration, notification primer, optional account | FE | M | FE-06 | ONB-01, ONB-02, ONB-06, PRIV-01 | First question within 30 s of first launch on the emulator; the low-end figure comes from the device pass |
| FE-11 | Accounts: the save-progress prompt (first shown on the second streak day), sign-in, username and basic avatar builder, restore, delete account | FE | M | FE-10, ENG-16 | ONB-03, ONB-04, ONB-05, ONB-07, ONB-08, ONB-09, PRF-05, PRIV-02 | A guest with a 2-day streak signs in with Google and with a magic link and keeps it (the Apple button is IOS-03); delete account ends on the welcome screen with local data cleared |

**M2. Progress and retention**

| ID | Ticket | Owner | Size | Depends on | Spec | Done when |
|---|---|---|---|---|---|---|
| BE-11 | Progress: levels, daily goal, earned freezes, milestones; the badge award engine with streak, perfect-score and topic-mastery badges | BE | L | BE-06 | XP-02, XP-03, STK-04, STK-06, BDG-01 | A missed day with a freeze held keeps the streak; a milestone awards its badge exactly once |
| BE-18 | Daily 5: player and question ratings; question statistics, from the answers BE-06 stores; selection of 5 from the player's interests at the ~70% target; sessions that accept tomorrow for prefetch | BE | L | BE-10, BE-11 | D5-01, D5-02, OFF-01, §11.5 | Simulated players of different skill each get sets predicted near 70%; no question repeats within 30 days |
| BE-12 | Notification preferences and the push sender job (batches, receipts, retries) | BE | M | BE-03 | NTF-02, NTF-04 | A revoked token stops receiving within a day |
| FE-12 | Progress UI: XP bar, level, goal ring, streak states, badges, celebrations, the full results sequence, the Daily 5 card with prefetch, and its replay (ADR 0125); the save-progress prompt on a first badge; the flame-lighting motion of DS-03 12.1, played when Today is next seen (moved from FE-25); its part on Today is FE-12a (ADR 0128) | FE | L | ENG-16 | DLY-03, XP-02, XP-03, STK-06, BDG-01, RES-01, D5-01, D5-02, OFF-01, ONB-03 | Reduce Motion replaces every celebration with a fade; Daily 5 plays in airplane mode |
| FE-12a | Today's goal ring and Daily 5 card, on the fake server (ADR 0128): the ring from `Progress.xp.today` and the daily goal, the Daily 5 card in its states, and the goal picker of DS-04 board 6 | FE | M | ENG-16 | DLY-03, D5-01, §9.1 | Every state of DS-04 boards 1, 2 and 6 for the ring and the Daily 5 card shows on the fake server, in light and dark, at the largest text and with a screen reader Built in FE-26's first pull request (218). |
| FE-26 | Finish Today on the fake server (issue #212, ADR 0128, `docs/plans/FE-26.md`), in three pull requests: 1) More for today, the Daily 5 card and an unranked Daily 5, the goal ring and picker, the username card and screen, and Today's loading, slow and couldn't-load states; 2) "Your turn" and Continue; 3) the sync rows, Try now with `Retry-After`, the rank and the corrected streak | FE | L | ENG-16, FE-03, FE-07 | DLY-03, DLY-04, D5-01, XP-03, ONB-07, §9.1 | Every Today module of spec §9.1 shows in each of its states on the fake server, in light and dark, at the largest text and with a screen reader; modules load and fail alone (ADR 0132). Pull request 1 merged as pull request 218. |
| FE-29 | Send a finished Daily 5 through the outbox and earn its XP, on the fake server (issue #219, found in the review of pull request 218) | FE | M | FE-26, FE-07 | D5-01, XP-03, PLAY-07 | A finished Daily 5 is sent once through the outbox, credits the goal ring and leaves the streak alone; one left midway shows under Continue. |
| FE-13 | Notifications on Android through FCM (iOS push through APNs is IOS-02): primer after the first completed quiz, channels, local streak reminder, quiet hours, actions that deep-link into a session | FE | M | none | NTF-01, NTF-02, NTF-03, NTF-04, NTF-05 | The reminder is cancelled once the player has played |

**M3. Explore and play**

| ID | Ticket | Owner | Size | Depends on | Spec | Done when |
|---|---|---|---|---|---|---|
| BE-13 | Catalogue: domains, topics, quizzes and collections with cursor pagination and ETags; region tags | BE | L | BE-04 | EXP-02, EXP-05, L10N-06 | Each list endpoint stays inside its query budget; a cursor stays stable while content is published. Pull request 163 (ADR 0114); quiz sessions moved to BE-13b |
| BE-13b | Quiz sessions: the `quiz` branch of `createSession` in Standard, Relaxed and Practice, on BE-05's session table; a quiz session's `expiresAt` | BE | L | BE-05, BE-13; BE-06 before Practice | PLAY-02 | A quiz session can be started in each of the three modes and graded as its mode says; Practice earns half XP, rounded down, and no streak credit (spec PLAY-02, STK-01). Merged as pull request 191: ADR 0124 |
| BE-25 | Practice replay of a finished Global Daily (issue #184; found by BE-06's plan): a ruling on how a replay works, then its session shape | PD, BE | M | BE-13b | DLY-03, PLAY-02 | Closed on 2026-12-17 by the owner's ruling, with no backend work: a replay stays on the device (ADR 0125). The app work is in FE-03, FE-16 and FE-12 |
| BE-19 | Search and ranking: typo-tolerant search over quizzes and topics; rule-based ranking with ~20% exploration | BE | M | BE-13 | EXP-03, EXP-06 | A one-letter typo still finds the quiz; about one result in five lies outside the player's interests |
| BE-14 | Safety: reports with acknowledgement; automatic suspension of a question on a high report rate | BE | M | BE-06 | PLAY-05, SAFE-01, SAFE-05, SAFE-07, PRIV-07 | A suspended question is never served again until reviewed |
| FE-14 | Explore: header search, interest chips, category grid, collections, domain to topic to quiz lists, filter sheet | FE | L | none | EXP-01, EXP-02, EXP-03, EXP-04, EXP-05 | Lists hold 60 fps on the emulator; the low-end figure comes from the device pass |
| FE-15 | Quiz detail; Standard, Relaxed and Practice modes; leave and resume; Continue on Today | FE | M | none | PLAY-01, PLAY-02, PLAY-07 | A Relaxed quiz shows no timer and gives full XP; a quiz left midway appears under Continue on Today (a challenge stays in "Your turn", spec §9.1) |
| FE-16 | Results actions, the review screen and the report sheet, with Report a problem in ExplanationPanel; "Play again for practice" at the end of a daily's review, and the two actions of its results (ADR 0125) | FE | M | FE-03 before the replay | DLY-03, RES-02, RES-03, PLAY-05, SAFE-01, SAFE-05 | A report is acknowledged in the app; the review shows each question with the player's answer, the correct answer, the explanation and its sources |

**M4. Challenges, sharing and web**

| ID | Ticket | Owner | Size | Depends on | Spec | Done when |
|---|---|---|---|---|---|---|
| BE-15 | Challenges: create, fetch by code, accept, identical question snapshot, comparison, 72-hour expiry enforced on read, "your turn" push, challenge badges; blocks | BE | L | BE-06, BE-12 | CHL-01, CHL-03, CHL-05, BDG-01, SOC-03, SAFE-02, PRIV-07 | A blocked player can't challenge, view or appear; an expired challenge can't be accepted |
| FE-17 | Challenges: send, the "Your turn" inbox on Today and Compete, comparison, rematch and challenge back; block and the blocked list; the save-progress prompt on a first challenge; its part on Today is FE-17a (ADR 0128) | FE | L | ENG-16 | CHL-01, CHL-03, CHL-05, PLAY-07, SOC-03, SAFE-02, ONB-03 | Two emulators complete a challenge and a rematch; each card state (your turn, in progress, waiting, won, lost, expired) can be reached; a challenge left midway resumes until its `expiresAt` |
| FE-17a | Today's "Your turn" module, on the fake server (ADR 0128): the challenges waiting for the player, the one-line row at the largest text, and the module collapsed offline | FE | M | ENG-16 | CHL-03, §9.1 | Every state of DS-04 boards 1.4, 2.2 and 5.4 for "Your turn" shows on the fake server, in light and dark, at the largest text and with a screen reader |
| FE-18 | Share card: image and text versions, spoiler-free | FE | M | FE-06 | DLY-05 | Neither version contains an answer; both go through the system share sheet |
| WB-01 | Android App Links (iOS universal links are IOS-04), share pages with Open Graph images on the free `expo.app` address, deep-link validation | FS | L | BE-15 | CHL-02, WEB-01, SEC-07, NTF-05 | A link opens the app when installed and the web page otherwise; a link never acts without a tap |
| WB-02 | Landing page, legal pages and the published support contact | FS | S | DS-08 | WEB-03, PRIV-09, SAFE-04 | Every legal link in the app resolves; the support contact matches the store listing |

**M5. Profile, settings, compliance and operations**

| ID | Ticket | Owner | Size | Depends on | Spec | Done when |
|---|---|---|---|---|---|---|
| FE-19 | Profile: identity, stats, badge shelf | FE | S | none | PRF-01 | Stats match `GET /me/progress` for each scenario player in the fake server |
| FE-20 | Settings: every MVP group of spec §7.11, with the larger AnswerButton of A11Y-12 | FE | L | none | §7.11, A11Y-08, A11Y-12, L10N-03, PRIV-04, PRIV-09, SAFE-04 | Each setting survives a restart and takes effect without one; the timer setting never changes a score (D13) |
| FE-21 | Analytics events with consent, EAS Observe, the forced-update screen | FE | M | FE-01 | §20, §21.2, PRIV-04 | No event carries personal data; with consent off nothing is sent; the update screen never interrupts a quiz |
| CMS-02 | Admin v1: quiz and collection assembly, daily-set scheduler with a 14-day preview, moderation queue, remote config and flags, player preview through the app's web build | FS | L | CMS-01, BE-14, FE-04 | ADM-02, ADM-03, ADM-04, SAFE-05 | A scheduled set appears in the app on its date; a report can be resolved from the queue |
| QA-02 | Release pipeline: EAS Update channels, fingerprint runtime versions, a rollback that has been rehearsed, staged rollout | FS | M | FE-21 | §21.2 | A bad update is rolled back in a drill |
| QA-03 | Store compliance pack for Google Play: Data safety form, age rating, review notes (the privacy manifest and App Store labels are IOS-05) | PM, FS | M | FE-20 | PRIV-05, PRIV-07, SAFE-04 | Someone who has never seen the app can complete the Google Play forms from the pack (the App Store forms are IOS-05) |
| CT-05 | 1,500 reviewed questions; at least 100 quizzes across the 11 domains and the three launch collections (quiz counts are PM targets) | PM, OWN | L | CT-04 | §11.6, EXP-01 | Reached by the end of M3; quiz covers use the category colour and illustration |
| CT-06 | 3,000 reviewed questions across 11 domains; at least 250 quizzes; 60 days of dailies scheduled | PM, OWN | L | CT-05, CMS-02 | §11.6, L10N-11 | G3's content check passes |

### Phase 4. Hardening and beta

| ID | Ticket | Owner | Size | Spec | Done when |
|---|---|---|---|---|---|
| QA-04 | Accessibility release checklist: TalkBack, largest text, Reduce Motion, keyboard (VoiceOver is IOS-06) | FE, PM, OWN | M | A11Y-14, §13 | Every flow passes on Android in the owner's device pass |
| QA-05 | Pseudo-localization pass | FE | S | L10N-02 | No clipped or hard-coded text |
| QA-06 | Performance pass on the Android reference devices (the iPhone and iPad budgets are IOS-06) | FE, OWN | M | §15.2 | Every Android budget met, with numbers recorded from the device pass |
| QA-07 | End-to-end suite, run in GitHub Actions on an Android emulator: onboarding to first quiz, Global Daily, challenge link, resume, offline to sync, account deletion | FS | M | §21.1 | Green on `main` |
| QA-08 | Security and privacy review: authorisation on every route, rate limits, deep links, secrets, data minimisation | BE, PM | M | SEC-01, SEC-03, SEC-07, PRIV-08 | No open high or medium finding |
| QA-09 | Load and recovery: 100 completions/s and 500 reads/s for 30 minutes; duplicate storm; restore drill | BE | M | §15.4 (the figures are PM targets) | p95 under 300 ms, zero duplicate ledger rows, a restore that works |
| QA-10 | Beta on Google Play: internal testing, then the closed test (at least 12 testers for 14 days), then production access (up to 7 days of review), then the fix list; starts at least 21 days before REL-01 (TestFlight is IOS-07) | FS, OWN | M | §21.1 | Crash-free sessions ≥ 99.5% |

### Phase 5. Soft launch

| ID | Ticket | Owner | Done when |
|---|---|---|---|
| REL-01 | Staged rollout on Google Play in the chosen markets (O-5), English only (L10N-11); the App Store release is IOS-08 | FS, OWN | Live at 100% with no rollback |
| REL-02 | Weekly reading of the spec §3 metrics; decision at G4 | PM, OWN | V1 starts, or the loop is reworked |

### Phase 6. iOS (proposed)

Proposed by ENG-10 (ADR 0104) and not yet approved by the owner as scheduled work. It starts when the owner buys the Apple Developer account (O-9). Until then iOS builds for the simulator only. One codebase means none of it is a rewrite; the risk is iOS-only defects found late.

| ID | Ticket | Owner | Size | Depends on | Spec | Done when |
|---|---|---|---|---|---|---|
| IOS-01 | Apple Developer account and signing: the App Store Connect record, certificates and profiles through EAS, and the Services ID and key for Sign in with Apple | FS, OWN | S | O-9 | §21.2 | EAS can sign an iOS build for a device; no key is in the repository |
| IOS-02 | iOS device builds and push (FND-05b's iOS device half, FE-13's iOS half): an EAS device build with the real identifiers, ADR 0010's plugin removed so the Sign in with Apple entitlement is back, EAS Observe on iOS, an APNs key, and the iOS notification categories | FE | M | IOS-01, FND-05b, FE-13 | §18.2, NTF-02 | A green EAS iOS device build; every shared fixture passes on Hermes on it; a push arrives on a device and each category toggles |
| IOS-03 | Sign in with Apple: Better Auth's Apple provider in BE-16's flow and the button beside Google in FE-11 | BE, FE | L | IOS-01, BE-16, FE-11 | ONB-04, PRIV-06 | A linked guest keeps streak and XP; signing in on a second device shows the same progress; the Apple option appears wherever Google does |
| IOS-04 | Universal links: associated domains and the apple-app-site-association file on the share-page host | FS | M | IOS-01, WB-01 | CHL-02 | A link opens the app when installed and the web page otherwise; a link never acts without a tap |
| IOS-05 | iOS store compliance: the privacy manifest, App Store privacy labels, Apple's age-rating answers (due 2027-01-12 if the phase starts before then) and review notes | PM, FS | M | IOS-01, QA-03 | PRIV-05 | Someone who has never seen the app can complete App Store Connect's forms from the pack |
| IOS-06 | iOS device passes: VoiceOver, largest text, Reduce Motion, and the iPhone and iPad performance budgets (oldest and current iPhone, one iPad) | FE, OWN | M | IOS-02, QA-04, QA-06 | A11Y-14, §15 | Every flow passes on iOS in the owner's device pass; every iOS budget met, with numbers recorded |
| IOS-07 | Beta on TestFlight; fix list | FS, OWN | M | IOS-02 to IOS-06 | §21.1 | Crash-free sessions ≥ 99.5% on iOS |
| IOS-08 | App Store release: submission, review and the App Store's phased release | FS, OWN | M | IOS-07 | §21.2 | Live at 100% with no rollback |

---

## 7. Engineering guardrails

These are the definition of done. A ticket that breaks one isn't finished. The reviewer checks the ones that apply.

**Architecture and reuse**
- An endpoint exists in `packages/contracts` before the API or the app implements it. There are four exceptions, and all stay outside the registry: an operations probe such as `/health` (ADR 0079), `/openapi.json`, the document that describes the registry (ADR 0085), Better Auth's `GET /api/auth/get-session`, behind an allowlist of one that BE-16 widens with its sign-in routes (ADR 0107), and `/console/*`, the admin console's built files (ADR 0112).
- Grading, scoring, streak and XP logic live in shared packages and nowhere else. The server's result is authoritative; the app's is optimistic.
- A component is built once, in the design system, and shown in the gallery. Screens compose components.
- Colours, spacing, radii and font sizes come from tokens; user-facing text comes from i18n. Lint enforces both.
- A significant decision gets an ADR in the same pull request.
- Every new feature sits behind a flag, and every risky surface has a kill switch.

**Data, queries and concurrency**
- Each endpoint has a query-count budget asserted in a test, so an N+1 fails CI.
- A new query on a table expected to pass 100,000 rows ships with its index and an `EXPLAIN (ANALYZE, BUFFERS)` on seeded data.
- Lists use cursor pagination. `OFFSET` isn't used.
- One transaction per command: lock the player row first, keep it short, make no network call inside it.
- Get-or-create is `INSERT … ON CONFLICT`, backed by a unique constraint.
- Every replayable endpoint stores and replays its response by `Idempotency-Key`; the same key with a different body is rejected.
- XP, streak and (later) wallet changes are append-only ledger rows with unique natural keys.
- Each write path has a test that fires parallel duplicates and asserts one effect.
- Migrations are expand, migrate, contract, with indexes built concurrently.

**Caching**
- Versioned content is served under immutable URLs with an ETag equal to its version. It changes by publishing a new version, never by purging.
- Per-player responses are `private`. Nothing personal is cached at the CDN.
- `/config` is revalidated with its ETag; a running session keeps the values it started with.

**Performance and scale**
- The budgets in spec §15.2 block a release. They are measured on the low-end Android reference device.
- Animation runs on the UI thread. The timer causes no React render per tick. With a screen reader on, the timer's accessible value may update once a second (spec §10.3).
- Startup does only what the first frame needs; analytics, prefetch and heavy scenes come after.
- Question images are at most 150 KB at device width.
- The app adds jitter to prefetches and to refetches after a push burst.

**Security and privacy**
- Every route declares itself public, player or admin. Object access filters by `player_id` inside the query, and a test proves another player's id is refused.
- The application's database role can't alter the schema. Secrets live only in platform secret stores, never in the app bundle.
- Rate limits apply per IP at the edge and per player in the API; every 429 carries `Retry-After`. Guest creation is limited hardest.
- Personal data is confined to identity and device tables, is never written to logs or analytics, and is covered by a tested deletion job. Export follows in V1.
- Content renders from structured blocks only. Links are https and open in the in-app browser.
- Users never exchange free text (SOC-04). Usernames are filtered before anyone else sees them.
- Purchases never affect ranked outcomes (MON-04).
- Admin actions are written to an audit log.

**Availability and recovery**
- The API runs on at least two machines behind health checks and deploys without downtime.
- The daily loop keeps working when the API is down: dailies are prefetched and results wait in the outbox.
- Production has point-in-time recovery and a weekly dump to R2. A restore is rehearsed before launch.
- Target for soft launch: 99.9% monthly API availability.

**Quality**
- Logic is written test-first. `pnpm verify` is green before a report.
- User-interface work is run on an iOS simulator in light and dark at the largest text size, and on an Android emulator in its default theme, before a report. Android gets the full set too when the ticket touches platform-specific code or is L.
- Interactive components expose role, label and state, and a test asserts them.
- A pull request covers one ticket and cites its requirement IDs.

---

## 8. Owner decisions and actions

| # | Needed | By |
|---|---|---|
| O-1 | Approve this roadmap: scope, order and stack | Before any ticket starts |
| O-2 | Open or share accounts: Google Play Console (a personal account; the owner pays the $25 once, when they open it), GitHub, Expo, Fly.io (a personal organization), Neon, Cloudflare and a domain (about $0.90 a month; Cloudflare in front of the API and email sending need it), Sentry (the free Developer plan), PostHog, OpenAI, an email-sending service, Healthchecks.io and UptimeRobot, on free plans wherever ADR 0104 allows. Authorize the GitHub and Expo connectors for the team. The Apple Developer account no longer comes first: Sign in with Apple waits for the iOS phase, and ADR 0010's plugin keeps its entitlement out of the simulator build. | FND-04 |
| O-3 | Pick the brand direction and name; arrange a trademark check; approve any paid font, sound or illustration licence | DS-01, week 1; the check before any store upload |
| O-4 | Name the human reviewer or reviewers for content and the hours per week; decide the content source and licensing (spec Q8) | CT-01, week 1 |
| O-5 | Choose the soft-launch markets (spec Q2). This also fixes the hosting region. | FND-04 |
| O-6 | Provide the reference devices (spec §15.1) or approve a device-testing service. The team can only drive simulators and emulators. | FE-06, about week 6 |
| O-7 | Legal: privacy policy, terms, community guidelines; counsel's view on age-assurance rules for a 13+ app (A11) | M5 |
| O-8 | Review turnaround: design reviews, content review and device passes within a working day keep the calendar in §5 | Throughout |
| O-9 | Buy the Apple Developer account ($99 a year) when it is affordable, to start the iOS phase (Phase 6). No date is set (ADR 0104, ruling of 2026-12-11) | Before IOS-01 |

Fixed running cost at soft launch, Android only, from list prices read on 2026-12-11 (ADR 0104), is about $23 to $29 a month, domain included: Neon Launch for production about $20 and Fly.io's two 512 MB machines $2 to $7. The domain is about $0.90 a month. Everything else runs on a free tier, plus Google Play's $25 once. The Apple Developer account adds $99 a year (about $8.25 a month) when the iOS phase starts. O-5's region can move Fly.io's price by up to about 27%. Each paid step up and its trigger are in ADR 0104. The repository stays private on GitHub Free, which can't enforce required checks, so ADR 0071's ruleset and ADR 0090's decision 6 are enforced by `scripts/merge-pr.sh` (ENG-08, ADR 0101).

---

## 9. Risks

| Risk | Mitigation |
|---|---|
| **Content review is slower than the build.** 3,000 questions need a human each. | Content starts in week 1; the review tool is built in Phase 2; targets are staged (300, 500, 1,500, 3,000). If review lags, launch scope shrinks before quality does. |
| **A library isn't ready for React Native 0.88.** Several have no explicit statement yet. | FND-05 builds every planned native library in week 1, before anything depends on them. |
| **The daily loop works but doesn't feel premium.** | G2 puts the loop on a low-end device in week 6, and the owner signs off on feel before breadth starts. |
| **Guest progress is lost** on session expiry or account linking. | §4.3; BE-03 and BE-10 each carry a test for it. |
| **Duplicate or late completions corrupt streaks.** | Idempotency, ledgers and date-set streaks (§4.3); the duplicate-storm test gates G2 and G3. |
| **Store and platform deadlines.** Google Play requires 16 KB page support for updates from 2027-02-01; Apple's new age-rating answers are due 2027-01-12 (they wait for the iOS phase, IOS-05); a personal Play account needs a closed test of at least 12 testers for 14 days before production access (verified 2026-12-11). | FND-05 checks 16 KB; QA-03 covers the forms; beta starts in week 13, not at the end, and QA-10 starts at least 21 days before REL-01. |
| **Age-assurance law changes** for apps with usernames. | O-7; `expo-age-range` is available if counsel says it is needed. |
| **Vendor change or outage.** | A container and plain Postgres: the host and the database provider are replaceable. |
| **Dependencies move.** Hono 5, Drizzle 1.0 and XState 6 are all close. | Pin versions; one upgrade window per phase; adapters around auth, persistence and moderation. |
| **Scope creep into V1.** | `docs/traceability.md` lists MVP requirements only. Anything else needs a roadmap change approved by the owner. |

**Lessons carried over from the earlier prototype of this spec**, as cautions only (none of its code is used): no visual design pass was ever scheduled; content reached 1% of the target; CI existed but never ran on a pull request; the component workbench never rendered on a device; an update runbook was written for a feature that wasn't installed. G0 to G3 check behaviour on devices and in pipelines, not documents.

---

## 10. After soft launch

V1, V2 and V3 keep the scope of spec §22. V1 is planned in detail only after G4, with real retention data. Three things are already known:

- **Leagues** stay in Postgres (A6).
- **RevenueCat** stays on its 10.x line until 11 supports Expo.
- **Passkeys** need a spike: the auth library documents browser WebAuthn only.
