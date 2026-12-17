# BE-13b plan: quiz sessions in Standard, Relaxed and Practice

| | |
|---|---|
| **Ticket** | BE-13b, issue #164 · **Owner:** backend engineer · **Branch:** `feat/BE-13b-quiz-sessions` |
| **Status** | For the PM's approval |
| **Size** | Roadmap M. **Proposed L:** it changes the `sessions` schema and adds an error code to the contract. The diff is moderate, about 750 lines, half of them tests. |
| **Requirements** | PLAY-02, STK-01, XP-01; spec §6.4, §10.1, §10.3, §10.5, §10.6, §11.2, D13; roadmap §4.3, §7 |
| **ADRs** | Builds on 0004, 0024, 0084, 0114, 0115, 0116, 0119, 0121. **0124** records §3 and is written in the build pull request. |
| **Done-when** | A quiz session can be started in each of the three modes and graded as its mode says; Practice earns half XP, rounded down, and no streak credit |

## 1. Contract changes, first and separate

All additive. `sessionSchema` already has the `quiz` branch (`quizId`, `quizVersion`, `set`) and no shape changes.

| File in `packages/contracts` | Change |
|---|---|
| `src/errors.ts` | A new code, `quiz_not_completed`, 409: "Practice needs a completed play of this quiz." |
| `src/areas/sessions.ts` | `createSession.errors` gains that code. The summary and the comments on `createSessionSchema` and `expiresAt` state the rules of §3. |
| `src/fixtures/sessions.ts` | `quizSessionFixture.expiresAt` follows the life ruled in Q1 (it shows 7 days, which nothing decided: ADR 0084). |
| `tests/errors.test.ts`, `tests/sessions.test.ts` | 19 codes; the new code is listed. |

An older app already parses a code it doesn't know. The fake server needs no edit. I recommend making this the branch's first commit and not a pull request of its own: FE-02b needs none of it (Q4).

## 2. What exists

- `completeSession` already passes `source` and `mode` to `sessionXp` and `isQualifyingSession`. Both already handle Practice, with tests. So XP and streak credit need no new rule.
- `questionSetOf` builds a snapshot and `liveQuiz` applies the serving rule (ADR 0114, decision 1).
- `sessions` accepts only `global_daily`, with `local_date` and `content_version` required.
- `isTimed` takes a Practice answer's `timed` as sent. ADR 0116 decision 4 has since ruled that Practice is timed like Standard, so this must change (§5).

## 3. Starting a session

**One live play per player and quiz.** Each session of a quiz has an `attempt` number, from 1, unique on player, quiz and attempt. Attempt n + 1 is made only when nothing can be returned. A *first play* is a Standard or Relaxed session.

| Request | The player's sessions of this quiz | Answer |
|---|---|---|
| Standard or Relaxed | None, or only first plays that expired unfinished | A new session in the mode asked |
| Standard or Relaxed | A first play open and not expired | That session, **in the mode it began in** |
| Standard or Relaxed | A first play completed | That completed session, with its result. Nothing new is made. |
| Practice | No first play completed | `409 quiz_not_completed` |
| Practice | Completed, and a Practice session open and not expired | That Practice session |
| Practice | Completed, and no such session | A new Practice session |
| Any that needs a new session | The quiz is unknown or not live | `404 not_found` |

- **The mode it began in** is the design's rule (DS-06 board 11.2: Continue quiz "resumes in the mode it began in, so there is no mode choice"). It matters only on a second device; the first resumes from its own snapshot with no request.
- **Standard on a completed quiz** follows ADR 0116 decision 4: the replay is Practice. Returning the completed session is what a daily does (ADR 0024 S10), it needs no error code, and it tells a second device that the quiz is done. The alternative, making a Practice session unasked, would give half XP to a player who asked for full. Refusing would leave the second device with no result to show.
- **"Completed" is per quiz, not per version.** A new version of a completed quiz is played as Practice.
- **Retry:** a lost answer is repaired by asking again. No `Idempotency-Key` is needed.
- **Left midway:** the server knows nothing of the answers until completion. A second device gets the same session from question 1, and the first completion to commit wins (ADR 0121).
- **Practice asked for while the first play waits in the outbox** answers 409. The app sends its outbox, then asks again. This is why the refusal has its own code.

**`expiresAt`: 30 days after the session is made, in every mode** (Q1). It bounds resuming and get-or-create only. A completion is never refused for being late (ADR 0121), so a play that expired and its successor can both be completed for full XP: at most one extra per quiz in 30 days, accepted as ADR 0121 accepts late days.

**Concurrency.** As for a daily: no transaction and no player lock, one statement per step, and the unique key decides (ADR 0119, decision 6).

1. Read the first play that decides and the newest Practice session, each with its completion, and the highest attempt, in one statement.
2. Apply the table above in a pure function. Return the held session, or refuse.
3. Read the live quiz, then its questions' live publications. A question retired between the two reads is `404`.
4. `INSERT … ON CONFLICT (player_id, quiz_id, attempt) DO NOTHING`. No row means another request won: start again at step 1. Each repeat means someone else made progress, so it ends.

## 4. What a session stores

**Pins, not the questions.** A quiz session stores `question_pins`: the frozen rules and, for each question in play order, its id, version, multiplier and Standard limit. The set is rebuilt from the publications those versions name. A publication is never changed or deleted, so the rebuilt snapshot is always the one first given.

For the contract's eight-question fixture this is 1.0 KB against 12.4 KB for the whole set, which grows with every formula's SVG. The alternative, the whole set in the row, saves one indexed read per fetch and copies content into every player's row.

**Corrected or retired between start and completion:**

| Event | An existing session | A new session, Practice included |
|---|---|---|
| A question is corrected | Keeps its versions; graded against them | Gets the corrected version |
| A question, or the quiz, is retired | Stays playable, is returned and is graded | `404 not_found` |

This is the daily's rule (ADR 0119, decision 5; spec §11.2).

**Migrations** (expand, then contract; each passes the repo's migration lint):

1. `…_quiz-sessions.sql`: `local_date` and `content_version` become nullable. Adds `attempt integer NOT NULL DEFAULT 1`, `quiz_id text`, `quiz_version integer`, `question_pins jsonb`, and a check, `NOT VALID`, that each source has exactly its own columns.
2. `…_validate-quiz-sessions.sql`: validates that check and drops `sessions_source_check`.
3. `…_sessions-quiz-key.ts`: the unique index on `(player_id, quiz_id, attempt)`, built concurrently.

I ran the three and the read of step 1 on a scratch Postgres 14 with 220,000 sessions: the check refuses rows of the wrong shape, the daily's `ON CONFLICT` still works, and the read uses the new index. The build proves them again on the pinned Postgres 18. During a deploy, an old machine that receives a quiz completion answers 500 and the outbox retries it; no app sends one yet.

## 5. Completing a session

| | Standard | Relaxed | Practice |
|---|---|---|---|
| Speed bonus (D13, §10.5) | Against the Standard limit, whatever the timer setting | None | As Standard |
| XP (§6.4) | Full | Full | Half, rounded down |
| Streak day (STK-01) | With 5 or more questions | With 5 or more questions | Never |
| Percentile | `null` | `null` | `null` |

- `completeSession` loads its set by source: the daily's body, or the pinned set. A quiz stores `daily_date: null` and skips the percentile count.
- `isTimed(mode)` becomes `mode !== 'relaxed'`. A Practice answer sent as `timed: false` is graded as timed and recorded as `timed_mismatch`, as in Standard.
- With today's numbers half the formula is always whole (5 + correct answers, plus 5 for a perfect score). The rounding itself is proven in `game-rules` with other values.

**The shared media-or-math rule.** The card and the real limit each compute it today, in `content/service.ts` and `content/snapshot.ts`. Both read the renderings of the prompt and payload, so neither counts explanation media in the current code: the issue's note describes a drift that could happen, not one that exists. One function, `standardLimitOf(question, timing)` in `snapshot.ts`, replaces both, and a test holds it with a question whose only image is in its explanation.

## 6. BE-25, replay of a finished daily

Nothing here decides it. Daily rows get `attempt = 1`, so if the ruling is a server session, BE-25 needs: a unique index with `attempt` in place of `sessions_player_source_date_key`, a way to ask for Practice in the `global_daily` request, and keeping replays out of the percentile, which counts by `daily_date`. `sessionXp` and `isQualifyingSession` already give a replayed daily nothing. If the ruling is a replay on the device only, this plan costs it nothing.

## 7. Files

| File | Change |
|---|---|
| `packages/contracts/…` | §1 |
| `apps/api/migrations/` | The three of §4 |
| `apps/api/src/content/snapshot.ts` | `standardLimitOf`; `pinsOf(set)`; the set rebuilt from pins and publications |
| `apps/api/src/content/catalogue.ts`, `service.ts`, `queries.ts`, `index.ts` | The card uses `standardLimitOf`. `liveQuizSet(db, quizId)` gives the version and the set; `pinnedSet(db, pins)` rebuilds one in a single statement. `quizQuestionIds`, used only by tests, goes. |
| `apps/api/src/sessions/tables.ts` | The columns, the index, data-map entries (`question_pins` with its written reason: no player data) |
| `apps/api/src/sessions/queries.ts`, `service.ts` | The read and insert of §3, the decision function, the `quiz` branch, the set by source |
| `apps/api/src/sessions/plausibility.ts` | `isTimed(mode)` |
| `docs/adr/0124-….md` | §3 and §4 |

No new endpoint, module, dependency or server flag. Retiring a quiz is the way to stop it.

## 8. Tests

Logic goes test-first. `quiz-sessions.db.test.ts` is new and runs through the real app; other files are named.

| Proves | Test |
|---|---|
| **Done-when: started in each mode** | `PLAY-02: a quiz starts in Standard and in Relaxed, and in Practice once completed`, each parsed by `sessionSchema`, questions in play order |
| **Done-when: graded as its mode says** | `PLAY-02, D13: the same answers earn a speed bonus in Standard and Practice and none in Relaxed, whatever timed says` |
| **Done-when: half XP, no streak** | `PLAY-02, STK-01: perfect answers to eight questions earn 36 XP in Standard and in Relaxed, and 18 in Practice; only the first play adds a streak day` |
| STK-01 | `a quiz of four questions earns XP and no streak day` |
| ADR 0116 | `Standard or Relaxed on a completed quiz answers the completed session and makes none`; `Practice before completion answers quiz_not_completed and writes nothing` |
| Get-or-create, §7 | `50 parallel creates return one session`, on one instance and on two, for a first play and for Practice; `a create that loses the race answers with the winner's session` |
| Second device | `an open Standard play is returned to a Relaxed request, in Standard` |
| Expiry | `at expiresAt the session is no longer returned and the next attempt is made`; `a completion after expiresAt is credited, and a first play open beside it gives way to it` |
| §11.2 | `a question corrected, then retired, after the start: the held session, its set and its grade don't change; a new session gets the correction, then not_found` |
| Object access | `another player's quiz session is never returned, and does not unlock Practice` |
| The decision table | Unit tests of the pure function, one per row of §3 |
| Pins | `content-snapshot.test.ts`: pins and publications rebuild the same set, field for field |
| Media or math | `content-snapshot.test.ts`, `catalogue.test.ts`: §5's explanation-only image; the card's seconds equal the sum of the set's limits |
| Timed modes | `plausibility.test.ts`: the Practice case flips |
| Budgets | `query-budget.db.test.ts`, limiter and auth included: a new quiz session 7, a held one 5, a refused Practice 4, a completion 14, a Practice completion 13. The daily's budgets don't change. |
| Index | `EXPLAIN (ANALYZE, BUFFERS)` of the read on 100,000 sessions, saved in `docs/plans/BE-13b-evidence/` |

**Edge cases.** Empty: a quiz always has a question (schema). Error: a failed step leaves at most a session with no completion, which the next request returns. Offline and slow: the outbox and the statement timeout, unchanged. Duplicate, retry and concurrent: §3. Time zone and DST: the credited date is ADR 0121's, unchanged; `expiresAt` is an instant, so DST can't move it. Text size, screen reader and Reduce Motion: no interface here.

## 9. Order of work

Each is one commit with its tests, and `pnpm verify` is green at each.

1. `feat(contracts)`: §1.
2. `refactor(api)`: `standardLimitOf`, shared by the card and the snapshot.
3. `feat(api)`: the migrations, the columns and the data map.
4. `feat(api)`: pins, `liveQuizSet` and `pinnedSet`.
5. `feat(api)`: start a quiz session; the decision table and the concurrency tests.
6. `feat(api)`: complete a quiz session; the timed rule, XP and streak.
7. `test(api)`: budgets and the saved plan. `docs(be-13b)`: ADR 0124.

Then `mattpocock-skills:code-review`, `security-review` on the write path, and `superpowers:verification-before-completion`.

## 10. Questions for the PM

1. **How long does an unfinished quiz stay open? The design and the spec disagree.** DS-06 board 11.2 says "3 of 8 answered · open until you finish". Spec §10.6 and the contract give every session an `expiresAt`, and no document sets a quiz's. **Recommended: 30 days, and the line becomes "3 of 8 answered".** An expiry frees a player from a mode they regret and from a question corrected since. Seven days, the fixture's figure, would discard a weekly player's progress. Keeping the copy as drawn means a session that in effect never expires. The build changes by one constant; the copy is FE-15's.
2. **Standard or Relaxed on a completed quiz returns the completed session.** Recommended, as §3 says.
3. **An open session whose question or quiz was retired stays playable.** Recommended, as for a daily. The other reading of "never served again" would end a play midway.
4. **The contract change as the first commit of one pull request.** Recommended. It can be cut off alone if another ticket needs it first.
5. **Size L.**

None needs the owner unless the PM wants Q1 put to them.

## 11. Proposed tickets

- **Quiz states for a new device (BE, S, before FE-15):** `GET /quizzes/:quizId` is public and says nothing of the player, so a second device shows Play for a quiz already completed until the player taps it. ADR 0116 makes the primary button depend on the player's sessions.
- **The fake server answers `POST /sessions` by source (FE, S, with FE-15):** it returns the Global Daily fixture for every request, a quiz included.
- **For FE-03, a note:** a Practice completion sends `timed: true`.
