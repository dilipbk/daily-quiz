# 0084. `timed` means scored against the Standard limit, and the timer setting never reaches scoring

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-01, accepted 2026-12-02 |
| **Ticket** | `ENG-04` follow-up (Untimed is scored against the Standard limit) |
| **Amended** | 2026-12-16, BE-06 (pull request 178, ADR 0121): the open point is settled. An `answer: null` in a play with no timer is graded as unanswered, not refused. 2026-12-17, BE-13b (pull request 191, ADR 0124): Practice is timed like Standard (ADR 0116, decision 4), so it always sends `timed: true`. |
| **Requirements** | A11Y-08, PLAY-02, D13; spec §10.3, §10.5; supersedes ADR 0021's R10 for the Untimed setting |

## Context

The owner ruled on 2026-11-30, and confirmed on 2026-12-01, that the Untimed timer setting (Settings, A11Y-08) never changes a score. It hides the clock and no question times out, but a correct answer still earns the speed bonus for the time left on the Standard limit, and none after it, as Extended time does. Spec 1.2 says so in D13, §10.3 and §10.5. Relaxed (PLAY-02) is a play mode, not this setting: no timer, no speed bonus.

Three places still stated the rule of spec 1.1, in which Untimed removed the speed bonus:

- the completion's `timed` flag (`packages/contracts`), documented as "whether a clock ran" and false for "Relaxed mode, or the A11Y-08 setting";
- ADR 0021's row R10, "`timed: false` pays no speed bonus", under the heading "Untimed and extended time";
- the engine's fixture for Relaxed play, named `scoring/untimed`.

An app built from those would send `timed: false` for an Untimed player and take their speed bonus away.

The engine's scoring needed no change. `ScoreTiming` has never had a field for the setting, and an answer after the Standard limit already keeps its base points and combo and earns no speed bonus (`scoring/d13-beyond-standard`, from ENG-02).

One bound did need a decision. The completion capped `elapsedMs` at one day. Under the Standard and Extended settings a deadline keeps it under twenty minutes (a Standard limit is at most 600,000 ms). With Untimed, or in Relaxed, nothing times out. A completion over the cap is refused whole, and a retry sends the same body (OFF-03), so the outbox would hold it, and the streak day behind it, for good.

## Decision

1. **`timed` means "scored against the question's Standard limit".** In the completion (`answers[].timed`) and in the engine's `ScoreTiming` it is `true` in a timed play mode under every timer setting, Untimed included, and `false` in a play mode with no timer, which is Relaxed today.
2. **The timer setting never reaches scoring.** Neither the completion nor `ScoreInput` has a field for it. The setting decides one thing, on the device: the deadline.

   | Play | Deadline on the device | What the app sends for an answer |
   |---|---|---|
   | Timed mode, Standard setting | The Standard limit | `timed: true` and the measured `elapsedMs`; `answer: null` at a timeout |
   | Timed mode, Extended ×1.5 or ×2 | 1.5 or 2 times the limit | The same |
   | Timed mode, Untimed setting | None | `timed: true` and the measured `elapsedMs`; never a timeout |
   | Relaxed | None | `timed: false` |

3. **`answer: null` still means the question timed out.** With `timed: true` it stays valid under every setting, because the server can't tell an Untimed player from an Extended one. With `timed: false` there is no timer, so it has no legitimate source; whether the server refuses it there is BE-06's to decide (open, below).
4. **`elapsedMs` is bounded at seven days, as `pausedMs` already was. It is a sanity bound, not a session's life.** A session's life is its `expiresAt` (BE-05); only a fixture shows a seven-day session, and nothing in the spec, the roadmap or the ADRs sets one. The app sends the bound itself when its measure passes it, so a late answer is never refused whole. Anything past the Standard limit scores the same, so the clamp loses no points.
5. **"Untimed" names the setting only.** The engine's fixture `scoring/untimed` becomes `scoring/relaxed`, and the tests' and fixtures' constants follow.

**What changes in the contract.** No field is added, removed or retyped. The generated OpenAPI document differs in one line: `elapsedMs.maximum` goes from 86400000 to 604800000. Every body that was valid before is valid now.

This supersedes row R10 of ADR 0021 for the Untimed setting. R10 still holds for Extended time and for Relaxed.

## Alternatives considered

| Alternative | Why not |
|---|---|
| Send the timer setting with each answer and let scoring read it | D13 holds by construction today: scoring can't see the setting, so no setting can change a score. A field would turn that into a rule someone must remember to keep. |
| Rename `timed` to say what it now means, or drop it and read the session's play mode | A breaking change to a contract whose fixtures, OpenAPI document and plans name the field, for no change in behaviour. The comment on the field and this ADR carry the meaning. |
| Keep the one-day bound | Once the app clamps, either bound keeps a late answer from being refused. Seven days is the bound `pausedMs` has, so one constant covers both, and the clamp, which hands the plausibility check (§10.3) a time the app didn't measure, happens far less often. |
| Refuse a completion over the bound, with no clamp in the app | The ruling says no question times out. A refused completion can't be mended by a retry, so the player would lose the session and the day. |
| Derive the bound from the session's life | Nothing sets a session's life but each session's `expiresAt`, which the completion's schema can't see. Holding an answer to it is the server's check, not the schema's. |
| No upper bound on `elapsedMs` | A bound keeps the value a 32-bit integer and gives the plausibility check a ceiling. |

## Consequences

- **FE-03 (the session machine).** With the Untimed setting the app sets no deadline and sends `timed: true` with the measured `elapsedMs`. Only a play with no timer, Relaxed today, sends `timed: false`. Under every setting it measures `elapsedMs` on a monotonic clock, paused time left out, and sends the bound itself (604,800,000) when the measure passes it.
- **BE-06 (the completion endpoint).** Scoring has nothing to branch on. After this ruling a plausibility check can no longer reject an answer for arriving later than twice the Standard limit: an Untimed answer has no deadline, and the completion doesn't say which setting was on. The server can hold `timed` to the session's `mode`, because a device can't be trusted to say which it played. **Open, for BE-06:** whether to refuse `answer: null` with `timed: false`.
- **Fixtures.** The engine's shared fixtures go from 127 to 129: `scoring/untimed` is renamed `scoring/relaxed`, and `scoring/one-ms-past-the-limit` and `scoring/untimed-setting` are new. The mobile smoke screen prints that count, so FND-05b's evidence will read 129. The contract's fixtures go from 56 to 58, with `sessions.complete/body/untimed-setting` and `session-evaluation/untimed-setting`: the daily of `completionFixture` played with Untimed, its seventh answer given 95 seconds into a 30-second limit.
- **Practice.** The spec leaves open whether Practice has a timer. If it has none, it sends `timed: false` as Relaxed does.
- **Revisit** if the owner rules that a setting may change a score after all, which would need the field decision 2 leaves out.
