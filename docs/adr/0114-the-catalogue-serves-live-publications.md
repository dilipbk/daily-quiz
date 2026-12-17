# 0114. The catalogue serves live publications: a card stored at publish, a keyset on the item's creation, and the serving rule

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-13 |
| **Ticket** | `BE-13` (issue #81) |
| **Amended** | 2026-12-17, BE-13b (pull request 191, ADR 0124): `liveQuizSet` replaces `quizQuestionIds`, which decision 1 names. The serving rule is unchanged. |
| **Requirements** | EXP-02, EXP-05, L10N-06; spec §11.2, §19.2, §19.3; roadmap §7 (Data, queries and concurrency; Caching); ADRs 0023, 0085, 0088, 0091, 0108, 0111; `docs/plans/BE-13.md` D1 to D9 |

> Amends ADR 0108: a third kind, `collection` (its decision 2); a quiz publication holds a card; the module gains `catalogue.ts` (its decision 11); and its open consequence, what a quiz serves when a question it pins is corrected or retired, is closed by decision 1 here.

## Context

BE-04's store holds questions and quizzes as versions and publications, with no reader for a list. `contracts` requires of a quiz its question count, duration, difficulty and question types, and a quiz publication held none of them. Collection files were validated and never stored. ADR 0108 left the serving rule to the PM, and spec §11.2 says only that a session points at the version played and that a retired question is never served again. Roadmap §7 wants a query budget on every endpoint, cursor pagination with no `OFFSET`, and an index with its plan for a table that will pass 100,000 rows.

## Decision

1. **The serving rule (the PM's ruling, 2026-12-13): a quiz is served only while none of its questions is retired, and each question is served at its live version.**
   - A correction reaches every quiz at once. Strict pins would keep serving a wrong answer key, because an unchanged quiz file imports as no new version and so can't be published again (ADRs 0108, 0111).
   - A quiz with a retired question leaves the lists, its detail answers 404 and it starts no session, until a new version of the quiz without that question is published. Its card's count is therefore never wrong.
   - The pins in a quiz publication stay as the record of what its reviewer saw. A session's snapshot records the versions it was given (spec §11.2).
   - `liveQuiz` and `quizQuestionIds` apply the rule, for whatever starts a quiz session.
2. **A quiz's card is computed at publish and stored in its publication:** `questionCount`, `estimatedSeconds`, `difficulty`, `questionTypes` and `regionTags`. A page of quizzes is then one statement over the publications. A correction can leave a card's duration, difficulty, types or region tags stale until the quiz is next published.
3. **The card's two estimates are the PM's rules and may change.** Changing one changes only the cards of quizzes published afterwards.
   - `estimatedSeconds` is the sum of the questions' Standard limits (spec §10.3), with the config's timing values.
   - `difficulty` is the mean of the questions' editorial difficulty on easy 1, medium 2, hard 3, rounded to the nearest; a tie goes to the harder.
4. **`cover` is always `null`.** No file format carries one.
5. **Region tags reach the API on the card** (L10N-06, "MVP (tags)"): the union of the questions' tags, sorted. Nothing filters or ranks by them yet.
6. **A list is ordered by its item's creation time, newest first, then its id, and its cursor is that pair.** Both are immutable, so a publish between two pages moves no row: no item appears twice, and every item live throughout appears once. `published_at` would not do: a quiz published again mid-walk would jump ahead of the cursor and be skipped. The order is not a ranking, which is BE-19's.
7. **A walk through a collection's quizzes stays on the version of the collection it began on.** Its cursor is that version and the place of the last quiz given, so publishing the collection again in another order can't repeat or skip a quiz. A request with no cursor reads the live version.
8. **A cursor is opaque, base64url of JSON, and one of any other shape is `invalid_request`.** A list's cursor holds the creation time as microseconds since 1970, in digits, so none can name an instant Postgres refuses. It is not bound to its filter.
9. **Every read is one statement,** so one snapshot: a publish that commits while a page is read can't tear it. The budgets, the limiter's statement included: 1 for the domains and a topic, 2 for each list and detail.
10. **The ETag is the first 32 hex characters of the SHA-256 of the body,** weak, with `Cache-Control: no-cache` (ADR 0085). It is right for a filter, a cursor, a retirement and a deploy that changes the shape. A 304 saves the bytes, not the statement.
11. **Taxonomy stays code** (ADR 0108, decision 4). `GET /domains` and `GET /topics/:topicSlug` read no table and answer every domain, with or without a quiz in it.
12. **A collection is a third kind in the store.** It imports, queues for review and publishes as a quiz does, but for the author rule: a collection file names no drafter, so there is nobody to refuse. Publishing refuses one that names a quiz with no publication, and pins nothing: a collection shows each quiz as it is live and leaves out one that is not.
13. **One index,** `content_items (kind, created_at DESC, id DESC)`, built concurrently in a migration of its own. `domain` and `topic` filter on the publication after the scan.
14. **The `explore` flag is served `false`.** FE-14 reads it; the API refuses nothing on it.
15. **Quiz sessions are not built here.** The overlap with BE-05 and BE-06:

| Part | Owner |
|---|---|
| The `sessions` table, its insert and read | BE-05 |
| The snapshot builder and the frozen rules (ADR 0108, consequences) | BE-05 |
| The `createSession` handler, one per registry name (ADR 0085) | BE-05 |
| The check that a Practice replay follows a completed quiz | BE-06 |
| What a play mode earns | BE-06, in `game-rules` |
| The `quiz` branch: the live quiz, this rule, the set in play order, `mode`, `expiresAt` | BE-13b |

## Alternatives considered

| Alternative | Why not |
|---|---|
| Strict pins: a quiz serves the versions it pinned | A corrected key would not reach a quiz, and nothing can publish an unchanged quiz again. |
| Skip a retired question and keep the quiz | The quiz shrinks without notice, and its card says ten questions when a session holds nine. |
| Compute the card at read | One heavy join per page, across up to 2,500 question rows, for values that change only at publish. |
| A read-model table of quizzes | A second write path to keep in step, when the publication already holds what a device draws (ADR 0108). |
| Order by `published_at` | It changes with each version, so a walk can skip a quiz. |
| An ETag from the newest `published_at` | A retirement changes a list and not that value. |
| A collection table outside the store, with no review | Its title and description are shown to players and would have no reviewer. |
| Columns for `domain` and `topic` | Not needed at launch scale; the plan on 100,000 items reads 510 index entries for a page of 50 in under 2 ms. |

## Consequences

- Retiring a question takes every quiz that names it out of the catalogue, with no notice to staff. The console should name those quizzes before a retire is confirmed (proposed for CMS-02).
- A quiz publication made before this ticket has no card, and a page that holds one is a fault (500), not a hidden quiz. None has to survive: production isn't launched, and other databases are seeded again.
- Whoever wrote a collection can approve it (EG-02 can't be applied). The collection file needs a drafter first.
- The module has two files of service functions: `handlers.ts` calls `catalogue.ts` for the reads, and `service.ts` imports the card rule from it (ADR 0091, decision 1). `catalogue.ts` imports only types from `service.ts`.
- Filters by duration, difficulty, question type and language (EXP-04) are one predicate each on the card, and are not built here.
- "New this week", "Trending" and "5-minute quizzes" (EXP-01) are rules, not hand-made lists, and have no ticket yet.
- With `topic` set, about one row in ten of the seeded plan passed the filter; at one in 77 a page reads a few thousand index entries. Revisit decision 13 with columns if that shows in the API's timings.
- The plan is in `docs/plans/BE-13-evidence/quiz-list-page-2.explain.json`, and `tests/query-budget.db.test.ts` asserts both indexes on every run.
