# 0124. A quiz is one session per player until it is completed, then each replay is a Practice session; a session pins its question versions

| | |
|---|---|
| **Status** | Proposed |
| **Date** | 2026-12-17 |
| **Ticket** | `BE-13b` (issue #164) |
| **Requirements** | PLAY-02, STK-01, XP-01; spec §6.4, §10.1, §10.3, §10.5, §10.6, §11.2, D13; roadmap §4.3, §7; ADRs 0004, 0024, 0084, 0093, 0114, 0115, 0116, 0119, 0121; `docs/plans/BE-13b.md` |

> Adds quizzes to what ADR 0119 decided for a Global Daily. Settles ADR 0084's open point on Practice, as ADR 0116 (decision 4) ruled it. `liveQuizSet` takes the place of `quizQuestionIds`, which ADR 0114 (decision 1) names.

## Context

`POST /sessions` took a quiz and a mode and answered `not_found`. A daily has one session per player and date. A quiz has no date and can be played again, so "the player's session" needs a rule: which one a second device gets, what a completed quiz returns, and when Practice starts. ADR 0114 serves each question of a quiz at its live version, so a quiz's version alone doesn't say which questions a session plays.

## Decision

A *first play* is a session in Standard or Relaxed.

1. **A player has at most one session of a quiz that is open and not expired in each of two kinds: a first play, and Practice.** Asking again returns it.

   | Request | The player's sessions of the quiz | Answer |
   |---|---|---|
   | Standard or Relaxed | None, or only first plays that expired unfinished | A new session in the mode asked |
   | Standard or Relaxed | A first play open and not expired | That session, in the mode it began in |
   | Standard or Relaxed | A first play completed | That completed session, with its result |
   | Practice | No first play completed | `409 quiz_not_completed` |
   | Practice | Completed, and Practice open and not expired | That Practice session |
   | Practice | Completed, and no such session | A new Practice session |

   A completed first play wins over an open one. A player can have both: a first play expires, another is started, and then the first one's completion arrives late. The open one can still be completed (ADR 0121), but is no longer returned.

   "Completed" is per quiz, not per version: a new version of a completed quiz is played in Practice.
2. **The unique key is player, quiz and attempt.** Attempts count from 1. The handler reads the sessions that decide, applies the table in a pure function, and inserts the next attempt with `ON CONFLICT DO NOTHING`. No row means another request won, so it starts again from the read. As in ADR 0119 (decision 6), there is no transaction and no player lock.
3. **A session expires 30 days after it is made, in every mode** (the owner's ruling, 2026-12-17). That bounds resuming and get-or-create only: a late completion still counts (ADR 0121).
4. **A session stores pins, not questions.** `question_pins` holds the rules and each question's id, version, multiplier and Standard limit, in play order. The set is rebuilt from the publications those versions name, which are never changed or deleted.
5. **A correction or a retirement doesn't reach a session that exists.** It is returned, playable and graded as it was made (spec §11.2). A new session gets the corrected question, and `404 not_found` once the quiz or one of its questions is retired, Practice included.
6. **No server flag.** As for the Global Daily (ADR 0119, decision 10), retiring a quiz is the way to stop it.
7. **The mode decides whether an answer is timed, not the device.** Standard and Practice are timed and Relaxed is not. An answer that says otherwise is graded by the mode and recorded as `timed_mismatch`.

## Alternatives considered

| Alternative | Why not |
|---|---|
| A new session on every request | Two devices, or one retry, would make two plays, each with full XP |
| Change an open session to the mode asked | A device may already have played half of it in the other mode. Continue offers no mode choice (DS-06, board 11.2) |
| Refuse Standard on a completed quiz | A second device that doesn't know the quiz is completed would have no result to show |
| Start Practice when Standard is asked on a completed quiz | Half XP for a player who asked for full, with no word of why |
| `not_found` or `invalid_request` for Practice too early | The app must tell it apart: a completion still in the outbox causes it, and sending the outbox repairs it |
| A partial unique index on open sessions | "Open" depends on the completion's table and on the time, which an index can't read |
| The whole set in the row | 12.4 KB against 1.0 KB for eight questions, and a copy of the content in every player's row. It saves one indexed read |
| The quiz's version alone | Its questions are served at their live versions, so the set would change under an open session |

## Consequences

- A first play that expired and the one that replaced it can both be completed, each for full XP: one more per quiz in 30 days at most. The same happens when the late completion arrives while the replacement is being made. Accepted, as ADR 0121 accepts late days.
- A tampered app can fill missed days more easily than ADR 0121 says. It could do so only with a daily it fetched while that daily was open; now it can also open several quizzes of five or more questions and complete each with a time on a different later day. It still gains nothing but its own streak and the XP those quizzes earn anyway.
- Practice XP has no ceiling: twenty replays of a five-question quiz earned 300 XP in review. PLAY-02 allows it.
- A player who left a quiz on one device starts it from question 1 on another: the server holds no answers before completion.
- The app must send its outbox before it asks for Practice, and treat `quiz_not_completed` as a reason to do so.
- A second device learns that a quiz is completed only when the player taps it: no endpoint reads a player's quiz states yet.
- `sessions.local_date` and `content_version` are null for a quiz. A check holds each source to its own columns, and BE-18 and BE-15 extend it for theirs.
- Revisit decision 3 if quizzes are often left for longer than 30 days.
