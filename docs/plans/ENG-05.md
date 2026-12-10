# ENG-05 A typed answer's key carries `maxTypos` in the contract: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Ticket:** ENG-05, issue #36 · **Status:** APPROVED by the PM on 2026-12-10, D1 to D4 confirmed, D2's exception to CS-4 accepted · **Owner:** fullstack engineer · **Size:** M, confirmed. One package's schemas change, plus one test file and two comments in `content-tools`. The change narrows a contract, which the team guide would call L, but nothing produces these bodies yet: the API has no content or session route (BE-04, BE-05 and BE-06 are unbuilt), so no stored snapshot or shipped client can be refused, and every fixture changes in the same pull request.

**Goal:** `packages/contracts` refuses a `type_answer` question whose key has no `maxTypos`, wherever a question with its key travels (a session's snapshot, the Global Daily set, the OpenAPI document), so no path reaches a device or the server's grader with the engine's tolerant default.

**Architecture:** `contracts` stops embedding `mvpRegistry.questionSchema` for a keyed question and builds its own from the same engine modules: `createRegistry` over `mvpQuestionTypes`, with the `type_answer` module's key schema made to require `maxTypos`. Everything else about the union (strictness, the engine's `check`, the order, a sixth type) still comes from the engine. Because the rule is a required property and not a refinement, `z.toJSONSchema` writes it into the OpenAPI document too.

**Tech stack:** zod `^4.6.7` (`ZodObject.required`), Vitest, fast-check (already a dev dependency of `content-tools`). No new dependency.

**Spec:** QT-03 ("A typed answer is exact by default: it forgives no typo unless the question's author switches tolerance on"). ADR 0082 decision 1 and its "remaining gap (proposed ticket P1)", ADR 0021 R6 and its note of 2026-12-01, ADR 0020, ADR 0023, `docs/plans/CT-02.md` (P1, review item 4, R1), `docs/coding-standards.md` CS-4, CS-5, CS-9, CS-10, CS-29, CS-30.

**Branch:** `feat/ENG-05-maxtypos-contract`, from `main` at `2cc753c`. Pull request body: `Closes #36`.

## Changes during the build

The plan below is as approved. These are the places where what was built differs from it.

1. **Tasks 1 and 2 are one commit.** Once `sessionQuestionSchema` used `publishedQuestionSchema`, the OpenAPI test "bodies are named after their endpoint unless they are shared" failed until `sharedSchemas.Question` named it too, so neither commit was green alone.
2. **A `maxTypos` held only on the key's prototype is accepted, and the test for it was dropped** (Review Focus 1). zod reads the inherited value and writes it into the parsed output as an own property, and JSON can't carry a prototype, so nothing from the wire reaches that case. `maxTypos: undefined` is still refused and tested. ADR 0096 lists it under the alternatives.
3. **A second negative control**, beside the one Task 1 step 6 names: the derivation without `.required` makes five QT-03 tests fail. A third, on `content-tools`: a build that stops writing `maxTypos` fails the new property and examples tests.
4. **The error messages avoid the word "require"**, which `tests/node/boundaries.test.ts` refuses in `src` as a bare word.

## No disagreement to grill

The spec, the ADRs and the engine agree once ADR 0082 is read with them. The engine's own default is tolerant (ADR 0021 R6, untouched). Authored content never uses it: `buildEngineQuestion` writes `maxTypos` into every typed key, 0 unless the author opts in (EG-33, ADR 0082). ENG-05 adds only that the wire refuses a typed key that skipped that step. Nothing here sets a default: a missing `maxTypos` is refused, never read as 0 (CS-9: a default that matters is written in one place, and that place stays `buildEngineQuestion`).

## Decisions for the PM to confirm

Approving the plan confirms these. They become ADR 0096, `contracts requires a typed answer's maxTypos`, status Proposed.

| # | Decision | Why |
|---|---|---|
| D1 | `contracts` derives its keyed question schema from the engine's modules with `createRegistry`, the `type_answer` key passed through `.required({ maxTypos: true })`. It is exported as `publishedQuestionSchema` (type `PublishedQuestion`) and replaces `mvpRegistry.questionSchema` in `sessionQuestionSchema` and in the OpenAPI component `Question`. | Checked on this branch on 2026-12-10: a key without `maxTypos` fails at `key.maxTypos`, `maxTypos: undefined` fails, an extra key still fails (strict kept), 4 still fails (the engine's cap), the engine's `check` still runs, and the JSON Schema says `required: ["accepted", "maxTypos"]`. A `superRefine` on the engine's union would do the zod half in five lines, but `z.toJSONSchema` drops refinements, so the OpenAPI document would still accept the key ENG-05 exists to refuse (ADR 0023: the document comes from the zod). |
| D2 | `contracts` names one question type, `type_answer`, in one function. This is a bounded exception to CS-4 ("no code outside it switches on a type"), recorded in ADR 0096. The function throws when the module list has no `type_answer` module, or its key isn't an object with a `maxTypos` field, so an engine change can't silently drop the rule. | The ticket is about one type's key. The alternative, a field on the engine's module such as `requiredOnTheWire: ['maxTypos']`, changes `quiz-engine`, which ADR 0082 keeps untouched and which is outside this ticket. If the PM prefers it, it is a proposed ticket and D2 is undone there. |
| D3 | The engine stays as it is: `mvpRegistry.questionSchema` still takes a typed key without `maxTypos`, `gradeAnswer` still grades any triple with R6's default, and the engine's shared fixtures keep their keys without `maxTypos`. | Those fixtures test the engine's own default (ADR 0021 R6) and run on Hermes (FND-05b). The grader is reached through `contracts`: a device grades a snapshot it parsed, and the server re-grades from a snapshot it stored. A caller that hands `gradeAnswer` an unparsed triple is outside any schema; see "Not closed" below. |
| D4 | `playerQuestionItemSchema` is unchanged. | It holds no key. |

## Files

| File | Change |
|---|---|
| `packages/contracts/src/questions.ts` | Add `requireTypedTolerance(modules)` (internal) and `publishedQuestionSchema`, `PublishedQuestion` (exported). `sessionQuestionSchema.question` uses `publishedQuestionSchema`. Comments say why. |
| `packages/contracts/src/index.ts` | Export `publishedQuestionSchema` and the type `PublishedQuestion`, by name. |
| `packages/contracts/src/endpoints.ts` | `sharedSchemas.Question` becomes `publishedQuestionSchema`. |
| `packages/contracts/src/fixtures/questions.ts` | `solveForX` (number, `7`) and `solitudeAuthor` (`Gabriel García Márquez`) gain `maxTypos: 0`. These are the only typed keys among the fixtures; the session, daily and completion fixtures reuse them through `questionSetFixture`. |
| `packages/contracts/tests/questions.test.ts` | New tests, Task 1. |
| `packages/contracts/tests/openapi.test.ts` | One new test, Task 2. |
| `packages/contracts/tests/public-api.test.ts` | The two new names in its lists. |
| `packages/content-tools/tests/contract.test.ts` | The test "until P1, the session question also takes the as-written typed question" turns round, as its own comment says it should, and one property test is added (Task 3). |
| `packages/content-tools/tests/node/examples.test.ts` | One test: every question built from `content/` parses as `publishedQuestionSchema`. |
| `packages/content-tools/tests/build.test.ts` | Two comments only (lines 24 and 63): "P1 closes it" becomes what is true after ENG-05 (the wire refuses it; `gradeAnswer` itself still takes a raw triple, by ADR 0021 R6). No assertion changes. |
| `docs/adr/0096-contracts-requires-a-typed-answers-maxtypos.md` | New, Proposed: D1 to D4, the alternatives, and what stays open. |

Untouched: `packages/quiz-engine`, `packages/content-tools/src`, `content/` (both example typed files already build with `maxTypos`; `examples.test.ts` holds that), `apps/*` (no app or API code reads a keyed question; `apps/api/tests/openapi.test.ts` compares the served document with `generateOpenApi`, so it follows the change), `docs/roadmap.md`, `docs/traceability.md`, `docs/adr/README.md`, `docs/design/`.

## Global constraints

- `contracts/src` imports only `zod`, `@repo/content-blocks`, `@repo/quiz-engine`; `tests/node/boundaries.test.ts` holds it. `createRegistry` and `mvpQuestionTypes` are already public exports of the engine.
- Embedded, not restated (CS-5): the derived schema takes every module, payload, key and `check` from the engine; the only thing `contracts` adds is `required({ maxTypos: true })` on one key.
- No transform, no default on read (CS-6). A missing `maxTypos` is an issue at `question.key.maxTypos`, never a 0.
- Tests are named for the requirement (`QT-03: …`) and written red first (CS-29); the rule is shown failing when broken (CS-30).
- Conventional commits ending `(ENG-05)`, author `56245314+dilipbk@users.noreply.github.com`; `pnpm verify` green before each commit.

## Review Focus

1. **`maxTypos: undefined`, or a key holding the field through its prototype.** Both must be refused: an own property with a number is what the build writes. Task 1 tests `undefined` and an `Object.create({ maxTypos: 0 })` key.
2. **A number question.** `format: 'number'` keys need `maxTypos` too (the build writes 0 there, EG-35); `solveForX` is the fixture that proves it, and a test refuses it without the field.
3. **The OpenAPI document and the zod disagreeing.** The document must refuse what the zod refuses. Task 2 checks the component and runs the ajv fixture check that `tests/node/openapi-validity.test.ts` already does.
4. **A sixth question type.** It must pass through the derived schema exactly as the engine's. Task 1's equivalence test runs over every engine grading fixture, so a new type with fixtures is covered without a change here.
5. **An engine change that renames or drops `maxTypos`.** `requireTypedTolerance` throws at import; a test hands it a module list without the field and without the type.

---

## Tasks

### Task 1: `publishedQuestionSchema`, red first

**Files:** `packages/contracts/tests/questions.test.ts`, `packages/contracts/src/questions.ts`, `packages/contracts/src/index.ts`, `packages/contracts/tests/public-api.test.ts`, `packages/contracts/src/fixtures/questions.ts`.

**Produces:**
- `requireTypedTolerance(modules: readonly AnyQuestionTypeModule[]): readonly AnyQuestionTypeModule[]`, internal to `questions.ts` (exported from the file for its test, not from `index.ts`). Returns the list in order, with the `type_answer` module's `keySchema` replaced by `keySchema.required({ maxTypos: true })`. Throws `Error` naming the reason when there is no `type_answer` module, or its `keySchema` isn't a `z.ZodObject`, or its shape has no `maxTypos`.
- `publishedQuestionSchema: z.ZodType<PublishedQuestion>` = `createRegistry(requireTypedTolerance(mvpQuestionTypes)).questionSchema`.
- `type PublishedQuestion = Exclude<Question, { type: 'type_answer' }> | (Extract<Question, { type: 'type_answer' }> & { key: { maxTypos: number } })`.
- `sessionQuestionSchema.question` is `publishedQuestionSchema`, so `SessionQuestion['question']` is `PublishedQuestion` and a fixture without `maxTypos` stops compiling as well as parsing.

- [ ] **Step 1: Write the failing tests** in `questions.test.ts`, in a `describe('QT-03: a typed answer carries maxTypos on the wire (ADR 0082, 0096)')`:
  - `QT-03: a type_answer key with no maxTypos is refused, at question.key.maxTypos` — the `solitudeAuthor` fixture without the field fails `sessionQuestionSchema`, and the issue path is `['question', 'key', 'maxTypos']`. Same for `publishedQuestionSchema` (path `['key', 'maxTypos']`), `questionSetSchema` and `dailySetSchema`.
  - `QT-03: a number question needs maxTypos too` — `solveForX` without it fails.
  - `QT-03: maxTypos undefined, or only on the key's prototype, is refused`.
  - `QT-03: maxTypos 0 to 3 is accepted and 4 is refused (ADR 0021 decision 6)`.
  - `QT-03: apart from a typed key without maxTypos, the contract accepts exactly what the engine accepts` — for every question in `@repo/quiz-engine/fixtures`' grading fixtures, and every contracts fixture, `publishedQuestionSchema.safeParse(q).success === (mvpRegistry.questionSchema.safeParse(q).success && !(q.type === 'type_answer' && !Object.hasOwn(q.key, 'maxTypos')))`. The expected value is built from the engine's schema, never from the code under test (CS-29).
  - `requireTypedTolerance throws when the engine has no type_answer, or its key has no maxTypos` — two hand-built module lists.
  - Add `publishedQuestionSchema` to the runtime list and `PublishedQuestion` to the type list in `public-api.test.ts`.

- [ ] **Step 2: Run them and see them fail.** `pnpm --filter @repo/contracts test -- questions public-api`. Expected: the import of `publishedQuestionSchema` fails; with a stub `= mvpRegistry.questionSchema`, the four QT-03 refusals fail and the rest pass. Record the red output for the pull request.

- [ ] **Step 3: Implement** `requireTypedTolerance`, `publishedQuestionSchema` and `PublishedQuestion` in `questions.ts`, and wire `sessionQuestionSchema`. One cast, of the schema's type only (`as z.ZodType as z.ZodType<PublishedQuestion>`), the way the engine's registry casts its own unions; the equivalence test and a `expectTypeOf` line hold it.

- [ ] **Step 4: Run the package's tests.** `pnpm --filter @repo/contracts test`. Expected: the new tests pass and `tests/fixtures.test.ts` fails on `solve-for-x` and `solitude-author` (and the session and daily fixtures built from them), and `pnpm --filter @repo/contracts typecheck` fails on the same two fixtures. This is the done-when's "every fixture passes" seen red.

- [ ] **Step 5: Fix the fixtures.** `maxTypos: 0` on both keys. Then `pnpm --filter @repo/contracts test` and `typecheck` pass.

- [ ] **Step 6: Negative control (CS-30).** Point `sessionQuestionSchema.question` back at `mvpRegistry.questionSchema` locally, run `questions.test.ts`, see the QT-03 tests fail, restore. Paste both runs into the pull request.

- [ ] **Step 7: Commit.** `feat(contracts): a type_answer key must carry maxTypos (ENG-05)`.

### Task 2: the OpenAPI document says the same

**Files:** `packages/contracts/src/endpoints.ts`, `packages/contracts/tests/openapi.test.ts`.

- [ ] **Step 1: Failing test** `QT-03: the document's Question requires maxTypos on a type_answer key, as the schema does` — in `document.components.schemas.Question`, the `oneOf` branch whose `type.const` is `type_answer` has `key.required` containing `maxTypos`; every other branch equals the same branch of `z.toJSONSchema(mvpRegistry.questionSchema)`.
- [ ] **Step 2: Run, see it fail** (`Question` is still the engine's union).
- [ ] **Step 3:** `sharedSchemas.Question = publishedQuestionSchema`.
- [ ] **Step 4:** `pnpm --filter @repo/contracts test`, which includes `tests/node/openapi-validity.test.ts`: the document is still valid OpenAPI 3.1 and every fixture validates against it with ajv. Then `pnpm --filter @repo/api test` to see `GET /openapi.json` still equals the generated document.
- [ ] **Step 5: Commit.** `feat(contracts): the OpenAPI Question requires a typed answer's maxTypos (ENG-05)`.

### Task 3: the content pipeline's built questions pass

**Files:** `packages/content-tools/tests/contract.test.ts`, `packages/content-tools/tests/node/examples.test.ts`, `packages/content-tools/tests/build.test.ts` (comments).

- [ ] **Step 1: Turn the P1 test round.** `QT-03: the as-written typed question, with no maxTypos, is refused as a session question (ENG-05)` — same setup, `success` is `false`, and the issue path is `['question', 'key', 'maxTypos']`. It went red on `main` the moment Task 1 landed, which shows it was guarding the gap.
- [ ] **Step 2: Property** `QT-03: every built typed question parses as contracts' publishedQuestionSchema` — fast-check over the `typedDraft` space the build's property test already uses (letters only, 5 to 20 characters, `maxTypos` in {absent, 0, 1, 2}): `publishedQuestionSchema.safeParse(buildEngineQuestion(fileOf(draft))).success` is `true`.
- [ ] **Step 3: Examples** `QT-03: every question built from content/ parses as contracts' publishedQuestionSchema` in `examples.test.ts`, beside "every typed key built from content/ has maxTypos", over every question file the folder holds.
- [ ] **Step 4:** the two comments in `build.test.ts`.
- [ ] **Step 5:** `pnpm --filter @repo/content-tools test`, then commit `test(content-tools): built questions pass the contract's maxTypos rule (ENG-05)`.

### Task 4: ADR 0096, verify, pull request

- [ ] **Step 1:** write `docs/adr/0096-contracts-requires-a-typed-answers-maxtypos.md` (Proposed; context from ADR 0082's P1; D1 to D4; alternatives: a refinement, an engine field, defaulting to 0 on read; consequences for BE-04, BE-05, BE-06, FE-05 and CMS-01). Commit `docs(adr): 0096, contracts requires a typed answer's maxTypos (ENG-05)`.
- [ ] **Step 2:** `pnpm verify`; walk the edge cases below; re-read the whole diff.
- [ ] **Step 3:** push, open the pull request (`Closes #36`, QT-03, the red runs from Task 1 steps 2, 4 and 6), report DONE.

## How each done-when line is proven

| Done-when | Proof |
|---|---|
| A key with no `maxTypos` fails the contract's schemas | `questions.test.ts`: the four QT-03 refusal tests, across `publishedQuestionSchema`, `sessionQuestionSchema`, `questionSetSchema` and `dailySetSchema` (the Global Daily body and the session create response both carry `questionSetSchema`); `openapi.test.ts` for the document; the negative control in the pull request. |
| Every fixture passes | `contracts`' `tests/fixtures.test.ts` and `tests/node/openapi-validity.test.ts` (every fixture parses and validates against the document), seen red before the two fixtures change; the engine's fixtures are untouched and still pass (D3). |
| The content pipeline's built questions pass | `content-tools`' property test and `examples.test.ts` test from Task 3, and the existing "a built question … parses as contracts' sessionQuestionSchema". |
| QT-03 | The above, with ADR 0096 tying the wire rule to EG-33. |

## Edge cases for this ticket's risks

- **Older app, newer server:** an app built before ENG-05 reads `maxTypos` as optional, so a key that always carries it parses there. Nothing breaks.
- **Newer app, older data:** a snapshot stored before ENG-05 without the field would be refused, but none exists: no session or content route is built.
- **Retry and duplicate, concurrency, time zone, offline:** not touched; the change is a pure schema.
- **Largest text, screen reader, Reduce Motion:** no user interface.

## Not closed by this ticket

- `gradeAnswer` grades any `{ type, payload, key }` it is handed with R6's default (D3). The device and the server only grade what they parsed through `contracts`, so this is a rule for callers: BE-06's re-grade reads the stored snapshot, and BE-04 writes only built questions (ADR 0082). If the PM wants the engine itself to refuse, that is a proposed `quiz-engine` ticket.
