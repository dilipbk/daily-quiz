# 0104. Soft launch runs on free tiers, Sentry's free plan and Android first

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-11 |
| **Ticket** | `ENG-10` (issue #133) |
| **Requirements** | Spec §3, §15.2, §21.1, §21.2, ONB-04, PRIV-05, PRIV-06; roadmap §3.1 (Crashes and performance, Observability), §5 G0 to G3, §7, §8 O-2 and the cost note; ADRs 0010, 0048, 0052, 0053, 0066, 0071, 0087, 0090 |

## Context

On 2026-12-11 the owner asked to bring running cost close to zero. They can't pay for an Apple Developer account now, and they asked whether Sentry should give way to a free open-source tracker. The roadmap priced soft launch at about $70 a month (Fly.io $20, Neon $19, Sentry $29) and put the Apple account first in O-2.

The research note `docs/research/ENG-10-cost-spike.md` holds the facts and their sources, all read on 2026-12-11. In short:

- **Error trackers.** Sentry's free Developer plan gives 5,000 errors a month, one seat, one cron monitor and one uptime monitor. It covers native crashes on both platforms, Hermes source maps and crash-free sessions.
  - **GlitchTip** is MIT-licensed and accepts the same SDKs. It self-hosts in 512 MB with Postgres, but it doesn't count sessions.
  - **Bugsink** can't read Apple or Android native crash reports, and its licence is source-available, not open source.
  - **PostHog's** tracker needs its own SDKs and follows analytics consent.
- **Hosting.** Neon's free plan suspends the compute once 100 CU-hours are spent, which a polling worker passes, and keeps 6 hours of restore history. Fly.io gives a personal organization $5 of usage a month.
- **EAS's free plan** has no Maestro, no custom domain for Hosting, and 1,000 update users.
- **GitHub Free** won't enforce rulesets on this private repository (the API answers 403).
- **Without the Apple account,** Sign in with Apple, APNs, universal links, EAS device builds, TestFlight and the App Store are all out of reach. iOS simulator builds still work, locally and on EAS.
- **Guideline 4.8,** which makes Google sign-in bring an Apple-equivalent option, binds App Store builds only.
- **Google Play** charges $25 once. A new personal account runs a closed test of at least 12 testers for 14 days before production access.

## Decision

**1. Error tracking stays on Sentry, on the free Developer plan, for the app and the API.**
- Nothing in ADR 0087's reporter or ADR 0090's budget changes.
- G3 and G4 keep reading crash-free sessions from Sentry.
- Uptime monitoring of `/health` moves to UptimeRobot's free plan, and the scheduled jobs' cron monitors to Healthchecks.io's free plan.
- GlitchTip, self-hosted on Fly.io, is the named fallback. The API reaches it by changing `SENTRY_DSN`; the app also sets `autoSessionTracking: false`.

**2. Soft launch runs on free tiers wherever the spec still holds.**
- Two always-on 512 MB Fly.io machines in the owner's personal organization.
- Neon Launch for production only, with staging and pull-request branches on a free Neon project.
- Cloudflare Free, with its one rate-limiting rule on guest creation.
- EAS, PostHog, Resend, OpenAI moderation and GitHub on their free plans.
- Share pages on EAS Hosting's free `expo.app` address.
- A personal Google Play account.
- That comes to about $23 to $29 a month, plus Google Play's $25 once.
- Each paid step up waits for its trigger in Consequences.

**3. Android first.**
- The app is built, tested, beta-tested and soft-launched on Android: sign-in with Google and magic link, push through FCM, Android App Links.
- Meanwhile iOS keeps building for the simulator, locally and on EAS.
- Everything that needs the Apple account becomes an iOS phase that starts when the owner buys it: device builds, Sign in with Apple, APNs, universal links, App Store compliance, iOS device passes, TestFlight and release.
- QA-10 starts at least 21 days before REL-01, to fit Play's closed test and its review.

## Owner rulings, 2026-12-11

The owner delegated five of the research note's six questions to the PM's recommendation, and every pick is the cheapest that still meets the spec. The sixth, the region, stays with the owner.

1. **Error tracker:** Sentry's free Developer plan. GlitchTip is the recorded fallback.
2. **Android first.** iOS continues on the simulator. The owner buys the Apple Developer account when they can afford it, before the iOS phase starts; no date is set.
3. **Required checks:** no paid GitHub plan, and the repository stays private. `scripts/merge-pr.sh` gates merges once ENG-08 (#130, ADR 0101) lands, and the PM's hand checks do until then.
4. **Google Play:** a personal account. Plan for the closed test (12 testers, 14 days), so QA-10 starts at least 21 days before REL-01. The owner pays the $25 when they open the Play account (FND-04).
5. **Share pages** stay on the free `expo.app` address. EAS Starter is bought only when a trigger below fires.
6. **Region (O-5):** not decided. It stays with the owner as O-5, and the cost figures assume the price of the current default.

## Alternatives considered

| Alternative | Why not |
|---|---|
| Sentry Team ($29 a month) | Its 50,000 errors and extra seats aren't needed at soft launch; upgrade if the free quota runs out |
| GlitchTip, self-hosted, now | About $4 a month plus upkeep, and no crash-free sessions. The gate would have to read Play's Android vitals, which count crashes per daily user, not per session. It stays the fallback, one setting away |
| GlitchTip, hosted | 1,000 events a month free, and no sessions |
| Bugsink | No native crash reports from iOS or Android, no sessions, and not open source |
| PostHog error tracking | Saves about 48 MB of image. But it means a new SDK to put through ADR 0087's privacy review, and no crash reports from players who refuse analytics consent |
| Crashlytics for the app beside a tracker for the API | Two consoles and a second Google SDK, the reason ADR 0048 turned it down; Sentry already gives the figure for free |
| Our own Sentry-envelope sender in place of `@sentry/node` | About 55 MB smaller, and it would work with every Sentry-protocol server. But it is code to maintain, ADR 0087 turned it down, and no measured cost of the image's size asks for it yet |
| Neon Free for production | The compute stops for the rest of the month after 100 CU-hours, and 6 hours of restore history falls short of roadmap §7 |
| One Fly.io machine | Breaks roadmap §7's two machines and zero-downtime deploys |
| Keep iOS and Android together and wait for the Apple account | The account's date is unknown; Android work that needs nothing from Apple would wait with it |
| An iOS beta from local free-team builds | Profiles expire after 7 days, only 3 devices, and none of Sign in with Apple, push or universal links |

## Consequences

**The roadmap, spec and traceability change with this ADR** (the PM's fold-in of ENG-10; the research note lists every row). In short:

- FND-05b splits, and its iOS device half moves to the iOS phase.
- BE-16 and FE-11 drop Apple for now. ONB-04 and PRIV-06 move with it in `docs/traceability.md`.
- QA-03, QA-04, QA-06 and QA-10 become Android-only.
- The iPhone and iPad halves of G2 and §15 wait for iOS.
- O-2 no longer starts with Apple, and a new O-9 holds the decision to buy the account.
- The cost note becomes about $23 to $29 a month.
- The iOS phase is a proposed set of tickets, IOS-01 to IOS-08, that waits for the account.

**Paid steps and their triggers:**

| Step | Cost | Trigger |
|---|---|---|
| EAS Starter | $19 a month | Maestro on EAS (or run it in GitHub Actions on an emulator, inside the free minutes); a custom domain for the share pages; more than 1,000 update users |
| Larger Fly.io machines | +$6 a month | Measured memory above 512 MB |
| Apple Developer | $99 a year | The iOS phase starts |
| Resend Pro or SES | $20 a month, or SES per use | More than 100 sign-in emails a day |
| Cloudflare Pro | $20 a month | One edge rate-limiting rule isn't enough |
| Sentry Team | $29 a month | 5,000 errors a month isn't enough |

**Watch the free quotas.**
- Past 5,000 errors, Sentry's pricing page doesn't say what happens; assume events are dropped until the month resets.
- PostHog's billing limit is set to $0 for every product, so a surprise ends in dropped data, not a bill.

**Required checks.** The repository stays private on GitHub Free, where `verify` and `api-smoke` can't be required checks, so ADR 0071's ruleset and ADR 0090's decision 6 aren't enforced by GitHub. `scripts/merge-pr.sh` gates merges once ENG-08 (ADR 0101) lands, and the PM's hand checks do until then.

**What waits on iOS.**
- ADR 0010's entitlement plugin stays until the iOS phase, and associated domains need the same treatment before WB-01 adds them.
- iOS-only defects will surface late. UI tickets still run on the iOS simulator to keep that small, but simulators can't measure spec §15.2's iPhone cold start.

**Supersedes in part:**
- ADR 0048: nothing in its decision; it names no plan, so Sentry's free Developer plan and the GlitchTip fallback are recorded here.
- ADR 0066: the monitors and the $29.
- ADR 0052 and ADR 0053: their price lines.

Each of those ADRs carries a note pointing here.

**Revisit when:**
- the Apple account is bought, or the owner sets a date for it;
- a free quota runs out;
- O-5 names a region that moves Fly.io's price;
- Sentry drops its bundler tooling, or changes its free plan.
