# ENG-10. Running cost on a small budget, the error tracker, and no Apple account

| | |
|---|---|
| **Ticket** | `ENG-10`, issue #133. A research spike: no product code |
| **Date** | 2026-12-11 |
| **Decision record** | ADR 0104 (Proposed), for the owner's grilling session |
| **Read first** | Roadmap §3.1, §5, §8 (O-2 and the cost note); spec §3, §15, §17.2, §21; ADRs 0006, 0009, 0010, 0048, 0066, 0079, 0087, 0090 |

## Summary

- **Error tracker.** Keep Sentry, on its free Developer plan. It is the only free option that covers the app's native crashes, the API and the crash-free-sessions figure that gates G3 and G4. GlitchTip is the open-source fallback: our reporter (ADR 0087) speaks Sentry's protocol, so switching the API is a DSN change. GlitchTip doesn't count sessions, so that figure would then come from Play's Android vitals. Bugsink can't read React Native's native crashes, and its licence isn't open source.
- **Running cost.** About **$23 to $29 a month** at soft launch, Android only, against the roadmap's $70. Almost all of it is Neon for production (about $20) and Fly.io for two machines ($2 to $7). Everything else fits a free tier. Adding iOS later costs $99 a year (about $8.25 a month). The free tiers most likely to run out first are EAS (1,000 update users, no Maestro, no custom web domain) and Resend (100 emails a day).
- **No Apple account.** Android works end to end: EAS builds, Play testing and release, push through FCM, Google sign-in, App Links. On iOS, simulator builds work locally and on EAS. Sign in with Apple, push, universal links, device builds from EAS, TestFlight and the App Store all wait for the account. The proposed plan ships on Android first and treats iOS as its own later phase. Google Play's closed test (12 testers for 14 days) then sets the beta's length.

## How this was researched

Every figure comes from the vendor's own pricing or docs page, read on 2026-12-11, cited where it is used, and listed under Sources. Where a page didn't say, this note says "not stated" and doesn't guess. Three findings are our own measurements, not documentation:

- **GitHub Actions use.** 54 workflow runs from 2026-12-01 to 2026-12-11 billed 210 minutes, with each job's time rounded up to the whole minute. That is about 3.9 minutes a run for the two jobs together (`verify` and `api-smoke`), or about 570 minutes a month at the current pace. Measured with `gh api …/actions/runs/<id>/jobs`.
- **Rulesets on this repository.** `gh api repos/dilipbk/daily-quiz/rulesets` answers 403: "Upgrade to GitHub Pro or make this repository public to enable this feature." The repository is private (`gh api repos/dilipbk/daily-quiz --jq .visibility`).
- **`posthog-node` 6.9.0** installs 2 packages and 6.7 MB (`npm install`, `du -sh node_modules`). `@sentry/node` 11.24.0 is about 55 MB of the API image's `node_modules` (ADR 0090).

---

## 1. Error tracker

### What we need from it

- **App crashes:** native crashes on iOS and Android as well as JavaScript errors, with Hermes source maps, iOS dSYMs and Android R8 mappings.
- **API errors:** reported through `ErrorReporter` (ADR 0087).
- **The crash-free-sessions figure.** G3 needs at least 99.5% in beta, and G4 and spec §3 use the same figure. ADR 0048 says G3 reads it from Sentry.
- **Uptime and cron monitors** for `/health` and the scheduled jobs (ADR 0066). The daily has to exist before the first local midnight on Earth.
- **No personal data** (PRIV-08, roadmap §7).

### The options

| | Sentry, free Developer plan | GlitchTip | Bugsink | PostHog error tracking | Firebase Crashlytics |
|---|---|---|---|---|---|
| **App SDK** | `@sentry/react-native`, with an Expo plugin; native crashes on both platforms [S1] | The same `@sentry/react-native`; captures native iOS and Android crashes [G2] | Accepts Sentry SDKs. React Native isn't on its SDK list. Native crashes come only as minidumps, and Android tombstones and Apple crash reports are "not supported" [B2, B4] | Its own `posthog-react-native`. Native crashes need a plugin (React Native 0.75+, iOS 15+, Xcode 26+) [P2] | `@react-native-firebase/crashlytics`. The Expo config plugin covers only part of the Android setup [F2] |
| **API SDK** | `@sentry/node`, as today | `@sentry/node`, as today [G3] | `@sentry/node` (JavaScript and Node are listed) [B2] | `posthog-node` with exception autocapture [P4] | None: mobile only [F1] |
| **Free limits** | 5,000 errors a month, 1 seat, 30 days, 1 cron monitor, 1 uptime monitor [S2] | Hosted: 1,000 events a month, 30 days. Self-hosted: no limits [G1] | Hosted: 15,000 events a month, 1 user, 5,000 events kept. Self-hosted: no limits [B1] | 100,000 exceptions a month; events kept for a year [P1] | No charge; no quota stated [F1] |
| **Next step up** | Team, $29 a month, 50,000 errors [S2] | Hosted Small, $15 a month, 100,000 events [G1] | Hosted, €16 a month for 75,000 events [B1] | $0.00037 an exception above 100,000 [P1] | — |
| **Self-hosting** | 4 cores, 16 GB RAM plus 16 GB swap; runs Kafka, ClickHouse, Postgres and Redis [S4] | 256 MB at the least, 512 MB recommended. Needs Postgres 14+; Valkey is optional [G4] | One container, on SQLite, MySQL or Postgres. RAM not stated [B3] | Not researched: the hosted free tier is the point | — |
| **Where it would run** | — | A Fly.io machine (512 MB, $3.69 a month [C1]) plus a Postgres database | A Fly.io machine (256 to 512 MB, $2.19 to $3.69 a month) with a 1 GB volume ($0.15) [C1] | PostHog's cloud, which we already use (ADR 0047) | Google's cloud |
| **Licence** | Fair Source for self-hosting; the hosted service is proprietary [S4] | MIT [G5] | PolyForm Shield 1.0.0: source-available, not open source [B5] | Hosted service | Proprietary |
| **Source maps and symbols** | Hermes source maps, dSYM, R8 mappings, uploaded by the Expo plugin and Gradle [S3] | JavaScript source maps through its own CLI (beta), which injects debug IDs. Native files through `glitchtip-cli debug-files upload`; R8 through `sentry-cli upload-proguard`. Hermes not stated [G2, G6] | JavaScript source maps through `sentry-cli` with debug IDs. Hermes not stated [B6] | Hermes source maps, dSYM, R8 mappings, plus an extra upload step for EAS Update [P3] | Native symbols opt-in. Hermes source maps not stated [F2] |
| **Crash-free sessions** | Yes, from release health [S5] | **No**: its docs say to turn session tracking off, because "GlitchTip doesn't support sessions" [G2] | Not stated; assume no | Not stated | Yes, crash-free users and sessions [F3] |
| **API image (ADR 0090)** | Unchanged | Unchanged: same SDK | Unchanged: same SDK | About −48 MB if `posthog-node` replaces `@sentry/node` (measured above) | Not applicable |

Others looked at and set aside:

- **Honeybadger:** 5,000 errors a month free, proprietary. Covers React Native and Node [O1].
- **Rollbar:** 5,000 occurrences a month free [O2].
- **Bugsnag:** 7,500 events a month free, with 7-day retention [O3].
- **Highlight.io:** gone. The site redirects to LaunchDarkly, and search results say its hosted service ended on 2026-02-28 [O4].
- **Telebugs:** paid only, $299 self-hosted [O5].

None of them beats Sentry's free plan on what we need.

### What each choice changes behind our reporter (ADR 0087)

`ErrorReporter` (`report`, `reportCrash`, `close`, `enabled`) is the only thing the API knows. `apps/api/src/observability/sentry.ts` (186 lines) is the only file that imports the SDK. It uses `init`, `captureException`, `close`, `defaultStackParser` and the `beforeSend` allow-list.

| Choice | Code change | Image | Privacy rules |
|---|---|---|---|
| **Sentry Developer plan** | None. FND-04 creates the project; FND-07b sets `SENTRY_DSN` and `SENTRY_ENVIRONMENT` | 329 MB budget unchanged | All of ADR 0087 stands |
| **GlitchTip, hosted or self-hosted** | None on the API: point `SENTRY_DSN` at GlitchTip. The app's `@sentry/react-native` sets `autoSessionTracking: false`, as GlitchTip's docs ask | Unchanged | Stands. Self-hosting also puts the event store in our hands |
| **Bugsink, self-hosted** | As for GlitchTip on the API. The app loses native crash reports | Unchanged | Stands |
| **PostHog error tracking** | A new `posthog.ts` behind the same interface. ADR 0087's allow-list work (data collection, frames, withheld messages) has to be redone for `posthog-node`, and that is its own L-sized review. In the app, crash capture follows analytics consent (ADR 0047), so crashes from players who said no are never seen | About −48 MB | Redone from scratch |
| **Our own envelope sender**, posting Sentry's envelope format directly | Replaces the SDK in `sentry.ts` with about 100 lines of our own. BE-08's `frameLinesOf` already finds the frame lines. ADR 0087 rejected this as "a wire format of our own to maintain" | About −55 MB, and ADR 0090's Sentry exception ends | Simpler: nothing to turn off. Works with Sentry, GlitchTip and Bugsink alike |

### Recommendation

**Sentry's free Developer plan for the app and the API, and nothing else changes.**

- It costs nothing and changes no code.
- It is the only free option with native crashes on both platforms, Hermes source maps and the crash-free-sessions figure the gates read.
- Its 5,000 errors a month fit soft launch: the API reports unexpected errors only, and the limiter caps the noisy ones (ADR 0087).
- The pricing page doesn't say what happens past 5,000; assume events are dropped until the month resets.
- Its single seat is enough for one owner, with the team reading through that login or the API.

**The free plan's single cron and single uptime monitor are not enough** for ADR 0066. Move them to free services:

- Healthchecks.io's free Hobbyist plan: 20 checks, for the scheduled jobs [M1].
- UptimeRobot's free plan: 50 monitors at a 5-minute interval, for `/health` [M2].

**If the owner wants open source,** self-host GlitchTip on a 512 MB Fly.io machine.

- The API switches with one setting.
- Cost: about $3.69 a month for the machine. Its database can be a second database on Neon, but then error traffic shares the production compute; a separate small Postgres costs more.
- It gives up crash-free sessions. G3 and G4 would read Play's Android vitals instead (spec §15.2 already names its thresholds), which counts crashes per daily user rather than per session. The owner would have to accept that substitute for the gate.

**Not recommended now:**

- **PostHog** saves 48 MB, but costs a privacy review of a new SDK and loses crashes from players who refuse consent.
- **Our own envelope sender** is worth a ticket only if ADR 0090's Sentry exception starts to hurt. Nothing measured says it does yet.

---

## 2. Running cost

Assumptions:

- Soft launch in one or two markets, a few thousand players, Android only (section 3).
- Prices are for the cheapest Fly.io regions (Ashburn, Secaucus): Frankfurt costs about 15% more and Singapore about 27% more for the same machine [C1]. O-5 picks the region.
- Bandwidth stays inside the free allowances.

| Line | Free tier allows | Cheapest setup that meets the spec | $ a month |
|---|---|---|---|
| **Fly.io** (ADR 0052) | A personal organization gets "$5 of usage every month" once a card is added; other organizations pay as they go. Shared IPv4 is free [C1] | Two `shared-cpu-1x` 512 MB machines, always on: $3.69 each. Auto-stop doesn't suit a worker that polls pg-boss [C2]. Deployed from the personal organization, the $5 credit applies. 512 MB is assumed, not measured; at 1 GB the pair costs $13.40 | **2.38 to 7.38** |
| **Neon** (ADR 0053) | 100 CU-hours a month, which the docs say is enough for a 0.25 CU compute for 400 hours. 1 GB, 10 branches, 6-hour restore window. Scale-to-zero after 5 minutes, which can't be turned off. When the hours run out, the compute is suspended until the next month [N1, N2] | **Production on Launch:** a 0.25 CU (1 GB RAM) compute always on is about $19.35 (730 h × 0.25 × $0.106), plus storage at $0.35 per GB and restore history at $0.20 per GB, up to 7 days. No monthly minimum [N1]. **Staging and pull-request branches** on a separate Free project. Free can't host production: a polling worker keeps the compute awake for about 183 CU-hours a month, past the cap, and the 6-hour window is thin for roadmap §7's point-in-time recovery | **~20** |
| **Cloudflare** (ADR 0059, 0060) | CDN, DDoS protection, WAF with the Free Managed Ruleset [CF1, CF2]. **One** rate-limiting rule, counted by IP over 10 seconds [CF3]. R2: 10 GB, 1 M writes and 10 M reads a month, no egress fees [CF4]. Email Routing free [CF6] | Free plan. Point the one edge rule at guest creation, the path §7 says is "limited hardest". The API's own per-player and per-address limiters cover the rest (ADR 0086). Pro, at $20 a month on yearly billing, only if one rule proves too few | **0** |
| **Domain** | — | Cloudflare Registrar charges the registry's price with no markup; the `.com` figure isn't on the page [CF5]. Assume about $10 to $12 a year | **~0.90** |
| **EAS** (ADR 0049, 0067, 0071) | Builds: 15 Android and 15 iOS (the page doesn't say per month) in the low-priority queue, 45-minute timeout. Update: 1,000 monthly users. Hosting: 100,000 requests, **no custom domain**. Workflows: 60 minutes, **no Maestro**. Observe: 100,000 events [E1, E2] | The Free plan. Three limits will bite; each one's way out is Starter at $19 a month plus usage: **(a)** Maestro on EAS Workflows (QA-01, QA-07) is Starter-only. Instead, run Maestro in GitHub Actions on an Android emulator, within the minutes left (see GitHub below). **(b)** Share pages on an `*.expo.app` address work, but not on our own domain. **(c)** More than 1,000 installs that download an update in a month. An "Update MAU" is one install that downloads at least one update in the billing cycle [E3] | **0** (19 when a limit bites) |
| **Expo push** | 600 notifications a second per project; no price on the page [E4]. Android needs a Firebase project and an FCM key [A6] | As is | **0** |
| **PostHog** (ADR 0047) | 1 M events, 1 M flag requests, 100,000 exceptions and 5,000 recordings a month; events kept a year; a spending limit per product [P1] | Free, with every product's billing limit set to $0 so nothing is billed by surprise | **0** |
| **Error tracker** | Section 1 | Sentry Developer, plus Healthchecks.io and UptimeRobot for the monitors [S2, M1, M2] | **0** |
| **Email** (ADR 0058, chosen in BE-16) | Resend: 3,000 a month, **100 a day** [EM1]. Postmark: 100 a month [EM2]. SES: $0.10 per 1,000, no free allowance stated [EM3]. Cloudflare Email Sending is in beta, and the Free plan sends only to our own addresses [CF7] | Magic links only; Google sign-in sends no email. Resend Free carries soft launch. More than 100 sign-ins by email in one day needs Resend Pro ($20) or SES. BE-16 decides | **0** |
| **OpenAI** | "The moderation endpoint is free to use" [AI1]. Moderation's own rate limits aren't stated [AI2] | As is | **0** |
| **GitHub** (ADR 0071) | Private repository: 2,000 Actions minutes ($12 of compute), 500 MB storage [GH1]. **No branch protection and no rulesets** on a private repository (measured above). Protected branches come with Pro, whose price isn't on GitHub's pages [GH2]. Rulesets on private repositories come with Team at $4 per user a month, which needs an organization [GH3] | Free. We use about 570 minutes a month, which leaves about 1,400, enough for an Android emulator run of Maestro on each merge to `main` but not on every pull request. `verify` and `api-smoke` can't be required checks: the owner chooses between going public again (ADR 0071's original reason), moving the repository to an organization on Team ($4), or merging by discipline | **0** (4 with Team) |
| **Google Play** | — | $25 once. A personal account opened after 2023-11-13 must run a closed test with at least 12 testers for 14 days before it can apply for production access; review usually takes 7 days or less [GP1, GP2] | **0** (25 once) |
| **Apple Developer** | — | Not bought now (section 3). $99 a year when iOS starts. The fee waiver isn't open to individuals or one-person businesses [A3, A4] | **0** (8.25 later) |
| **Total** | | | **~$23 to $29 a month**, plus $25 once |

**What would raise it, in the order it is likely to happen:**

1. EAS Starter, +$19, for Maestro on EAS, a custom web domain or more update users.
2. Fly.io machines at 1 GB, +$6.
3. iOS, +$8.25.
4. Resend Pro, +$20.
5. Cloudflare Pro, +$20.
6. GitHub Team, +$4.

All six together come to about $106.

**A true-zero setup** exists: one Fly.io machine inside the $5 credit, Neon Free, no domain, Android only. It breaks the spec and the guardrails:

- no second machine, so deploys aren't zero-downtime and 99.9% is out of reach;
- a 6-hour restore window instead of point-in-time recovery;
- a database that shuts down for the rest of the month once its 100 hours are spent.

It is listed only so the owner can see what the last $20 buys.

**One saving worth a later look:** Neon Launch bills only while the compute runs. If the worker polled rarely enough, Neon could scale to zero at quiet hours. But players in several time zones keep the API busy most of the day anyway, so this is unlikely to save much at soft launch.

---

## 3. No Apple Developer account

### What works and what waits

| Capability | Without the account | Source |
|---|---|---|
| iOS simulator build on EAS (`ios.simulator: true`; install with `eas build:run`) | Works: "without … having an Apple Developer account". Whether the Sign in with Apple and associated-domains entitlements stop an EAS simulator build is **not stated**. Locally they do (ADR 0010), so assume the same until a build proves otherwise | [A1] |
| iOS simulator build on a Mac (`expo run:ios`) | Works, with ADR 0010's plugin removing the Sign in with Apple entitlement. Associated domains need the same treatment | ADR 0010 |
| iOS on a real iPhone | Only with a free Apple ID's personal team, built locally: profiles expire after 7 days, at most 3 devices. EAS device builds "require a paid Apple Developer account" | [A2, A5] |
| Sign in with Apple, push notifications (APNs), associated domains (universal links) | Wait: all three capabilities need the paid program | [A5, A6] |
| TestFlight, App Store Connect, EAS Submit for iOS, ad hoc distribution | Wait | [A2, A7] |
| Better Auth's Apple provider (server side) | Waits: needs a Services ID, Team ID and key | [BA1] |
| Adding Apple sign-in later | Works without migrating data: Better Auth links accounts, and a guest keeps one `player_id` | [BA2]; ADR 0057 |
| Android: EAS builds, Play internal, closed and production tracks, EAS Submit | Works ($25 Play account) | [A8, GP1] |
| Android push through Expo | Works: a Firebase project and an FCM key uploaded to EAS | [A6] |
| Google sign-in on Android | Works: a Google Cloud OAuth client | [A9] |
| Android App Links (challenge links) | Works: `assetlinks.json` on the link's host | [A10] |
| EAS Update | Works for Android builds; iOS needs a distributed build first | [E1] |

### The Apple rule that drives the plan

App Review Guideline 4.8 says an app that uses a third-party login such as Google Sign-In for the user's primary account must also offer an equivalent login that limits data to name and email and lets the user hide their email [A4]. Spec PRIV-06 meets this with Sign in with Apple.

Two things follow:

- The rule binds App Store builds only. Google Play has no equivalent rule [GP3].
- An iOS build that offers only email links might fall under the "company's own account" exception. The guideline doesn't name email links, so that would need App Review's answer.

### Proposed Android-first plan

1. **Now to G3, Android only on devices.**
   - Every MVP requirement is built, tested and released on Android.
   - iOS keeps building for the simulator, locally and on EAS. That keeps the code honest at no cost, and FE work still runs on the iOS simulator as `CLAUDE.md` asks.
   - Sign-in on Android is Google and magic link (ONB-04 minus Apple).
2. **Beta on Play only.**
   - Internal testing first (up to 100 testers, live within minutes) [GP4].
   - Then the closed test with at least 12 testers for at least 14 days, if the Play account is personal.
   - Then production access, with up to 7 days of review.
   - So QA-10 has to start at least 21 days before REL-01. Roadmap weeks 13 to 16 give exactly that, with no slack.
3. **Soft launch on Android** in the O-5 markets.
4. **An iOS phase, once the owner buys the account,** one new ticket per row below:
   - the account and certificates;
   - FND-05b's iOS half: EAS device build, the Sign in with Apple entitlement back (ADR 0010), APNs;
   - Sign in with Apple in BE-16's provider and FE-11's buttons;
   - universal links;
   - the iOS privacy manifest and App Store labels;
   - the iOS device passes (QA-04, QA-06);
   - TestFlight;
   - App Store release.

   One codebase means none of it is a rewrite. The risk is iOS-only bugs found late. Simulator runs on every UI ticket keep that small, but simulators can't measure the iPhone cold-start budget.

### Roadmap and spec rows the plan would change

For the PM's grilling session. Nothing here has been edited.

**Roadmap**

| Row | Change |
|---|---|
| §3.1 Crashes and performance; Observability | Sentry on the free Developer plan; uptime and cron monitors on UptimeRobot and Healthchecks.io (ADR 0104) |
| §5 G0 | "Passes on iOS, Android and web, locally and on EAS": iOS on EAS means a simulator build until the account exists |
| §5 G2 | "Measured on a low-end Android reference device and a current iPhone": the iPhone half moves to the iOS phase |
| §5 G3 | Store compliance pack and beta: Play only |
| FND-04 | Accounts: drop Apple; Sentry on the free plan; add Healthchecks.io and UptimeRobot |
| FND-05b | Split. The EAS half for Android, plus an iOS simulator build on EAS, stays. Its iOS device half (EAS device build, Sign in with Apple entitlement, ADR 0010's plugin removed) becomes a new iOS-phase ticket |
| BE-16 | Google and magic link now; the Apple provider moves to the iOS phase. ONB-04 and PRIV-06 move with it in `docs/traceability.md` |
| FE-11 | Done-when "signs in with each provider": Google and magic link |
| FE-13 | Push on Android through FCM; iOS push (APNs) moves to the iOS phase |
| WB-01 | Android App Links now; iOS universal links move to the iOS phase. If the share pages need our own domain, EAS Starter ($19) or another host is an owner decision |
| QA-01, QA-07 | Maestro runs in GitHub Actions on an Android emulator, or EAS Starter is bought. EAS Free has no Maestro |
| QA-03 | Play Data safety and age rating now; iOS privacy manifest and App Store labels move to the iOS phase |
| QA-04, QA-06 | Android device passes now; iOS passes in the iOS phase |
| QA-10 | Play internal testing, then the 12-tester, 14-day closed test, then production access; starts at least 21 days before REL-01. TestFlight moves to the iOS phase |
| REL-01 | Staged rollout on Google Play only |
| §8 O-2 | Apple Developer no longer comes first; it becomes a new owner decision ("buy the account to start the iOS phase"). Sentry becomes a free account; add Healthchecks.io and UptimeRobot. Note that GitHub Free on a private repository can't enforce required checks |
| §8 cost note | Replace with section 2's total: about $23 to $29 a month, plus $25 once; $8.25 more with iOS |
| §9 Store and platform deadlines | The Play closed-test rule is now verified (12 testers, 14 days). Apple's 2027-01-12 age-rating deadline waits for the iOS phase |
| §6, a new phase or tickets | The iOS phase, as listed under step 4 of the plan |
| ADR 0071, ADR 0090 decision 6 | Required checks can't be enforced while the repository is private on GitHub Free. The owner's choice is in section 2 |

**Spec**

| Row | Change |
|---|---|
| Header, Scope; D3 | "iOS and Android": Android first, iOS in a later phase once the Apple account exists |
| ONB-04 | Sign in with Apple arrives with iOS |
| PRIV-05 | The iOS privacy manifest and App Store labels arrive with iOS; the Play Data safety form stays MVP |
| PRIV-06 | Applies to iOS distribution (guideline 4.8); Android has no such rule |
| NTF-02 | iOS categories arrive with iOS |
| §15.1, §15.2 | The iPhone and iPad devices and the "≤ 1.2 s on a current iPhone" budget apply at the iOS release |
| §18.2 Crash and performance monitoring; §20 Tools | Unchanged if Sentry stays. Change if the owner picks GlitchTip, and then G4's crash-free figure source changes too |
| §21.1 Beta | Play internal and closed testing; TestFlight with iOS |
| §21.2 Release | Staged rollout on Google Play; the App Store's phased release with iOS |

## Questions for the grilling session

1. **Error tracker.** Is Sentry's free plan acceptable, or is open source worth about $4 a month, some upkeep and losing the crash-free-sessions figure (GlitchTip)?
2. **iOS timing.** Is Android-first acceptable, with iOS as its own later phase? Is there a date or condition for buying the Apple account?
3. **Required checks.** Which way: public repository, GitHub Team for $4, or merging by discipline?
4. **Play account type.** Personal (closed test of 12 testers for 14 days) or organization? Google's page doesn't say whether organizations are exempt, and an organization needs a D-U-N-S number.
5. **Share-page domain.** Is an `*.expo.app` address acceptable for challenge links at soft launch, or should EAS Starter ($19) be bought for our own domain?
6. **Market region (O-5).** It moves Fly.io's price by up to about 27%.

## Sources

All read on 2026-12-11.

**Sentry**
- [S1] React Native: https://docs.sentry.io/platforms/react-native/
- [S2] Pricing: https://sentry.io/pricing/
- [S3] React Native source maps: https://docs.sentry.io/platforms/react-native/sourcemaps/
- [S4] Self-hosted requirements and licence: https://develop.sentry.dev/self-hosted/
- [S5] Release health: https://docs.sentry.io/product/releases/health/

**GlitchTip**
- [G1] Pricing: https://glitchtip.com/pricing
- [G2] React Native SDK: https://glitchtip.com/sdkdocs/react-native/
- [G3] SDK list: https://glitchtip.com/sdkdocs
- [G4] Installation: https://glitchtip.com/documentation/install
- [G5] Licence: https://gitlab.com/glitchtip/glitchtip-backend
- [G6] Error tracking and source maps: https://glitchtip.com/documentation/error-tracking; GlitchTip 7.0 release notes: https://glitchtip.com/blog/2026-11-09-glitchtip-7-0-release/

**Bugsink**
- [B1] Hosted plans: https://www.bugsink.com/
- [B2] SDKs: https://www.bugsink.com/docs/sdks/
- [B3] Installation: https://www.bugsink.com/docs/installation/
- [B4] Minidumps: https://www.bugsink.com/docs/minidumps/
- [B5] Licence: https://raw.githubusercontent.com/bugsink/bugsink/main/LICENSE
- [B6] Source maps: https://www.bugsink.com/docs/sourcemaps/

**PostHog**
- [P1] Pricing: https://posthog.com/pricing
- [P2] React Native error tracking: https://posthog.com/docs/error-tracking/installation/react-native
- [P3] React Native source maps: https://posthog.com/docs/error-tracking/upload-source-maps/react-native
- [P4] Node error tracking: https://posthog.com/docs/error-tracking/installation/node

**Firebase**
- [F1] Pricing: https://firebase.google.com/pricing
- [F2] Crashlytics for React Native: https://rnfirebase.io/crashlytics/usage
- [F3] Crash-free metrics: https://firebase.google.com/docs/crashlytics/crash-free-metrics

**Other error trackers**
- [O1] Honeybadger: https://www.honeybadger.io/plans/ and https://docs.honeybadger.io/lib/javascript/integration/react-native/
- [O2] Rollbar: https://www.rollbar.com/pricing/
- [O3] Bugsnag: https://www.bugsnag.com/pricing/
- [O4] Highlight.io (redirect observed): https://www.highlight.io/. The shutdown date comes from search results only.
- [O5] Telebugs: https://telebugs.com/pricing

**Monitors**
- [M1] Healthchecks.io: https://healthchecks.io/pricing/
- [M2] UptimeRobot: https://uptimerobot.com/pricing/

**Fly.io**
- [C1] Pricing: https://docs.fly.io/about/pricing
- [C2] Auto-stop and auto-start: https://docs.fly.io/launch/autostop-autostart

**Neon**
- [N1] Plans: https://neon.com/docs/introduction/plans and https://neon.com/pricing
- [N2] Scale to zero: https://neon.com/docs/introduction/scale-to-zero
- Extensions (`pg_trgm`, `unaccent`): https://neon.com/docs/extensions/pg-extensions

**Cloudflare**
- [CF1] Plans: https://www.cloudflare.com/plans/network-cdn.md
- [CF2] Managed rules: https://developers.cloudflare.com/waf/managed-rules/
- [CF3] Rate limiting rules: https://developers.cloudflare.com/waf/rate-limiting-rules/
- [CF4] R2 pricing: https://developers.cloudflare.com/r2/pricing/
- [CF5] Registrar: https://www.cloudflare.com/products/registrar/
- [CF6] Email Routing: https://developers.cloudflare.com/email-routing/
- [CF7] Email Sending pricing: https://developers.cloudflare.com/email-service/platform/pricing/

**Expo**
- [E1] Pricing: https://expo.dev/pricing
- [E2] EAS Observe: https://docs.expo.dev/eas/observe/introduction/
- [E3] EAS Update FAQ: https://docs.expo.dev/eas-update/faq/
- [E4] Sending notifications: https://docs.expo.dev/push-notifications/sending-notifications/

**Email**
- [EM1] Resend: https://resend.com/pricing
- [EM2] Postmark: https://postmarkapp.com/pricing
- [EM3] Amazon SES: https://aws.amazon.com/ses/pricing/

**OpenAI**
- [AI1] Moderation: https://developers.openai.com/api/docs/guides/moderation
- [AI2] Rate limits: https://developers.openai.com/api/docs/guides/rate-limits

**GitHub**
- [GH1] Actions billing: https://docs.github.com/en/billing/concepts/product-billing/github-actions
- [GH2] Plans: https://docs.github.com/en/get-started/learning-about-github/githubs-plans
- [GH3] Pricing: https://github.com/pricing

**Google Play**
- [GP1] Registration: https://support.google.com/googleplay/android-developer/answer/6112435
- [GP2] Testing requirements for new personal accounts: https://support.google.com/googleplay/android-developer/answer/14151465
- [GP3] User data policy (no sign-in provider rule): https://support.google.com/googleplay/android-developer/answer/9859455
- [GP4] Testing tracks: https://support.google.com/googleplay/android-developer/answer/9845334

**Apple and Expo builds**
- [A1] Simulator builds: https://docs.expo.dev/build-reference/simulators/
- [A2] Development builds on devices: https://docs.expo.dev/develop/development-builds/create-a-build/; comparing memberships: https://developer.apple.com/support/compare-memberships/
- [A3] Program fee: https://developer.apple.com/programs/whats-included/; fee waiver: https://developer.apple.com/support/membership-fee-waiver/
- [A4] App Review Guidelines (4.8): https://developer.apple.com/app-store/review/guidelines/
- [A5] Capabilities by membership: https://developer.apple.com/help/account/reference/supported-capabilities-ios/
- [A6] Push setup: https://docs.expo.dev/push-notifications/push-notifications-setup/; FCM credentials: https://docs.expo.dev/push-notifications/fcm-credentials/
- [A7] Submitting to the App Store: https://docs.expo.dev/submit/ios/; internal distribution: https://docs.expo.dev/build/internal-distribution/
- [A8] Submitting to Google Play: https://docs.expo.dev/submit/android/
- [A9] Google authentication: https://docs.expo.dev/guides/google-authentication/
- [A10] Android App Links: https://docs.expo.dev/linking/android-app-links/

**Better Auth**
- [BA1] Apple provider: https://www.better-auth.com/docs/authentication/apple
- [BA2] Users and account linking: https://www.better-auth.com/docs/concepts/users-accounts
