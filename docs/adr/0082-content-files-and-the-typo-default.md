# 0082. Content files, and where the typo default lives

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-01, accepted 2026-12-02 |
| **Ticket** | `CT-02` |
| **Requirements** | SAFE-07, PLAY-06, A11Y-10, DLY-08, L10N-06, QT-03; EG-33 to EG-36; ADR 0008, ADR 0020, ADR 0021; ADR 0083 for the word lists |

## Context

CT-03 will write questions, BE-04 will import them and CMS-01 will review them, and all three need one agreed file. The engine already defines what a question is: a `{ type, payload, key }` triple, checked by `mvpRegistry.questionSchema` (ADR 0020). ADR 0008 defines the blocks. What was missing is the file around them, the checks that run before a reviewer looks, and one decision the owner made on 2026-11-21 (EG-33): a typed answer is exact unless the author turns typo tolerance on. ADR 0021's R6 has the engine default to a tolerance of up to 2 typos, so the two had to be reconciled without touching the engine.

Two facts shaped the answer. A wrong fact costs more than a missing quiz, so a file may not carry a status that someone could set by hand. And a drafter may be a person or an AI run, so the file records handles, never names.

## Decision

1. **The file format.**
   - YAML 1.2, `core` schema, one item per file, in a fixed layout: `questions/<domain>/<id>.yaml`, `quizzes/<id>.yaml`, `collections/<slug>.yaml`, `dailies/<YYYY-MM-DD>.yaml`. Only `.yaml` files are read; a `.yml` file or a file elsewhere is an error (`file.unknown_kind`). So is a symbolic link under the root, which is never followed, so that a linked folder can't pass `--ready` as "0 files". A root that is itself a link is read as the folder it points to.
   - The reader refuses aliases and anchors, explicit tags, duplicate keys, keys written as a list or a mapping (`yaml.collection_key`), more than one document, and tabs. A number or a boolean where text belongs is refused with "quote it exactly as you meant it", because YAML would otherwise read `1.50` as 1.5 and `0x10` as 16 without a word.
2. **Shorthand.** A string where blocks are expected is one paragraph holding that text exactly. It is never read as Markdown. `text.looks_like_markup` warns when the text looks like Markdown, so an author who meant formatting writes blocks.
3. **The engine's triple is not restated.** The file holds `{ type, payload, key }` as the engine defines it, and `mvpRegistry.questionSchema` checks it. No schema here restates a type's own. One per-type map in content-tools (`typeMap`, written `satisfies Record<QuestionType, …>`) is the only place that names types, as the consequences of ADR 0020 allow. A new question type fails to compile until the map covers it.
4. **The typo default (EG-33, the owner's ruling of 2026-11-21).**
   - `buildEngineQuestion` always writes `maxTypos` into a typed key: 0 unless the file sets 1 or 2. EG-34 caps it at 2 in a file, although the engine allows 3.
   - The engine is untouched. ADR 0021's R6 remains true of the engine itself. For authored content this replaces ADR 0021's rejected alternative "Typo tolerance off until authors opt in", which that ADR turned down.
   - **Only a validated file builds.** `buildEngineQuestion` builds the very file `validateQuestion` returned, and only when none of that file's issues is an error. Pending issues and warnings are allowed, so a draft builds, as an editor's preview needs. Any other object throws, even a copy equal to an approved file, with a message to validate the file first. `validateQuestion` returns a frozen copy, so an approved file can't change after approval, and records the approval in a `WeakSet` that no entry point lets a caller add to.
   - **Building is not approval** (the PM's ruling of 2026-12-02). An import or a publish must check that the file's level is `ready` in `validateBank`'s report: a note for BE-04 and CMS-01. The approval covers the file's own rules only. Errors `validateBank` adds across files (`id.duplicate`, `file.name_mismatch`) don't withdraw it, so BE-04 must import only files `validateBank` reports ready (P11). `validateBank`'s report holds no question file, so nothing it returns can be built.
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
   - Two options (or ordering items) are duplicates, `options.duplicate` (error), when they are equal after all four of these: NFC; collapsing white space; removing every default-ignorable code point (`\p{Default_Ignorable_Code_Point}`: the zero-width characters, the soft hyphen, variation selectors, tag characters, Hangul fillers and the rest; the PM's second review, fix B); and case folded with no locale. Bold and italic don't count. A superscript or subscript mark does, as the Unicode character would: "10" with a superscript "2" is not "102". Math and code compare by their source with white space collapsed, images and clips by asset id, and each block's type counts.
   - The error's message names both by id and shows each as written: `Option "b" ("Paris ") reads the same as option "a" ("Paris"): they differ at most in case, spacing or characters no one can see. Change one of them.` Two image-only options are named as showing the same media.
   - Two that are equal only under the engine's `normalizeAnswerText` (accents, punctuation, a leading article or a dash: "x" and "−x", "its" and "it's", "Bogotá" and "Bogota") get the warning `options.near_duplicate`. Its message shows both as written and both normalized, and asks the reviewer to confirm they are different answers. Math and code never get it.
   - This replaces the script signature and its known false positive: "x²" and "x2", and "A" and "A−", are now warnings, and no message suggests writing "A minus".
   - A superscript or subscript mark against the Unicode character it stands for, such as "H", a "2" marked subscript and "O" against "H₂O" written with U+2082, isn't an error. The strict comparison tells the mark from the character, and the two are alike only once normalized, so they get the warning `options.near_duplicate`. A player sees the same text, and the PM's ruling of 2026-12-02 leaves it a warning, for the reviewer.
   - Aliases that are alike once normalized only warn (`typed.aliases_alike`).
9. **Images and audio.** A question that holds an image or audio asset gets `asset.licence_unrecorded`, which is pending. It stays so until P4 decides where the licence and credit are recorded (EG-59, FC-13). Such a question cannot reach `ready` before then.
10. **Lints.** (a) a real answer a typo away from an accepted one, and (b) a missing alias for a grouped number or an initial, are warnings. (c) an accepted entry outside its own tolerance on a number question, and (d) an accepted entry rejected once articles are dropped, are errors. Lint (a) uses a deletion index rather than comparing every pair, and every verdict still comes from `gradeAnswer`, so the lint can never disagree with the engine. The word lists are in ADR 0083.
    - **Lint (a) runs in two parts** (the PM's second review, fix A). `validateQuestion` looks up the word lists, which need no other file, so one file alone refuses `typed.near_place` and never builds a key EG-35 forbids outright, such as `Iceland` with `maxTypos: 1`. `validateBank` looks up the bank's own answers and leaves out every text a word list holds, so each neighbour is reported once, with the same code, severity and message either way.
11. **Two entry points.** `@repo/content-tools` is pure: no `node:` import, no clock, no locale call, so CMS-01 can run it in a browser. `@repo/content-tools/node` walks folders and runs the command. The command takes the content root as an argument. Where real content lives is still the owner's decision (PM question 8), and nothing here waits for it.
12. **Reading a file (review items 2, 3, 13, 14).**
   - **Bytes.** The Node loader decodes each file strictly as UTF-8 and keeps a byte order mark for `readYaml`. A file that isn't UTF-8 (a Latin-1 "é" is byte 0xE9) gets `file.not_utf8` at its first bad byte, else 1:1, so a bad byte is never swallowed as a replacement character in a prompt. It counts as an invalid file.
   - **Size.** `contentPolicy.maxFileBytes` is 65,536 bytes. `validateBank` refuses a larger file with `file.too_large`, counted in UTF-8 bytes, before `readYaml` runs; the Node loader checks the size first and never reads the file, which still appears in the report. The largest example is 3,058 bytes, so the limit is more than twenty times that. The limit bounds the work a file can cost. Measured through `validateBank` on a 64 KiB file, 11,000 distinct short keys take about 0.4 s (the YAML parser's duplicate-key check grows faster than the size) and 32,768 nested flow sequences take about 0.1 s; both are under a second, so the limit stays. Locating an issue indexes each mapping once, so thousands of issues in one file stay linear.
   - **Unreadable.** A file or a folder the operating system won't open gets `file.unreadable`, naming the OS error code, at its own path (a folder is reported as a stray). The run goes on and exits 1, not 2: the exit code 2 is for a command that couldn't run.
   - **Dates of the record (item 7).** `checkedOn` and each source's `openedOn` may not lie in the future: `factcheck.date_in_future` (error) at the date, when it is more than one day after `today`. No time zone is more than one calendar day ahead of UTC, and the command's default `today` is the UTC date, so a checker's own today can be one day ahead of it; that day passes, and a later one is refused. The arithmetic is `game-rules`' `parseLocalDate` and `daysBetween`.
   - **A comment that cuts text.** In YAML a "#" after a space ends a plain scalar, so `prompt: Which song reached #1 in 1985?` is the prompt "Which song reached". The reader reports `yaml.comment_cuts_text` (error) when a plain value is followed on its own line by a comment, unless its key is a metadata key; a list item takes its parent's key. Metadata keys are one named list, `metadataKeys` in `policy.ts`, taken from the schemas: ids and slugs, labels from fixed lists, dates, numbers, links, tiers, results and identity fields. Every other key holds text a player or reviewer reads and is checked. A test (`tests/yaml.test.ts`) walks the question file, quiz, collection and daily schemas, the content-blocks block schemas and the engine's payload and key schemas, and holds the list to them: every listed key is a key of one of them, every key whose value can be a string is on the list or named as text, and no key is both. It proves the classification is complete for today's schemas, so a new string field fails it until someone decides which it is; it doesn't prove each decision right, so a field's place on either list is the review's to judge. A code block's `source` is text (a player reads it); the record's `checked[].source` is an integer, which the reader never flags.
   - **No content files.** A folder with no question, quiz, collection or daily file (strays don't count) prints `No content files under <root>.` and exits 1, with or without `--ready`: a wrong root is as false a pass without `--ready` as with it. A script that ran on an empty folder now fails.
   - **Keys that aren't strings.** An issue under a key YAML reads as a number, a boolean or null (`1:`, `true:`, `null:`, `~:`) is placed at that key's value, on the key's line, as for any key, not at 1:1. A null key is read as the field `""`. A key written as a list or a mapping (`[a, b]:`) is refused as `yaml.collection_key` at the key, and the file isn't read further: the `yaml` package would turn it into text the file never holds, and warn on the process's stderr (the PM's second review, item 4). Refusing it, rather than silencing the package's warning, keeps every key a field name.

13. **What a player reads (review items 5, 6, 11; EG-25, EG-28, EG-30, EG-31, EG-55, EG-61).**
   - **Lengths count prose.** EG-20 counts the spans a player reads, without the source of math or code blocks. `content-blocks` has no inline math or code kind: the inline `code` mark is formatting on text, which still counts.
   - **Code (EG-61).** A code block over 12 lines, or with a line over 40 code points, is `code.over_limit` (error), one for each limit, naming the count and the limit. A final line feed ends the last line and starts none; a tab counts as one. `content-blocks` already requires the language.
   - **Invisible characters.** Every default-ignorable code point (`\p{Default_Ignorable_Code_Point}`, such as U+00AD, U+200B to U+200D, U+2060 to U+2064, U+FEFF, a variation selector, a tag character or a Hangul filler), and U+00A0, which isn't default-ignorable, in content or a typed key, and in any string of a quiz, collection or daily set file, are `text.invisible_character` (warning), naming the code point (the PM's second review, fix B). The direction controls are default-ignorable too, and are `text.bidi_control` alone: no character gets both. A zero-width joiner or a variation selector inside an emoji sequence warns too, and a reviewer may leave it.
   - **The replacement character.** U+FFFD, with the same reach, is `text.replacement_character` (warning). A decoder that couldn't read a character writes it in its place, so it nearly always marks text damaged before the file was written, and the message asks for the original character. It may be meant, as in a question about encodings, so it only warns.
   - **Direction controls.** The whole Unicode `Bidi_Control` property (U+061C, U+200E, U+200F, U+202A to U+202E and U+2066 to U+2069, matched as `\p{Bidi_Control}`), in any string of the file as written (option ids, sources and the record too), are `text.bidi_control` (error), naming the code point. In a question file the check runs once the shape parses, beside the labels and dates; a file's own id is refused by its pattern first. In a quiz, collection or daily set file it runs on every string, with the invisible-character check, whether or not the shape parses: their titles and descriptions reach players, and every string of a daily set has a pattern, so only this check would name a control there.
   - **Options that point at the others (EG-25).** An option that normalizes to "all of the above", "none of the above", "all of these", "none of these" or "both X and Y", with X and Y single letters or digits, is `options.refers_to_others` (error).
   - **Counts (EG-28, EG-30, EG-31).** `contentPolicy.optionCounts`: a `single_choice` has 3 or 4 options, an `image_choice` 2 to 4 and an `ordering` 3 to 6 items. Another count is `options.count` (error). It is checked only once the engine has parsed the triple, so where the engine's bounds are the same (`image_choice` and `ordering` today) the engine alone reports it. An `ordering` of other than 4 items is `ordering.not_four` (warning), unless its difficulty is `hard`.
   - **Dated wording (EG-55).** "currently", "recently", "this year" and "so far" (`contentPolicy.datedWords`), whole words in any case, in the prose of the prompt, the explanation, options and items (alt text and transcripts too, never math or code), are `text.dated_wording` (warning).

## What the validator does not check

`content:validate` sees only what a file holds, so most editorial rules still need a person. Every rule ID in the editorial guidelines (EG and TA), the fact-check checklist (FC) and the taxonomy (TX) is in exactly one of the three tables below:

- **Checked:** the codes named check the whole rule.
- **Partly checked:** the codes check the part named, and a reviewer checks the rest.
- **Not checked:** a reviewer checks all of it. The table says whether a tool could.

86 EG and TA rules, 17 FC checks and 15 TX rules, 118 in all: 11 checked, 43 partly checked and 64 not checked. Of the 64 not checked, a tool could check 4 and part of 18 more; the other 42 need a person.

Where a tool could check what isn't checked, the row names the proposed ticket that would: P2 to P5 where one already covers it, and P10 for the rest, unless the row says why not. `tests/node/coverage-doc.test.ts` holds this section to the three documents: each ID once, the counts right, only codes that exist, P10's list equal to the rows that name it, and the same lists in `content/README.md`.

### Checked

| Rule | Codes |
|---|---|
| EG-33 | The build writes `maxTypos` into every typed key, 0 unless the file sets it. `schema.invalid_value` refuses more than 2, and `typed.tolerance_forbidden` any on a number question. |
| EG-55 | `text.dated_wording`: "currently", "recently", "this year" and "so far" in the prose a player reads. |
| EG-63 | `daily.pattern` (8 questions: 3 easy, then 3 medium, then 2 hard), `daily.domains` (at least 5), `daily.same_topic`. |
| EG-65 | `daily.first_question`, `daily.type_limits`. |
| TA-02 | `typed.tolerance_forbidden`: tolerance on an answer with a part of one letter or one digit. |
| TA-15 | `typed.accepted_outside_tolerance`. |
| TA-17 | `typed.other_script` (a warning); `locale.unsupported` for any locale but `en`. |
| TX-01 | `taxonomy.unknown_domain`, `taxonomy.unknown_topic`; the schema requires one of each (`schema.missing_field`). |
| TX-07 | `schema.unknown_field`: the file has no subtopic field. When to split a topic is the PM's decision, not a file's. |
| TX-08 | `taxonomy.unknown_tag`. |
| TX-13 | `daily.region_tagged`. |

### Partly checked

| Rule | Checked | Not checked |
|---|---|---|
| EG-02 | A checker who is the drafter, by person handle or AI run (`factcheck.checker_is_drafter`). | Whether an AI checker opened the sources itself and saw none of the draft's reasoning. A file can't show it. |
| EG-12 | Another question with the same normalized answer (`bank.same_answer`, a warning), for the types that have one. | The search by source: nothing lists the other questions that cite the same page, which a tool could (P10). The same fact, from a new angle, with another answer or in another type, needs a person. |
| EG-20 | Every length in characters: past "aim for" warns (`length.over_aim`), and past "never over" is an error (`length.over_limit`). | The aims in words and sentences: a typed answer of 1 to 3 words, an explanation of 1 or 2 sentences. A tool could count them (P10). Whether an option fits one line depends on the screen. |
| EG-21 | The record marks each wrong option against a source (`factcheck.part_unchecked`). | Whether each is certainly wrong. A person. |
| EG-25 | An option that reads "all of the above", "none of the above", "all of these", "none of these" or "both X and Y" (`options.refers_to_others`). | An option named by its position anywhere else, such as "option C" in the prompt or the explanation. A tool could look for it (P10). |
| EG-28 | A `single_choice` of 3 or 4 options (`options.count`, or `question.invalid` where the engine's own bound refuses the count first). | Whether a question of three has no plausible fourth. A person. |
| EG-30 | An `image_choice` of 2 to 4 images (`question.invalid`: the engine's bound is the same). | Images alike in style, crop and quality, and a question answerable from its alt text alone. A person. |
| EG-31 | An `ordering` of 3 to 6 items (`question.invalid`: the engine's bound is the same), and of 4 unless it is hard (`ordering.not_four`, a warning). | The measure and the direction in the prompt, and each item's value in the explanation: a person. Ties: P2. |
| EG-34 | Tolerance on an answer under five characters (`typed.tolerance_too_short`), or with no `toleranceNote` (`typed.tolerance_note_missing`); `maxTypos` over 2 (`schema.invalid_value`). | Whether the search the note describes was done. Lint (a) searches only its word lists and the bank; P3 adds capitals. |
| EG-35 | Tolerance on a number question, an answer with a digit, or an answer with a part of one letter or one digit (`typed.tolerance_forbidden`), and on a country name with another country a typo away (`typed.near_place`). | A person, or a place other than a country, with a real near neighbour: capitals are P3, and word lists of other names, such as people's, are P10. |
| EG-36 | More than two `rejected` with tolerance on (`typed.too_many_near_misses`); a real answer from the word lists or the bank within reach and not rejected (`typed.near_neighbour`, a warning). | Real answers outside those lists: capitals are P3, and word lists of other names are P10. |
| EG-37 | The engine's limits of 20 accepted and 20 rejected entries of 120 characters (`question.invalid`). `typed.accepted_grades_incorrect` cites it too, as a defence no file reaches. | Whether every form a player would type is listed, the first is the full usual form, and none is a misspelling. A person. |
| EG-39 | A tolerance the prompt doesn't state with "about" or "to the nearest" (`typed.tolerance_unstated`), and a number of 100000 or more (`typed.number_too_long`), both warnings. | The unit in the prompt: a tool could look for one of the key's `units` there (P10). Whether `units` is complete, a year or a count has a tolerance of 0, and the tolerance stops short of a plausible wrong answer: a person, since a tool can't tell what the number counts. |
| EG-40 | At least three examples to accept and three to reject (`typed.examples_missing`), each graded by the real grader (`typed.example_mismatch`), and every `rejected` entry among the reject examples (`typed.rejected_not_exercised`). | Whether the examples hold the near-misses a player would really type. A person. |
| EG-43 | The record marks the explanation against a source (`factcheck.part_unchecked`). | Whether every fact in it is in the sources. A person. |
| EG-44 | At least one source (`source.missing`; `source.too_many` past ten), each a canonical `https` link (`source.not_https`) with no tracking parameter (`source.tracking_parameter`). | Free to read, no sign-in, in English, and the page that states the fact, not a home page or a search result. A tool could open each link and see part of that (P10). |
| EG-45 | A source a player is shown whose tier in the record isn't A or B (`factcheck.source_tier`, pending). | Whether the source deserves its tier. A tool could refuse the plainest tier D sites, such as an encyclopedia anyone can edit (P10). |
| EG-53 | A `checkBy` date that has come, or is more than 366 days ahead (`time.check_by`, pending). | Whether a fact changes slowly, and so needs a `checkBy` and its date in the prompt. A tool could ask for a year in the prompt of a question with a `checkBy` (P10). |
| EG-56 | A difficulty of easy, medium or hard on every question (`schema.missing_field`, `schema.invalid_value`). | Whether the label matches the share of players who will answer. Only play shows it (spec §11.5). |
| EG-59 | The licence and credit: a question with an image or audio asset stays pending (`asset.licence_unrecorded`) until P4 decides where they are recorded. | That the image is about what something looks like, reads at phone width and carries no text the question needs. A person. |
| EG-60 | Alt text on every image (`blocks.missing_field`, `blocks.empty`). | That it describes what a player needs without naming the answer. A tool could flag alt text that holds a typed or choice answer's text (P10). |
| EG-61 | A code block's language (`blocks.missing_field`), and at most 12 lines of at most 40 characters (`code.over_limit`). | Math as a `math` block in LaTeX, `mhchem` for chemistry, and inline marks for simple subscripts and superscripts. A tool could flag "H2O" or "m^2" in running text (P10). |
| EG-64 | `daily.region_tagged`; `daily.time_sensitive`, for a question with a `checkBy`. | A time-sensitive question with no `checkBy`: the rule relies on the `checkBy`, so one without it passes. A person. |
| EG-66 | Two questions of a daily set that share an answer (`daily.shared_answer`), for the types that have one, and a question in another daily within 365 days (`daily.reused_within_year`). | A question that gives away another's answer. One whose answer appears in another question's prompt in the same set isn't flagged, which a tool could do (P10). A give-away in other words needs a person. |
| EG-68 | 8 to 10 questions (`quiz.size`), the easiest first (`quiz.easiest_first`), at least two types (`quiz.types`), and a warning on a question outside the quiz's domain (`quiz.off_domain`), for the reviewer to confirm the title's subject covers it. | That the title states one subject, which may be narrower than a domain or, like "The Moon", cross several. A person. |
| EG-69 | Two questions of a quiz that share an answer (`quiz.shared_answer`); a warning on every region-tagged question in a quiz (`quiz.region_tagged`). | A question that gives away another's answer: a person. Whether the title makes the region plain: a tool could look for the region's name in it (P10). |
| TA-01 | With tolerance on, a real answer from the word lists (countries and elements) or the bank that grades correct and isn't accepted (`typed.near_neighbour`, a warning; `typed.near_place` for two countries). | Real answers beyond those lists: capitals are P3, and word lists of other names are P10. |
| TA-05 | An initial whose name without it is neither accepted nor rejected (`typed.initial_no_alias`, a warning). | Whether that name is still this person, and so accepted, or could be someone else, and so rejected. A person. |
| TA-06 | A grouped number with no accepted form without its separator (`typed.grouped_number_no_alias`, a warning). | The form with a space ("20 000"), which the message suggests and nothing requires: a tool could (P10). The number in words: a person. |
| TA-07 | `typed.and_form_missing` (a warning). | "rock-and-roll" and words with an inner "&" (R&B, AT&T), which a ruling skips. A person. |
| TA-08 | A `rejected` entry equal to an accepted one without its article (`typed.accepted_rejected_by_article`), and a hyphenated name with no run-together form (`typed.joined_form_missing`). | Both forms among the accept examples. A tool could look for them (P10). |
| TA-11 | A hyphen between letters with no run-together form accepted (`typed.joined_form_missing`, a warning). | The space part. A tool could, but R4's ruling left it out: read literally, it asks every answer of two words for its run-together form ("PacificOcean"). |
| TA-13 | A unit written with a full stop (`typed.unit_full_stop`, a warning). | Whether `units` holds every unit and symbol a player might type. A person. |
| FC-01 | A checker who is the drafter, by person handle or AI run (`factcheck.checker_is_drafter`). | That an AI checker is a separate run that saw none of the drafter's reasoning. A file can't show it. |
| FC-02 | Every source a player is shown is in the record (`factcheck.source_unchecked`), with a line quoted from it (`schema.missing_field` without one). | That each page opened without payment or sign-in, and that an AI checker quoted the page and not its memory. A tool could open each link (P10); the rest is a person's. |
| FC-05 | The record marks each wrong option against a source (`factcheck.part_unchecked`). | Whether each is wrong under every reasonable reading. A person. |
| FC-10 | The record marks each item against a source (`factcheck.part_unchecked`). | Ties and near ties. P2 gives each item a value a tool can compare. |
| FC-12 | The record marks the explanation against a source (`factcheck.part_unchecked`). | Whether every fact in it passes the checks the key does. A person. |
| FC-13 | The licence and credit: a question with an image or audio asset stays pending (`asset.licence_unrecorded`) until P4. | That the picture shows what the question says, and that the alt text is accurate. A person. |
| FC-17 | The link's form: canonical `https` (`source.not_https`), with no tracking parameter (`source.tracking_parameter`). | That it opens, isn't paywalled and isn't a home page. A tool could open it (P10). |
| TX-09 | A region tag is an assigned ISO code in upper case (`region.invalid_code`). | Whether a question needs one. A person. |
| TX-10 | An id is in one file only (`id.duplicate`), so none is used twice in a bank. `file.name_mismatch` and `id.contains_answer` cite it too, but check the file's name and what the id holds. | That an id is never renamed or reused over time. BE-04 can check that against the ids it has imported; a folder alone can't. |
| TX-14 | A warning on every region-tagged question in a quiz (`quiz.region_tagged`). | Whether the title makes the region plain. A tool could look for the region's name in it (P10). |

### Not checked

| Rule | A tool? | How, or why not |
|---|---|---|
| EG-01 | No | The order of the work isn't in the file. |
| EG-03 | No | Approval happens in CMS-01, which records the reviewer. A file can't show it. |
| EG-04 | No | It needs others' questions to compare with, and "lightly reworded" is a judgment. |
| EG-05 | No | It is how a reviewer acts. |
| EG-06 | No | A judgment. |
| EG-07 | No | A judgment of fact. |
| EG-08 | In part | A lint could flag "best" and "most famous" (P10). An opinion needs a person. |
| EG-09 | No | A judgment. |
| EG-10 | No | A judgment. |
| EG-11 | In part | A lint could flag "above", "previous question" and "today" (P10). |
| EG-13 | No | Whether a term is the point is a judgment, and a readability score means little on one sentence. |
| EG-14 | In part | A lint could flag "NOT", and two negatives in one prompt (P10). |
| EG-15 | Yes | A list of British and American spellings could flag a British one in the text, an accepted spelling whose other form isn't accepted, and an answer whose spelling differs between the two (P10). |
| EG-16 | In part | A lint could flag the words the rule names: "we", "our country", "abroad", "foreign", "America" and "football" (P10). Idioms and slang need a person. |
| EG-17 | No | A judgment. |
| EG-18 | In part | A lint could flag "BC" and "AD", a date written otherwise than "4 July 1776", a season with no months, and a currency symbol with no currency named (P10). |
| EG-19 | No | Which name is the common one is knowledge. |
| EG-22 | No | A judgment. |
| EG-23 | No | A judgment. |
| EG-24 | In part | A lint could flag a right option that is much the longest, or the only one sharing a word with the prompt (P10). |
| EG-26 | In part | A lint could flag number options of different precision, and count across the bank how often the right number is the middle one (P10). |
| EG-27 | No | A judgment. |
| EG-29 | In part | The share of true statements across the bank (P10). The claim itself needs a person. |
| EG-32 | In part | A lint could flag a typed answer of more than three words or with more than six accepted forms (P10). |
| EG-38 | No | A judgment. |
| EG-41 | In part | A lint could flag an explanation that doesn't hold the answer's text (P10). |
| EG-42 | In part | A lint could flag "correct" and "you" (P10). |
| EG-46 | No | A judgment. |
| EG-47 | No | A judgment. |
| EG-48 | In part | A word list could ask for the `alcohol` flag, which the format has and nothing requires (P10). Suitability needs a person. |
| EG-49 | No | A judgment. |
| EG-50 | No | A judgment, and the event's date isn't in the file. |
| EG-51 | No | A judgment. |
| EG-52 | In part | A lint could flag a year in the text within a year of the day of the check (P10). |
| EG-54 | In part | A lint could flag "now", "latest" and "this season" (P10). |
| EG-57 | No | A judgment. |
| EG-58 | Yes | Counts by difficulty and by domain across the bank (P10). |
| EG-62 | No | A judgment of why an image or a math block is there. |
| EG-67 | No | Playing the set happens in CMS-01, not in a file. |
| TA-03 | In part | A lint could flag a Roman numeral with no form in digits accepted (P10). The other forms people type need a person. |
| TA-04 | No | It asks for no change. |
| TA-09 | No | Which orders are normal for a name is knowledge. |
| TA-10 | In part | A list of other names, such as CLDR's country name variants, could ask for the forms not accepted (P10). |
| TA-12 | No | Whether a surname means no one else is knowledge. |
| TA-14 | In part | A lint could ask for a number's word form, such as "twelve" (P10). Other forms, such as "a dozen", need a person. |
| TA-16 | Yes | A number below 1,000 with a tolerance above 0, whose reject examples lack the answer a thousand times larger (P10). |
| FC-03 | No | How the checker searched isn't in the file. |
| FC-04 | In part | P5: a prompt with a word that calls for a second look and fewer than two tier A or B sources. Whether two sources are independent needs a person. |
| FC-06 | No | A judgment against the source. |
| FC-07 | No | A judgment of fact. |
| FC-08 | No | A judgment of fact. |
| FC-09 | No | It needs the source's figures. |
| FC-11 | No | It needs the source. |
| FC-14 | No | A judgment of fact. |
| FC-15 | No | A judgment. |
| FC-16 | No | It needs a list of myths that no tool keeps. |
| TX-02 | No | A judgment. |
| TX-03 | No | A judgment. |
| TX-04 | No | A judgment. |
| TX-05 | No | A judgment. |
| TX-06 | No | A judgment. |
| TX-11 | No | A judgment. |
| TX-12 | No | A judgment. |
| TX-15 | Yes | The share of region-tagged questions across the bank (P10). |

## Alternatives considered

| Alternative | Why not |
|---|---|
| JSON files | No comments, no multi-line text without escapes, and a trailing comma loses the file. Drafters, human or AI, write YAML more safely and reviewers read it more easily. |
| `js-yaml` | It keeps no document tree, so an issue could not point at a line and column. `yaml` does, and it refuses duplicate keys and aliases by option. |
| A `status` field in the file | A hand-edited status could say `ready` for a file that is not. The level is computed from the issues, and review state belongs to CMS-01. |
| Keep the typo default in the engine | The engine's default is right for the engine (ADR 0021), and changing it would change grading for every caller. The build step is the one place authored content passes through. |
| Per-type authoring shapes that restate the engine | Two schemas per type would drift, and the engine's own `check` would still be needed. The triple is checked where it is defined. |
| Compare every answer with every other for lint (a) | The cost grows with the square of the bank. A deletion index finds the candidates, and `gradeAnswer` judges them: 3,000 questions take under two seconds. |
| Exempt nothing in the duplicates rule | "x²" and "x2" are different options in a maths question and would be refused. The strict comparison keeps a superscript or subscript, by mark or by character, so they only warn (`options.near_duplicate`); so does "H₂O" by mark against "H₂O" in Unicode (decision 8). |

## Consequences

- **BE-04** imports only through `buildEngineQuestion`, on the file `validateQuestion` returned with no error, so `maxTypos` is always present, and only files `validateBank` reports ready (P11). It waits for P1. It decides whether the file's id is the public id and sets version 1.
- **CMS-01** uses the pure entry, `typeMap` and the levels. It runs the same checks in the browser that the command runs in CI. Building is not approval: it may preview any file that builds, and publishes only a file whose level is `ready`.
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
  - P10: lints, and the word lists they need, for the rules a tool could check, wholly or in part, that the validator doesn't. "What the validator does not check" says what each would look for: EG-08, EG-11, EG-12, EG-14, EG-15, EG-16, EG-18, EG-20, EG-24, EG-25, EG-26, EG-29, EG-32, EG-35, EG-36, EG-39, EG-41, EG-42, EG-44, EG-45, EG-48, EG-52, EG-53, EG-54, EG-58, EG-60, EG-61, EG-66, EG-69, TA-01, TA-03, TA-06, TA-08, TA-10, TA-14, TA-16, FC-02, FC-17, TX-14, TX-15 (FS, M).
  - P11: BE-04 imports only files `validateBank` reports ready, since a file's own approval doesn't see bank-level errors, and decodes each file strictly as UTF-8, since the pure `validateBank` takes a string and can't tell text a lossy decoder already turned into U+FFFD from text that holds it (`text.replacement_character` only warns) (BE, S).
  - P12: in question files, name a bidirectional control in a patterned string (an id) even when the shape fails, as set files already do (FS, S).
- Revisit when a second content locale arrives. Neighbour candidates are normalized in their own locale but graded in the file's locale, which is right for English only.
