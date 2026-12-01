# 0084. `timed` means scored against the Standard limit, and the timer setting never reaches scoring

| | |
|---|---|
| **Status** | Proposed |
| **Date** | 2026-12-01 |
| **Ticket** | `ENG-04` follow-up (Untimed is scored against the Standard limit) |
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

1. **`timed` means "scored against the question's Standard limit".** In the completion (`answers[].timed`) and in the engine's `ScoreTiming` it is `true` in a timed play mode under every timer setting, Untimed included, and `false` only in Relaxed. The schema's shape is unchanged.
2. **The timer setting never reaches scoring.** Neither the completion nor `ScoreInput` has a field for it. The setting decides one thing, on the device: the deadline.

   | Play | Deadline on the device | What the app sends for an answer |
   |---|---|---|
   | Timed mode, Standard setting | The Standard limit | `timed: true` and the measured `elapsedMs`; `answer: null` at a timeout |
   | Timed mode, Extended ×1.5 or ×2 | 1.5 or 2 times the limit | The same |
   | Timed mode, Untimed setting | None | `timed: true` and the measured `elapsedMs`; never a timeout |
   | Relaxed | None | `timed: false` |

3. **`elapsedMs` is bounded at seven days, as `pausedMs` already was.** Seven days is the life of the longest session ENG-04's fixtures show (a quiz session), so only the session's end bounds an answer the player may still give.
4. **"Untimed" names the setting only.** The engine's fixture `scoring/untimed` becomes `scoring/relaxed`, and the tests' and fixtures' constants follow.

This supersedes row R10 of ADR 0021 for the Untimed setting. R10 still holds for Extended time and for Relaxed.

## Alternatives considered

| Alternative | Why not |
|---|---|
| Send the timer setting with each answer and let scoring read it | D13 holds by construction today: scoring can't see the setting, so no setting can change a score. A field would turn that into a rule someone must remember to keep. |
| Rename `timed` to say what it now means, or drop it and read the session's play mode | A breaking change to a contract whose fixtures, OpenAPI document and plans name the field, for no change in behaviour. The comment on the field and this ADR carry the meaning. |
| Keep the one-day bound and have the app report at most a day | The app would report a time it didn't measure, and the server's plausibility check (§10.3) weighs that number. |
| Keep the one-day bound and refuse a later answer | The ruling says no question times out. A refused completion can't be mended by a retry, so the player would lose the session and the day. |
| No upper bound on `elapsedMs` | A bound keeps the value a 32-bit integer and gives the plausibility check a ceiling. A session's life is the natural one. |

## Consequences

- **FE-03 (the session machine).** With the Untimed setting the app sets no deadline, still measures the time a question is open (pauses left out), and sends `timed: true` with that `elapsedMs`. Only Relaxed sends `timed: false`.
- **BE-06 (the completion endpoint).** Scoring has nothing to branch on. The server can hold `timed` to the session's `mode`, because `timed: false` belongs to Relaxed alone; a device can't be trusted to say which it played.
- **Fixtures.** The engine's shared fixtures go from 127 to 129: `scoring/untimed` is renamed `scoring/relaxed`, and `scoring/one-ms-past-the-limit` and `scoring/untimed-setting` are new. The contract gains `sessions.complete/body/untimed-setting` and `session-evaluation/untimed-setting`: the daily of `completionFixture` played with Untimed, its seventh answer given 95 seconds into a 30-second limit.
- **Practice.** The spec leaves open whether Practice has a timer. If it has none it sends `timed: false` as Relaxed does, and "only in Relaxed" here becomes "only in a mode with no timer".
- **Revisit** if a session can live longer than seven days (the bound follows the session's life), or if the owner rules that a setting may change a score after all, which would need the field decision 2 leaves out.
