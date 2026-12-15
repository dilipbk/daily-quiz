# content

Question, quiz, collection and daily-set files, and the command that checks them, `content:validate` (CT-02). The decisions behind the format are in [ADR 0082](../docs/adr/0082-content-files-and-the-typo-default.md), and the word lists the checks read are in [ADR 0083](../docs/adr/0083-word-lists-for-the-content-lints.md).

## What this folder holds

**Examples only.** The 17 files here show the format and pass the command. Every id starts with `example-`, and the handles in them (`example-drafter`, `example-checker`) are invented. They are not questions for players.

Where real content lives is the owner's decision, and it hasn't been made yet. The command takes the folder to check as an argument, so it works on any folder laid out like this one.

## The layout

The folder a file sits in decides what kind of file it is. Only `.yaml` files are read, one item per file.

| File                           | Holds                                                          | Its name is                          |
| ------------------------------ | -------------------------------------------------------------- | ------------------------------------ |
| `questions/<domain>/<id>.yaml` | one question                                                   | its `id`; the folder is its `domain` |
| `quizzes/<id>.yaml`            | one quiz: a title and 8 to 10 question ids                     | its `id`                             |
| `collections/<slug>.yaml`      | one collection: a title and quiz ids                           | its `slug`                           |
| `dailies/<YYYY-MM-DD>.yaml`    | one daily set: the 8 question ids for that date, in play order | its `date`                           |

Anything else is refused as `file.unknown_kind`: a `.yml` file, a `.yaml` file anywhere else, and a symbolic link (the command never follows one). Other files, such as this README, are skipped, and so is every name that starts with a dot.

## The format in brief

A question file, from [`questions/science/example-how-plants-make-sugar.yaml`](questions/science/example-how-plants-make-sugar.yaml), shortened. The comments are added here.

```yaml
id: example-how-plants-make-sugar # the file name; names the subject, never the answer
locale: en # the language the answer is graded in
domain: science # the folder; taxonomy.md §2
topic: life-science # taxonomy.md §3
difficulty: medium # easy, medium or hard
drafter: { person: example-drafter } # a handle, never a name; or { ai: { model, run } }
prompt: What is the name of the process by which plants use sunlight, water and carbon dioxide to make sugar?
question: # the engine's own { type, payload, key }
  type: type_answer
  payload: { format: text }
  key:
    accepted: [Photosynthesis] # the first is the one shown on reveal
    maxTypos: 1 # leave it out for an exact answer
toleranceNote: Searched the bank and the word lists for real answers within one change … # required with maxTypos
examples: # run through the real grader
  accept: [photosynthesis, PHOTOSYNTHESIS, Photosynthesys, photo-synthesis]
  reject: [Chemosynthesis, Respiration, Transpiration, Photosynthetic]
explanation: Photosynthesis is how plants make sugar and oxygen from sunlight, water and carbon dioxide. …
sources: # 1 to 10 pages a player can open, https only
  - title: 'National Geographic Education: Photosynthesis'
    url: https://education.nationalgeographic.org/resource/photosynthesis/
factCheck: # fact-check-checklist.md §4
  result: pass # pass, fix or fail
  checker: { person: example-checker } # never the drafter
  checkedOn: 2026-12-01
  sources: # every player-facing url, and any others the checker used
    - url: https://education.nationalgeographic.org/resource/photosynthesis/
      publisher: National Geographic Society
      tier: B # A or B for a source a player sees
      openedOn: 2026-12-01
      quote: 'Photosynthesis is the process by which plants use sunlight, water, and carbon dioxide …'
  checked: # each part, marked against a source by its number, from 1
    - { part: key, source: 1 }
    - { part: explanation, source: 1 }
```

- **Text or blocks.** Wherever content goes (the prompt, the explanation, an option, an ordering item), plain text is one paragraph, exactly as written. It is never read as Markdown, so `**bold**` stays as typed. For bold, a list or an image, write the blocks out in full (ADR 0008).
- **The other question types** use the same fields. `single_choice` and `image_choice` have options and a `correctOptionId`, `true_false` has a `value`, and `ordering` has items and an `order`. The `checked` list then also marks each wrong option (`option:<id>`) or each item (`item:<id>`).
- **Optional fields:** `tags`, `regionTags` (ISO codes in upper case: `GB`, not `UK`), `flags` (`alcohol`), `checkBy` (a date by which a time-sensitive fact is checked again) and the record's `notes` (required when the result is `fix` or `fail`).
- **A quiz** has `id`, `locale`, `title`, an optional `description`, `domain`, an optional `topic`, `drafter` and `questions`. **A collection** has `slug`, `title`, an optional `description` and `quizzes`. **A daily set** has `date`, `drafter`, an optional `revision` and `questions`.
- **`revision`** is a whole number from 1. Raise it to publish a daily again after one of its questions was corrected: the published daily keeps the old question until then ([ADR 0119](../docs/adr/0119-a-global-daily-is-a-content-item-published-as-its-body.md), decision 5).

## Running the command

```sh
pnpm content:validate [root] [--ready] [--today YYYY-MM-DD]
```

- `root` is the folder to check. It defaults to `content`.
- `--ready` fails the run unless every file is `ready`.
- `--today` sets the date that `checkBy` and the daily sets are judged against. It defaults to today's date in UTC. A fact-check date (`checkedOn`, a source's `openedOn`) is refused only when it is more than one day after it, since no time zone is further ahead than that.

**Run `pnpm content:validate --ready` before calling a question done.** Without `--ready`, a draft passes.

The command prints one line per issue, files in path order and each file's issues in the order they appear:

```text
<file>:<line>:<column> <severity> <code> [<rule IDs>] <message> (<path>)
```

- `<file>` is the path from the root, with forward slashes.
- `<severity>` is `error`, `pending` or `warning`.
- `[<rule IDs>]` lists the rules the issue cites, such as `[A11Y-10, ADR 0008]`. An issue that cites no rule prints no brackets at all.
- `<path>` is the place in the item, such as `(question.key.accepted[1])`. `(file)` means the whole file.

For example:

```text
questions/geography/flag-without-alt.yaml:16:16 error blocks.missing_field [A11Y-10, ADR 0008] "alt" is required. (question.payload.options[1].image.alt)
questions/geography/duplicate-key.yaml:3:1 error yaml.duplicate_key This key appears twice in the same mapping. Keep one. (file)
```

Then one summary line:

```text
<n> files: <r> ready, <d> draft, <i> invalid · <e> errors, <p> pending, <w> warnings
```

On this folder it prints one pending issue, for the image example, and then `17 files: 16 ready, 1 draft, 0 invalid · 0 errors, 1 pending, 0 warnings`.

| Exit code | When                                                                                                                                                                                            |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0         | No errors. With `--ready`, also every file is `ready`.                                                                                                                                          |
| 1         | At least one error. With `--ready`, also any file that is a draft. Also a folder with no content file: it prints `No content files under <root>.`, with or without `--ready`.                   |
| 2         | The command couldn't run: an unknown option, two roots, a root that is missing or isn't a folder, a `--today` that isn't a date, or an error it didn't expect (printed as `Internal error: …`). |

Warnings never change the exit code.

## The three levels

The command works out a level for every file from its issues. A file carries no status of its own.

| Level     | Means                                                                      | What moves it on                                                                                                                                                                                                                                                                                                                            |
| --------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `invalid` | It has at least one error.                                                 | Fix every error.                                                                                                                                                                                                                                                                                                                            |
| `draft`   | No errors, but something keeps it from review: at least one pending issue. | Complete what's pending: a fact-check record that passes, by a checker who isn't the drafter, with every player-facing source opened and marked at tier A or B; every part marked against a source; a typed answer's examples and tolerance note; a `checkBy` date still ahead. A quiz or daily set is a draft while any question in it is. |
| `ready`   | No errors and nothing pending. It is ready for review.                     | Review and approval happen in the CMS after import, never in the file.                                                                                                                                                                                                                                                                      |

Warnings are for the reviewer, and never change the level. CT-03's "pass" means `pnpm content:validate --ready` exits 0.

A question that holds an image or audio clip stays `draft`. Its licence and credit have nowhere to be recorded until proposed ticket P4 decides where that record lives (`asset.licence_unrecorded`).

## Every issue code

Stage `E` is an error, `P` is pending and `W` is a warning. The rule IDs are the ones the command prints; a blank means it prints none. The full catalogue, with when each code fires, is in [the CT-02 plan](../docs/plans/CT-02.md#rule-catalogue).

| Code                                                                                                                                                                                 | Stage | Rule IDs                | Clear it by                                                                                                                                            |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `file.empty`                                                                                                                                                                         | E     |                         | writing the item                                                                                                                                       |
| `file.unknown_kind`                                                                                                                                                                  | E     |                         | renaming the file `.yaml`, moving it into the layout, or replacing a link with the real file                                                           |
| `file.name_mismatch`                                                                                                                                                                 | E     | TX-10                   | renaming the file to its id, slug or date, in the folder of its domain                                                                                 |
| `file.not_utf8`, `file.too_large`, `file.unreadable`                                                                                                                                 | E     |                         | saving the file as UTF-8, splitting a file over 65,536 bytes, or fixing its permissions                                                                |
| `yaml.syntax`, `yaml.duplicate_key`, `yaml.multiple_documents`, `yaml.alias`, `yaml.tag`, `yaml.collection_key`                                                                      | E     |                         | fixing the YAML as the message says; a key is always a plain field name                                                                                |
| `yaml.comment_cuts_text`                                                                                                                                                             | E     |                         | putting the whole value in quotes, when a "#" after a space starts a comment inside text                                                               |
| `schema.unknown_field`, `schema.missing_field`, `schema.invalid_value`, `schema.not_text`                                                                                            | E     |                         | following the message; for `not_text`, quoting the value (`"12"`). `invalid_value` cites EG-34 when `maxTypos` is over 2                               |
| `blocks.<code>`: `not_a_block_list`, `unknown_type`, `unknown_field`, `missing_field`, `invalid_type`, `invalid_value`, `invalid_link`, `empty`, `too_long`, `unsupported_character` | E     | A11Y-10, ADR 0008       | following the message; `missing_field` on an image is missing alt text, and `empty` is blank alt text                                                  |
| `question.invalid`                                                                                                                                                                   | E     |                         | following the message (option ids, the order, the format against `numeric`)                                                                            |
| `locale.unsupported`                                                                                                                                                                 | E     | L10N-11, TA-17          | using `en`                                                                                                                                             |
| `taxonomy.unknown_domain`, `taxonomy.unknown_topic`, `taxonomy.unknown_tag`                                                                                                          | E     | TX-01, TX-08            | picking one from `docs/content/taxonomy.md`                                                                                                            |
| `region.invalid_code`                                                                                                                                                                | E     | L10N-06, TX-09          | using the assigned ISO code in upper case (`GB`, not `UK` or `gb`)                                                                                     |
| `source.missing`, `source.not_https`, `source.too_many`                                                                                                                              | E     | SAFE-07, PLAY-06, EG-44 | listing 1 to 10 sources, each a canonical `https` link                                                                                                 |
| `source.tracking_parameter`                                                                                                                                                          | E     | SAFE-07, PLAY-06, EG-44 | removing the `utm_source`, `utm_medium`, `utm_campaign`, `utm_term`, `utm_content`, `utm_id`, `fbclid` or `gclid` parameter from the link, in any case |
| `factcheck.checker_is_drafter`                                                                                                                                                       | E     | EG-02, FC-01            | having someone else check it: another person, or a separate AI run                                                                                     |
| `factcheck.notes_missing`                                                                                                                                                            | E     | checklist §4            | adding notes to a `fix` or `fail` result                                                                                                               |
| `factcheck.missing`, `factcheck.not_pass`                                                                                                                                            | P     | SAFE-07                 | fact-checking it until the result is `pass`                                                                                                            |
| `factcheck.source_unchecked`                                                                                                                                                         | P     | FC-02                   | adding every player-facing source to the record                                                                                                        |
| `factcheck.source_tier`                                                                                                                                                              | P     | EG-45                   | using a tier A or B source                                                                                                                             |
| `factcheck.part_unchecked`                                                                                                                                                           | P     | FC-05, FC-10, FC-12     | marking the key, each wrong option or item, and the explanation against a source                                                                       |
| `factcheck.date_in_future`                                                                                                                                                           | E     | SAFE-07, checklist §4   | writing the day the check was done, and the day each source was opened: neither may be more than a day after today                                     |
| `time.check_by`                                                                                                                                                                      | P     | EG-53                   | checking it again and setting a new date, at most 366 days ahead                                                                                       |
| `length.over_limit`                                                                                                                                                                  | E     | EG-20                   | shortening it                                                                                                                                          |
| `length.over_aim`                                                                                                                                                                    | W     | EG-20                   | shortening it                                                                                                                                          |
| `text.invisible_character`, `text.looks_like_markup`                                                                                                                                 | W     | ADR 0008                | removing it, or writing blocks with marks                                                                                                              |
| `text.replacement_character`                                                                                                                                                         | W     |                         | finding the character the U+FFFD stands for, and writing it                                                                                            |
| `text.bidi_control`                                                                                                                                                                  | E     |                         | removing the direction control (U+061C, U+200E, U+200F, U+202A to U+202E, U+2066 to U+2069)                                                            |
| `text.dated_wording`                                                                                                                                                                 | W     | EG-55                   | naming the date, or rewording "currently", "recently", "this year" or "so far"                                                                         |
| `code.over_limit`                                                                                                                                                                    | E     | EG-61                   | cutting the code to 12 lines of at most 40 characters                                                                                                  |
| `options.duplicate`                                                                                                                                                                  | E     |                         | changing one of the two                                                                                                                                |
| `options.near_duplicate`                                                                                                                                                             | W     |                         | confirming they are different answers, or changing one of them                                                                                         |
| `options.refers_to_others`                                                                                                                                                           | E     | EG-25                   | writing an answer that stands on its own                                                                                                               |
| `options.count`                                                                                                                                                                      | E     | EG-28, EG-30, EG-31     | giving a `single_choice` 3 or 4 options, an `image_choice` 2 to 4 and an `ordering` 3 to 6 items                                                       |
| `ordering.not_four`                                                                                                                                                                  | W     | EG-31                   | using four items, unless the question is meant to be hard                                                                                              |
| `asset.licence_unrecorded`                                                                                                                                                           | P     | EG-59, FC-13            | waiting for P4                                                                                                                                         |
| `typed.tolerance_forbidden`                                                                                                                                                          | E     | EG-35, TA-02            | setting `maxTypos: 0`                                                                                                                                  |
| `typed.tolerance_too_short`                                                                                                                                                          | E     | EG-34                   | setting `maxTypos: 0`                                                                                                                                  |
| `typed.too_many_near_misses`                                                                                                                                                         | E     | EG-36                   | setting `maxTypos: 0`                                                                                                                                  |
| `typed.tolerance_note_missing`                                                                                                                                                       | P     | EG-34                   | writing the `toleranceNote`                                                                                                                            |
| `typed.examples_missing`                                                                                                                                                             | P     | EG-40                   | adding examples: at least 3 to accept and 3 to reject                                                                                                  |
| `typed.example_mismatch`                                                                                                                                                             | E     | EG-40                   | fixing the key or the example                                                                                                                          |
| `typed.rejected_not_exercised`                                                                                                                                                       | P     | EG-40                   | adding the rejected entry to `examples.reject`                                                                                                         |
| `typed.accepted_rejected_by_article`                                                                                                                                                 | E     | TA-08                   | never rejecting the form without its article                                                                                                           |
| `typed.accepted_outside_tolerance`                                                                                                                                                   | E     | TA-15                   | removing the entry, or correcting the key                                                                                                              |
| `typed.accepted_grades_incorrect`                                                                                                                                                    | E     | EG-37                   | fixing the entry                                                                                                                                       |
| `typed.near_neighbour`                                                                                                                                                               | W     | TA-01, EG-36            | listing the neighbour as `rejected`, or setting `maxTypos: 0`                                                                                          |
| `typed.near_place`                                                                                                                                                                   | E     | EG-35                   | setting `maxTypos: 0`; listing the place as `rejected` doesn't clear it                                                                                |
| `typed.grouped_number_no_alias`                                                                                                                                                      | W     | TA-06                   | adding "20000 …" (and "20 000 …") as accepted                                                                                                          |
| `typed.initial_no_alias`                                                                                                                                                             | W     | TA-05                   | accepting the name without the initial, or rejecting it if it could be someone else                                                                    |
| `typed.and_form_missing`                                                                                                                                                             | W     | TA-07                   | accepting the "and" form and the "&" form                                                                                                              |
| `typed.joined_form_missing`                                                                                                                                                          | W     | TA-11                   | accepting the run-together form of a hyphenated answer ("JeanPaul")                                                                                    |
| `typed.other_script`                                                                                                                                                                 | W     | TA-17                   | writing the answer in the script of the locale                                                                                                         |
| `typed.tolerance_unstated`                                                                                                                                                           | W     | EG-39                   | asking "about" or "to the nearest" when the key has a tolerance                                                                                        |
| `typed.number_too_long`                                                                                                                                                              | W     | EG-39                   | asking a number of 100000 or more in thousands or millions                                                                                             |
| `typed.aliases_alike`                                                                                                                                                                | W     | ADR 0021                | removing one                                                                                                                                           |
| `typed.unit_full_stop`                                                                                                                                                               | W     | TA-13                   | listing the unit without its full stop ("in", not "in.")                                                                                               |
| `id.duplicate`                                                                                                                                                                       | E     | TX-10                   | renaming one                                                                                                                                           |
| `id.contains_answer`                                                                                                                                                                 | E     | TX-10                   | naming the subject, not the answer                                                                                                                     |
| `bank.same_answer`                                                                                                                                                                   | W     | EG-12                   | confirming the two questions ask about different facts                                                                                                 |
| `set.missing_question`, `set.repeated_question`                                                                                                                                      | E     |                         | fixing the list                                                                                                                                        |
| `set.question_not_ready`                                                                                                                                                             | P     | DLY-08                  | finishing that question, or swapping it                                                                                                                |
| `quiz.size`, `quiz.types`, `quiz.easiest_first`, `quiz.shared_answer`                                                                                                                | E     | EG-68, EG-69            | fixing the quiz                                                                                                                                        |
| `quiz.off_domain`                                                                                                                                                                    | W     | EG-68                   | confirming the quiz's title names one subject that covers the question, as "The Moon" covers several domains, or swapping it                           |
| `quiz.region_tagged`                                                                                                                                                                 | W     | EG-69, TX-14            | making the title name the region                                                                                                                       |
| `collection.missing_quiz`, `collection.repeated_quiz`                                                                                                                                | E     |                         | fixing the list                                                                                                                                        |
| `daily.pattern`, `daily.domains`, `daily.same_topic`                                                                                                                                 | E     | DLY-01, EG-63           | fixing the set: 8 questions, 3 easy, 3 medium and 2 hard, from at least 5 domains, no two from one topic                                               |
| `daily.region_tagged`                                                                                                                                                                | E     | L10N-06, TX-13, EG-64   | swapping the question                                                                                                                                  |
| `daily.time_sensitive`                                                                                                                                                               | E     | EG-64                   | swapping the question                                                                                                                                  |
| `daily.first_question`, `daily.type_limits`                                                                                                                                          | E     | EG-65                   | opening with an easy choice question; at most 1 typed and 1 ordering question                                                                          |
| `daily.shared_answer`                                                                                                                                                                | E     | EG-66                   | swapping one of the two                                                                                                                                |
| `daily.reused_within_year`                                                                                                                                                           | E     | EG-66                   | swapping it: 365 days must pass before a question comes back                                                                                           |
| `daily.date_repeated`                                                                                                                                                                | E     | DLY-01                  | removing one of the two files                                                                                                                          |

## What the validator does not check

The command sees only what a file holds, so most editorial rules still need a reviewer. Of the 118 rule IDs in the editorial guidelines, the fact-check checklist and the taxonomy, it checks 11, checks 43 in part and leaves 64 to people. [ADR 0082](../docs/adr/0082-content-files-and-the-typo-default.md#what-the-validator-does-not-check) says which part of each rule is checked, which code checks it, and whether a tool could check the rest (proposed ticket P10).

- **Checked:** EG-33, EG-55, EG-63, EG-65, TA-02, TA-15, TA-17, TX-01, TX-07, TX-08, TX-13.
- **Partly checked:** EG-02, EG-12, EG-20, EG-21, EG-25, EG-28, EG-30, EG-31, EG-34, EG-35, EG-36, EG-37, EG-39, EG-40, EG-43, EG-44, EG-45, EG-53, EG-56, EG-59, EG-60, EG-61, EG-64, EG-66, EG-68, EG-69, TA-01, TA-05, TA-06, TA-07, TA-08, TA-11, TA-13, FC-01, FC-02, FC-05, FC-10, FC-12, FC-13, FC-17, TX-09, TX-10, TX-14.
- **Not checked:** EG-01, EG-03, EG-04, EG-05, EG-06, EG-07, EG-08, EG-09, EG-10, EG-11, EG-13, EG-14, EG-15, EG-16, EG-17, EG-18, EG-19, EG-22, EG-23, EG-24, EG-26, EG-27, EG-29, EG-32, EG-38, EG-41, EG-42, EG-46, EG-47, EG-48, EG-49, EG-50, EG-51, EG-52, EG-54, EG-57, EG-58, EG-62, EG-67, TA-03, TA-04, TA-09, TA-10, TA-12, TA-14, TA-16, FC-03, FC-04, FC-06, FC-07, FC-08, FC-09, FC-11, FC-14, FC-15, FC-16, TX-02, TX-03, TX-04, TX-05, TX-06, TX-11, TX-12, TX-15.

## Rules authors trip over

- **An id names the subject, never the answer.** For "Which country has Canberra as its capital?", `capital-canberra` is a good id and `capital-australia` is refused (`id.contains_answer`). So is an id that spells a number from the answer, as `20-000` or `20000` for "20,000 Leagues Under the Sea". Ids are permanent once published.
- **Quote anything YAML might read as something other than text.** Unquoted, `1.50` becomes the number 1.5, `0x10` becomes 16, and `true` becomes a yes-or-no value. A number or a true or false where text belongs is refused as `schema.not_text`: write `"1.50"`. Text that contains `: ` or ` #`, or starts with a quote mark, a bracket, `&`, `*` or `!`, needs quotes too.
- **A typed answer is exact by default.** `maxTypos` is 0 unless you set it, and the build writes it into every key. Set it to 1 or 2 only when EG-34 to EG-36 allow it: the answer has five or more characters, it has no number and no one-letter or one-digit part, it isn't a person or place with a real near neighbour, and you have searched for real answers within reach and listed at most two as `rejected`. Then say what you searched in `toleranceNote`, and put the near-misses in the reject examples. The command checks the examples with the real grader.
- **A question with an image or audio clip stays `draft`** until P4 decides where its licence and credit are recorded. Such a question can't go in a quiz or daily set that must be `ready`.

## Notes on the examples

- The example quiz, `example-science-warm-up`, keeps to one subject, as EG-68 asks: its title names it, and every question it lists is in its domain, `science`. A question from another domain draws a warning (`quiz.off_domain`), for the reviewer to confirm that the title's subject covers it. The daily set draws on the other domains.
- `example-molten-rock-below-ground` is a typed answer with no `maxTypos`, so it is exact: the build writes `maxTypos: 0`, and "Magna" is wrong, where the engine's own default would forgive that typo. `example-how-plants-make-sugar` shows tolerance switched on, with `maxTypos: 1` and its `toleranceNote`.
- The image example, `example-which-is-stegosaurus`, is the one draft, by design (`asset.licence_unrecorded`). Its images are invented, so its fact-check record is illustrative: FC-13 can't hold for an image that doesn't exist. It is left out of the example quiz and daily set, which stay `ready`.
- `example-outer-planets-order` shows a measurement checked against two independent sources (FC-04): NASA's page for each planet, and ESA's table of distances. Its record's `notes` give the table's figures, because a table has no sentence to quote.
