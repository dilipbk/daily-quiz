# 0082. Content files, and where the typo default lives

| | |
|---|---|
| **Status** | Proposed |
| **Date** | 2026-12-01 |
| **Ticket** | `CT-02` |
| **Requirements** | SAFE-07, PLAY-06, A11Y-10, DLY-08, L10N-06, QT-03; EG-33 to EG-36; ADR 0008, ADR 0020, ADR 0021; ADR 0083 for the word lists |

## Context

CT-03 will write questions, BE-04 will import them and CMS-01 will review them, and all three need one agreed file. The engine already defines what a question is: a `{ type, payload, key }` triple, checked by `mvpRegistry.questionSchema` (ADR 0020). ADR 0008 defines the blocks. What was missing is the file around them, the checks that run before a reviewer looks, and one decision the owner made on 2026-11-21 (EG-33): a typed answer is exact unless the author turns typo tolerance on. ADR 0021's R6 has the engine default to a tolerance of up to 2 typos, so the two had to be reconciled without touching the engine.

Two facts shaped the answer. A wrong fact costs more than a missing quiz, so a file may not carry a status that someone could set by hand. And a drafter may be a person or an AI run, so the file records handles, never names.

## Decision

1. **The file format.**
   - YAML 1.2, `core` schema, one item per file, in a fixed layout: `questions/<domain>/<id>.yaml`, `quizzes/<id>.yaml`, `collections/<slug>.yaml`, `dailies/<YYYY-MM-DD>.yaml`. Only `.yaml` files are read; a `.yml` file or a file elsewhere is an error (`file.unknown_kind`). So is a symbolic link under the root, which is never followed, so that a linked folder can't pass `--ready` as "0 files". A root that is itself a link is read as the folder it points to.
   - The reader refuses aliases and anchors, explicit tags, duplicate keys, more than one document, and tabs. A number or a boolean where text belongs is refused with "quote it exactly as you meant it", because YAML would otherwise read `1.50` as 1.5 and `0x10` as 16 without a word.
2. **Shorthand.** A string where blocks are expected is one paragraph holding that text exactly. It is never read as Markdown. `text.looks_like_markup` warns when the text looks like Markdown, so an author who meant formatting writes blocks.
3. **The engine's triple is not restated.** The file holds `{ type, payload, key }` as the engine defines it, and `mvpRegistry.questionSchema` checks it. No schema here restates a type's own. One per-type map in content-tools (`typeMap`, written `satisfies Record<QuestionType, …>`) is the only place that names types, as the consequences of ADR 0020 allow. A new question type fails to compile until the map covers it.
4. **The typo default (EG-33, the owner's ruling of 2026-11-21).**
   - `buildEngineQuestion` always writes `maxTypos` into a typed key: 0 unless the file sets 1 or 2. EG-34 caps it at 2 in a file, although the engine allows 3.
   - The engine is untouched. ADR 0021's R6 remains true of the engine itself. For authored content this replaces ADR 0021's rejected alternative "Typo tolerance off until authors opt in", which that ADR turned down.
   - **Only a validated file builds.** `buildEngineQuestion` builds the very file `validateQuestion` returned, and only when none of that file's issues is an error. Pending issues and warnings are allowed, so a draft builds. Any other object throws, even a copy equal to an approved file, with a message to validate the file first. `validateQuestion` returns a frozen copy, so an approved file can't change after approval, and records the approval in a `WeakSet` that no entry point lets a caller add to. The approval covers the file's own rules only. Errors `validateBank` adds across files (`id.duplicate`, `file.name_mismatch`, lint (a)'s `typed.near_place`) don't withdraw it, so BE-04 must import only files `validateBank` reports ready (P11). `validateBank`'s report holds no question file, so nothing it returns can be built.
   - **The as-written question has its own type.** The file `validateQuestion` returns is typed deep-readonly, as it is frozen, so its question (`AsWrittenQuestion`) can't be passed where the engine's `Question` is wanted, for any of the five types. Only `buildEngineQuestion`'s result is a `Question`. The readonly arrays keep four types apart. A true_false question holds no array, so its empty payload is typed as a record of `unknown` fields, which the engine's `Record<string, never>` refuses.
   - The rules that grade a key (the typed rules and lint (a)) check files that may still have errors, so they build with an internal builder. Neither entry point exports it, or the approval. `assertBuiltKey` still stops a rule running against a key that did not come from the build step.
   - **The remaining gap (proposed ticket P1):** types can't close two paths. The engine's `gradeAnswer` takes any `{ type: string; payload: unknown; key: unknown }`, and `contracts`' `sessionQuestionSchema.parse` takes `unknown`, so nothing in this package stops a caller handing either one the as-written question, whose typed key has no `maxTypos` and would take the engine's default. `contracts`' session and published question should refuse a `type_answer` key with no `maxTypos`. P1 must land before BE-04.
5. **Three severities, three levels.**
   - Every issue is an `error`, `pending` or `warning`. An error makes a file `invalid`; pending issues make it a `draft`; a file with neither is `ready`, which means ready for review. Warnings never change the level.
   - `content:validate --ready` makes anything pending fail the run. CT-03's "pass" means `content:validate --ready` exits 0.
   - A file carries no status. Review happens in CMS-01 after import (DLY-08, SAFE-07).
6. **Identity is a handle, not a name.** `{ person: <handle> }` or `{ ai: { model, run } }`. The checker may not be the drafter (EG-02, FC-01): the same person handle, or the same AI run, is an error.
   - A handle is 1 to 39 lowercase letters, digits and hyphens, starting with a letter or a digit.
   - `model` and `run` are each 1 to 64 characters from `A-Z a-z 0-9 . _ : -`. So `/` and `@` are refused today: a model written `google/gemini-2.5` must be written `google-gemini-2.5`. Widening the set is a one-line change if a real id needs it.
7. **Ids.**
   - The file mints them: lowercase and hyphenated, at most 64 characters, equal to the file name, and permanent (TX-10). A reference carries no version before import; BE-04 sets version 1 when it imports.
   - `id.contains_answer` refuses an id that holds one of its own answers as whole hyphen-separated words (an accepted entry, or the correct option's text, normalized and at least 2 characters long). An id names the subject, never the answer.
   - The answer is read as an id would spell it: split on every character an id can't hold, and again with the separators inside numbers removed. So "20,000 Leagues Under the Sea" is found in `20-000-leagues-under-the-sea` and in `20000-leagues-under-the-sea`.
   - **For BE-04:** whether the file's id is the public id is BE-04's decision.
8. **Duplicates (review item 4, the PM's ruling).**
   - Two options (or ordering items) are duplicates, `options.duplicate` (error), when they are equal after all four of these: NFC; collapsing white space; removing zero-width characters (U+200B, U+200C, U+200D, U+2060, U+FEFF); and case folded with no locale. Bold and italic don't count. A superscript or subscript mark does, as the Unicode character would: "10" with a superscript "2" is not "102". Math and code compare by their source with white space collapsed, images and clips by asset id, and each block's type counts.
   - The error's message names both by id and shows each as written: `Option "b" ("Paris ") reads the same as option "a" ("Paris"): they differ at most in case, spacing or characters no one can see. Change one of them.` Two image-only options are named as showing the same media.
   - Two that are equal only under the engine's `normalizeAnswerText` (accents, punctuation, a leading article or a dash: "x" and "−x", "its" and "it's", "Bogotá" and "Bogota") get the warning `options.near_duplicate`. Its message shows both as written and both normalized, and asks the reviewer to confirm they are different answers. Math and code never get it.
   - This replaces the script signature and its known false positive: "x²" and "x2", and "A" and "A−", are now warnings, and no message suggests writing "A minus".
   - Aliases that are alike once normalized only warn (`typed.aliases_alike`).
9. **Images and audio.** A question that holds an image or audio asset gets `asset.licence_unrecorded`, which is pending. It stays so until P4 decides where the licence and credit are recorded (EG-59, FC-13). Such a question cannot reach `ready` before then.
10. **Lints.** (a) a real answer a typo away from an accepted one, and (b) a missing alias for a grouped number or an initial, are warnings. (c) an accepted entry outside its own tolerance on a number question, and (d) an accepted entry rejected once articles are dropped, are errors. Lint (a) uses a deletion index rather than comparing every pair, and every verdict still comes from `gradeAnswer`, so the lint can never disagree with the engine. The word lists are in ADR 0083.
11. **Two entry points.** `@repo/content-tools` is pure: no `node:` import, no clock, no locale call, so CMS-01 can run it in a browser. `@repo/content-tools/node` walks folders and runs the command. The command takes the content root as an argument. Where real content lives is still the owner's decision (PM question 8), and nothing here waits for it.
12. **Reading a file (review items 2, 3, 13, 14).**
   - **Bytes.** The Node loader decodes each file strictly as UTF-8 and keeps a byte order mark for `readYaml`. A file that isn't UTF-8 (a Latin-1 "é" is byte 0xE9) gets `file.not_utf8` at its first bad byte, else 1:1, so a bad byte is never swallowed as a replacement character in a prompt. It counts as an invalid file.
   - **Size.** `contentPolicy.maxFileBytes` is 65,536 bytes. `validateBank` refuses a larger file with `file.too_large`, counted in UTF-8 bytes, before `readYaml` runs; the Node loader checks the size first and never reads the file, which still appears in the report. The largest example is 3,058 bytes, so the limit is more than twenty times that; a typed question with 20 accepted answers and 20 accepted and 20 rejected examples at 120 characters each is about 8 KB, so every file the length limits allow fits. The limit bounds the work a file can cost. Measured through `validateBank` on a 64 KiB file, 11,000 distinct short keys take about 0.4 s (the YAML parser's duplicate-key check grows faster than the size) and 32,768 nested flow sequences take about 0.1 s; both are under a second, so the limit stays. Locating an issue indexes each mapping once, so thousands of issues in one file stay linear.
   - **Unreadable.** A file the operating system won't open gets `file.unreadable`, naming the OS error code. The run goes on and exits 1, not 2: the exit code 2 is for a command that couldn't run.
   - **A comment that cuts text.** In YAML a "#" after a space ends a plain scalar, so `prompt: Which song reached #1 in 1985?` is the prompt "Which song reached". The reader reports `yaml.comment_cuts_text` (error) when a plain value is followed on its own line by a comment, unless its key is a metadata key; a list item takes its parent's key. Metadata keys are one named list, `metadataKeys` in `policy.ts`, taken from the schemas: ids and slugs, labels from fixed lists, dates, numbers, links, tiers, results and identity fields. Every other key holds text a player or reviewer reads and is checked. A test holds the list to the schemas: a new schema field is either on the list or named as text.
   - **No content files.** A folder with no question, quiz, collection or daily file (strays don't count) prints `No content files under <root>.` and exits 1, with or without `--ready`: a wrong root is as false a pass without `--ready` as with it. A script that ran on an empty folder now fails.
   - **Keys that aren't strings.** An issue under a key YAML reads as a number or a boolean (`1:`, `true:`) is placed at that key's value, as for any key, not at 1:1.

13. **What a player reads (review items 5, 6, 11; EG-25, EG-28, EG-30, EG-31, EG-55, EG-61).**
   - **Lengths count prose.** EG-20 counts the spans a player reads, without the source of math or code blocks. `content-blocks` has no inline math or code kind: the inline `code` mark is formatting on text, which still counts.
   - **Code (EG-61).** A code block over 12 lines, or with a line over 40 code points, is `code.over_limit` (error), one for each limit, naming the count and the limit. A final line feed ends the last line and starts none; a tab counts as one. `content-blocks` already requires the language.
   - **Invisible characters.** U+00A0, U+00AD, U+200B, U+200D, U+2060 and U+FEFF in content or a typed key, and in any string of a quiz, collection or daily set file, are `text.invisible_character` (warning), naming the code point. A zero-width joiner inside an emoji sequence warns too, and a reviewer may leave it.
   - **Direction controls.** The whole Unicode `Bidi_Control` property (U+061C, U+200E, U+200F, U+202A to U+202E and U+2066 to U+2069, matched as `\p{Bidi_Control}`), in any string of the file as written (option ids, sources and the record too), are `text.bidi_control` (error), naming the code point. In a question file the check runs once the shape parses, beside the labels and dates; a file's own id is refused by its pattern first. In a quiz, collection or daily set file it runs on every string, with the invisible-character check, whether or not the shape parses: their titles and descriptions reach players, and every string of a daily set has a pattern, so only this check would name a control there.
   - **Options that point at the others (EG-25).** An option that normalizes to "all of the above", "none of the above", "all of these", "none of these" or "both X and Y", with X and Y single letters or digits, is `options.refers_to_others` (error).
   - **Counts (EG-28, EG-30, EG-31).** `contentPolicy.optionCounts`: a `single_choice` has 3 or 4 options, an `image_choice` 2 to 4 and an `ordering` 3 to 6 items. Another count is `options.count` (error). It is checked only once the engine has parsed the triple, so where the engine's bounds are the same (`image_choice` and `ordering` today) the engine alone reports it. An `ordering` of other than 4 items is `ordering.not_four` (warning), unless its difficulty is `hard`.
   - **Dated wording (EG-55).** "currently", "recently", "this year" and "so far" (`contentPolicy.datedWords`), whole words in any case, in the prose of the prompt, the explanation, options and items (alt text and transcripts too, never math or code), are `text.dated_wording` (warning).

## Alternatives considered

| Alternative | Why not |
|---|---|
| JSON files | No comments, no multi-line text without escapes, and a trailing comma loses the file. Drafters, human or AI, write YAML more safely and reviewers read it more easily. |
| `js-yaml` | It keeps no document tree, so an issue could not point at a line and column. `yaml` does, and it refuses duplicate keys and aliases by option. |
| A `status` field in the file | A hand-edited status could say `ready` for a file that is not. The level is computed from the issues, and review state belongs to CMS-01. |
| Keep the typo default in the engine | The engine's default is right for the engine (ADR 0021), and changing it would change grading for every caller. The build step is the one place authored content passes through. |
| Per-type authoring shapes that restate the engine | Two schemas per type would drift, and the engine's own `check` would still be needed. The triple is checked where it is defined. |
| Compare every answer with every other for lint (a) | The cost grows with the square of the bank. A deletion index finds the candidates, and `gradeAnswer` judges them: 3,000 questions take under two seconds. |
| Exempt nothing in the duplicates rule | "x²" and "x2" are different options in a maths question and would be refused. The script signature lets them pass and keeps "H₂O" against "H₂O" refused. |

## Consequences

- **BE-04** imports only through `buildEngineQuestion`, on the file `validateQuestion` returned with no error, so `maxTypos` is always present, and only files `validateBank` reports ready (P11). It waits for P1. It decides whether the file's id is the public id and sets version 1.
- **CMS-01** uses the pure entry, `typeMap` and the levels. It runs the same checks in the browser that the command runs in CI.
- **CT-03** runs `content:validate --ready` and treats exit 0 as a pass.
- **FE-04** is unaffected: nothing here touches what a device reads.
- **Proposed tickets:**
  - P1: `contracts`' session and published question must carry `maxTypos` on a `type_answer` key (FS, S).
  - P2: ordering ties (FC-10), an optional value on each item and a lint for items that tie.
  - P3: a capitals word list for lint (a).
  - P4: where an image's licence and credit are recorded (EG-59, FC-13).
  - P5: the checklist's "words that call for a second look" warn when fewer than two tier A or B sources back them (FC-04).
  - P6: validate with the tunables `/config` serves, once BE-01 exists (`--tunables`).
  - P7: a pointer in ADR 0021 to this ADR. The PM takes it.
  - P8: `contracts` exports a strict `{ title, url }` source-link schema, so content-tools stops restating it. A contract test holds the two together meanwhile.
  - P9: `content-blocks` exports its text walker, so content-tools stops restating `textsOf` and `codePoints`.
  - P11: BE-04 imports only files `validateBank` reports ready, since a file's own approval doesn't see bank-level errors (BE, S).
- Revisit when a second content locale arrives. Neighbour candidates are normalized in their own locale but graded in the file's locale, which is right for English only.
