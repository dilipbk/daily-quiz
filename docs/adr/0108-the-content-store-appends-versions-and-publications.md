# 0108. The content store appends versions and publications, keyed by the file's id

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-13 |
| **Amended** | 2026-12-13, CMS-01 (pull request 159, ADR 0111): the application's role can no longer clear `retired_at` or insert a publication; only the admin database role publishes, through an approve by a signed-in reviewer. A version may carry `edited_by`, and a `ContentRefusal` carries a reason. 2026-12-13, BE-13 (ADR 0114): a third kind, `collection`; a quiz publication holds a card; and a quiz is served only while none of its questions is retired, each at its live version, which closes the open consequence below. 2026-12-15, BE-05 (pull request 170, ADR 0119): a fourth kind, `daily`; the import stores dailies |
| **Ticket** | `BE-04` |
| **Requirements** | Spec §11.1, §11.2, §19.5; roadmap §7 (Data, queries and concurrency); ADRs 0082, 0091, 0092, 0096; `docs/plans/BE-04.md` D1 to D4 |

## Context

Spec §11.2 says a session points at the exact version it played, and BE-04's done-when says publishing never changes a session already played. ADR 0082 left two things to BE-04: whether a file's id is the public id, and the rule that an import takes only files `validateBank` reports `ready`. ADR 0092 gives every table a `uuid` key from `uuidv7()`, and `docs/plans/BE-02.md` D1 lists Domain, Topic, Subtopic and Tag under BE-04. No admin sign-in exists until CMS-01.

## Decision

1. **Four tables, three of them only appended to.** `content_items` (a question or a quiz), `content_versions` (each imported form of one), `content_publications` (a version as rendered and approved) and `media_assets` (an original image's variants). The application holds `SELECT` and `INSERT` on the last three and nothing else, so a version, a publication and an asset can't be changed even by mistake. On `content_items` it may also update `retired_at`.
2. **A question and a quiz share the tables**, told apart by `kind`. They import, version and publish the same way. BE-05 and BE-13 add `daily` and `collection` by widening one `CHECK`.
3. **The key is the file's id, as text. This departs from ADR 0092's `uuid` convention.** The id is permanent (TX-10), never holds its answer (`id.contains_answer`), fits `contracts`' `idSchema` and is what a session, a quiz and a URL name. A `uuid` beside it would be a key nothing reads.
4. **Taxonomy has no table. This departs from BE-02's D1.** Domains, topics and tags stay the data in `@repo/content-tools`, which `content:validate` checks every file against. BE-13 adds a table if a catalogue query needs a join.
5. **Status is derived.** A `draft` never enters the store. A version with no publication is in review, the publication of an item's highest published version is what is live, so publishing an older version afterwards changes nothing a player is served, and `retired_at` retires it: `liveQuestion` then answers nothing, and `publishedQuestion(id, version)` still answers. `suspended` arrives with the ticket that suspends.
6. **The data map classes the three appended tables `state`, not `ledger`.** A ledger must have a unique key besides its primary key, and here the primary key is the natural key. The grants are what make them append-only, and a test asserts the refusal.
7. **Import (`content:import`, a script).**
   - Any `invalid` file, or a stray, refuses the folder: nothing is stored.
   - A question or quiz below `ready` is left out and named. The repository's own examples hold one draft by design.
   - A ready question is validated again alone, built with `buildEngineQuestion` and parsed with `publishedQuestionSchema`, and the file is stored with the built triple, so a typed key always carries `maxTypos` (ADR 0096).
   - One transaction under one advisory lock. A file whose hash equals its newest version's adds nothing; any other adds the next version. The hash is of the file with its keys sorted, so re-ordering YAML adds no version.
   - Daily and collection files are checked with the bank and not stored.
8. **Publish is a function with no route.** `publishQuestion` and `publishQuiz` take the reviewer's handle, who may not be the file's drafter or checker. Their callers are the tests and the local seed; CMS-01 mounts them behind `admin` access with its audit log. A production command here would be a way round review (ADR 0082: building is not approval). So BE-04 has no route that takes a body.
9. **A publish is one insert and safe to repeat.** Rendering and uploads happen first, outside any transaction. The insert is `ON CONFLICT DO NOTHING`, and the answer is the stored row, so a retry or a race gets the first publication back.
10. **A published quiz pins each question** to the version that was live when the quiz was published, and refuses a question with no live publication.
11. **The module holds more files than ADR 0091's six.** `render-math.ts`, `render-code.ts`, `render-image.ts`, `media-store.ts` and `refusal.ts` sit beside `service.ts`, which alone imports them, and `service.ts` imports `@repo/content-tools` and `@repo/content-blocks`. Each renderer wraps one library, and Drizzle still appears only in `queries.ts` and `tables.ts`.
12. **A refusal is a `ContentRefusal`,** an error whose message an author or a reviewer can act on. It isn't an `ApiError`: no registry endpoint or code exists for content yet, and CMS-01 maps it when it adds them.

## Alternatives considered

| Alternative | Why not |
|---|---|
| `uuid` keys with the file's id as a unique column | Two keys for one thing, and every reference would have to pick one. |
| Six tables, three for questions and three for quizzes | Clearer names and twice the SQL for the same behaviour. |
| A mutable draft row that a publish freezes | Immutability would rest on every writer's `WHERE` clause instead of on a privilege. |
| A unique key on a version's hash | A file that goes back to what an older version held would add no version, and the newest version would be wrong. |
| `admin` endpoints now | Handlers nobody can reach until CMS-01, and a second place for the reviewer rule. |
| A publish command for production | Nothing would name or check the reviewer. |

## Consequences

- A session, a challenge or a statistic that names `(id, version)` reads the same bytes for good.
- A version number can be skipped among publications: version 2 may never be published and version 3 may be.
- BE-05 builds a snapshot from `publishedQuestion` plus the two fields a set freezes, and adds the `daily` kind. BE-13 reads `content_publications` for its lists and adds whatever index they need.
- CMS-01 reads `content_versions.file` for its queue, mounts the publish functions and maps `ContentRefusal` to problem codes.
- A file removed from the folder stays in the store until someone retires it.
- The grant that retires an item, `UPDATE (retired_at)`, also lets the application clear the column. No code does. It is accepted until CMS-01 retires through its own admin role.
- A published quiz keeps the question versions it pinned. It doesn't pick up a corrected question, and it still names a question retired since. Whether serving a quiz follows the live version or skips a retired question is for the ticket that serves quizzes (BE-05, BE-13) and needs the PM's ruling against spec §11.2.
- A publication holds what a device draws. A question's topic, tags, editorial difficulty, region tags and minimum age stay in `content_versions.file`, and the ticket that needs one adds its reader.
- Revisit the shared tables if questions and quizzes come to need different columns, and the text key if an id must ever be renamed.
