# 0096. `contracts` requires a typed answer's `maxTypos`

|                  |                                                                                                                        |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------- |
| **Status**       | Accepted                                                                                                               |
| **Date**         | 2026-12-10                                                                                                             |
| **Ticket**       | `ENG-05` (ADR 0082's proposed ticket P1, from CT-02's review, pull request 16)                                         |
| **Requirements** | QT-03; EG-33; ADR 0020, ADR 0021 (R6), ADR 0023, ADR 0082; coding standards CS-4, CS-5, CS-9                           |

## Context

QT-03 says a typed answer is exact by default, and an author switches typo tolerance on per question (the owner's ruling of 2026-11-21, EG-33). The engine says otherwise when a key has no `maxTypos`: it forgives up to two typos (ADR 0021, R6). ADR 0082 reconciled the two without touching the engine. The content build writes `maxTypos` into every typed key, 0 unless the author sets 1 or 2, so authored content never uses the engine's default.

That left the gap ADR 0082 named as P1. `contracts` embedded the engine's `mvpRegistry.questionSchema`, which takes a typed key with no `maxTypos`. So a question that skipped the build, such as one imported or edited by another route, would parse as a session question and be graded with the tolerant default on every device and on the server. "Austria" would be correct for "Australia".

## Decision

1. **A question that carries its key has `maxTypos` on a `type_answer` key, or it is refused.** `contracts` exports `publishedQuestionSchema` (type `PublishedQuestion`). `sessionQuestionSchema` uses it, so the question set, the Global Daily set and the session create response do too, and so does the OpenAPI component `Question`. A missing `maxTypos`, or `maxTypos: undefined`, is an issue at `question.key.maxTypos`. It is never read as 0: the one place that writes the default stays the content build (CS-9).
2. **It is built from the engine's modules, not added to the engine's union afterwards.** `publishedQuestionSchema` is `createRegistry` over `mvpQuestionTypes`, with the `type_answer` key schema passed through zod's `.required({ maxTypos: true })`. The payloads, the keys, the strictness, the engine's `check` and the order of the union all come from the engine (ADR 0020, CS-5). The rule is a required property, not a refinement, so the generated OpenAPI document lists `maxTypos` as required too (ADR 0023).
3. **`contracts` names one question type, in one function and its type.** `requireTypedTolerance` and the type `PublishedQuestion` are a bounded exception to CS-4 ("no code outside a type's module switches on a type"), accepted by the PM on 2026-12-10. It throws when the engine has no `type_answer` module, or its key isn't an object with a `maxTypos` field, so an engine change can't quietly drop the rule.
4. **The engine is unchanged.** `mvpRegistry.questionSchema` still takes a typed key without `maxTypos`, `gradeAnswer` still grades any triple with R6's default, and the engine's shared fixtures keep their keys as they are: they test the engine's own default, and run on Hermes (FND-05b).
5. **The keyless player question is unchanged**, because it holds no key.

## Alternatives considered

| Alternative                                                                             | Why not                                                                                                                                                                                                                                                       |
| --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A `superRefine` on `mvpRegistry.questionSchema`                                         | Five lines, but `z.toJSONSchema` drops refinements, so the OpenAPI document would still accept the key this decision refuses, and the document and the zod would disagree.                                                                                      |
| A field on the engine's module, such as `requiredOnTheWire: ['maxTypos']`               | It avoids naming a type in `contracts`, but it changes `quiz-engine`, which ADR 0082 keeps untouched and which was outside ENG-05. If it is wanted later, it replaces decision 3.                                                                             |
| Make the engine refuse a typed key without `maxTypos`                                   | It closes the direct `gradeAnswer` path too, but it changes R6 and the shared fixtures, and every device and the server only grade questions they parsed through `contracts`. Left as a proposed `quiz-engine` ticket.                                         |
| Default a missing `maxTypos` to 0 when `contracts` reads it                             | CS-6 forbids a default on read, and CS-9 keeps the default in one place. A question that reaches the wire without it skipped the build, which is worth refusing, not mending.                                                                                  |
| Refuse a `maxTypos` held only on the key's prototype                                     | zod reads it and writes it into the parsed output as an own property, and JSON can't carry a prototype, so nothing from the wire can reach that case. A refinement for it would guard nothing real.                                                            |

## Consequences

- **BE-04 (the content store).** It checks what it publishes with `publishedQuestionSchema`. A question that didn't come through `buildEngineQuestion` is refused there before it is stored.
- **BE-05 and BE-06 (sessions and completions).** A snapshot is built from stored questions and parsed with `questionSetSchema`, so a typed key in it always carries `maxTypos`, and the server re-grades with the author's value.
- **FE-05 (the client and the fake server).** The fake server's fixtures carry `maxTypos`. An app built before this change reads `maxTypos` as optional, so it parses the new bodies.
- **CMS-01 (the admin console).** An edit path that writes a question writes `maxTypos`, as the build does.
- **The OpenAPI document** differs in one place: the `type_answer` branch of `Question` lists `maxTypos` under `required`.
- **Not closed:** a caller that hands `gradeAnswer` an unparsed triple still gets R6's default. That is a rule for callers, not a schema.
