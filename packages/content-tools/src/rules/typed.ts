import {
  correct,
  gradeAnswer,
  incorrect,
  mvpRegistry,
  normalizeAnswerText,
  runGradingFixtures,
  specMvpTunables,
} from '@repo/quiz-engine';
import type { Grade, GradingFixture, Question } from '@repo/quiz-engine';
import type { Block } from '@repo/content-blocks';
import { issue, quoted } from '../helpers.ts';
import { assertBuiltKey } from '../build.ts';
import type { Issue, IssueCode } from '../issues.ts';
import { valueAt } from '../path.ts';
import type { Path } from '../path.ts';
import { contentPolicy } from '../policy.ts';
import type { QuestionFile } from '../schemas.ts';
import { codePointLength, escapeRegExp, visibleText } from '../text.ts';

// The rules for a typed answer (editorial-guidelines §7, ADR 0021). Every judgement about grading
// is the engine's: an entry is accepted when `gradeAnswer` says so, and two entries are alike when
// `normalizeAnswerText` makes them equal, in the file's locale and with the spec's tunables. The
// two patterns below only detect a grouped number or an initial, to propose a spelling.

type TypedQuestion = Extract<Question, { type: 'type_answer' }>;

/** One typed question as the rules read it: built, and graded as a player's device grades it. */
interface Typed {
  readonly file: QuestionFile;
  readonly question: TypedQuestion;
  readonly normalize: (text: string) => string;
  readonly grade: (text: string) => Grade;
}

const keyPath = (...rest: Path): Path => ['question', 'key', ...rest];

// Tolerance (EG-34 to EG-36): what an author must show before a typed answer forgives a typo.

/** EG-34 allows 1 or 2. The engine refuses only what is above its own hard cap. */
function typoCap({ question }: Typed): Issue[] {
  const maxTypos = question.key.maxTypos ?? 0;
  const cap = contentPolicy.typing.maxTypos;
  if (maxTypos <= cap) return [];
  return [
    issue(
      'schema.invalid_value',
      'error',
      ['EG-34'],
      keyPath('maxTypos'),
      `Set maxTypos to ${String(cap)} or less, or leave it out so the answer forgives no typo.`,
    ),
  ];
}

/** A part that is one letter or one digit, in any script: "A" in "Vitamin A", never "&". */
const ONE_LETTER_OR_DIGIT = /^[\p{L}\p{N}]$/u;

/** Why EG-35 forbids a typo on this answer, and where: the first reason found. */
function forbiddenReason({ question, normalize }: Typed): { path: Path; why: string } | undefined {
  if (question.payload.format === 'number') {
    return {
      path: keyPath('maxTypos'),
      why: 'A number question never forgives a typo: one wrong digit is another number.',
    };
  }
  const entries = question.key.accepted.map((entry, index) => ({
    entry,
    index,
    words: normalize(entry).split(' '),
  }));
  const withDigit = entries.find(({ words }) => words.some((word) => /[0-9]/u.test(word)));
  if (withDigit) {
    return {
      path: keyPath('accepted', withDigit.index),
      why: `${quoted(withDigit.entry)} holds a number, and a typo in a number gives another number.`,
    };
  }
  for (const { entry, index, words } of entries) {
    const single = words.find((word) => ONE_LETTER_OR_DIGIT.test(word));
    if (single === undefined) continue;
    return {
      path: keyPath('accepted', index),
      why: `${quoted(entry)} has a part of one letter or digit, ${quoted(single)}, and a typo there gives another answer, as "Vitamin E" is not "Vitamin A".`,
    };
  }
  return undefined;
}

function toleranceRules(typed: Typed): Issue[] {
  const { file, question, normalize } = typed;
  const { key } = question;
  if ((key.maxTypos ?? 0) === 0) return [];
  const { minLength, maxNearMisses } = contentPolicy.typing;
  const issues: Issue[] = [];

  const forbidden = forbiddenReason(typed);
  if (forbidden) {
    issues.push(
      issue(
        'typed.tolerance_forbidden',
        'error',
        ['EG-35', 'TA-02'],
        forbidden.path,
        `${forbidden.why} Set maxTypos to 0.`,
      ),
    );
  }

  const shown = key.accepted[0] ?? '';
  const length = codePointLength(normalize(shown));
  if (length < minLength) {
    issues.push(
      issue(
        'typed.tolerance_too_short',
        'error',
        ['EG-34'],
        keyPath('accepted', 0),
        `${quoted(shown)} runs to ${String(length)} ${length === 1 ? 'character' : 'characters'} once normalized. A typo is forgiven only on an answer of ${String(minLength)} or more, so set maxTypos to 0.`,
      ),
    );
  }

  const rejected = key.rejected ?? [];
  if (rejected.length > maxNearMisses) {
    issues.push(
      issue(
        'typed.too_many_near_misses',
        'error',
        ['EG-36'],
        keyPath('rejected'),
        `This answer lists ${String(rejected.length)} near-misses as rejected. With more than ${String(maxNearMisses)} real answers within reach of a typo, it stays exact: set maxTypos to 0.`,
      ),
    );
  }

  if (file.toleranceNote === undefined) {
    issues.push(
      issue(
        'typed.tolerance_note_missing',
        'pending',
        ['EG-34'],
        ['toleranceNote'],
        'Say in "toleranceNote" that you searched for real answers within reach of a typo, and what you found.',
      ),
    );
  }
  return issues;
}

// Examples (EG-40): run through the real grader, so nobody simulates the engine by eye.

function exampleRules({ file, question, normalize }: Typed): Issue[] {
  const { key } = question;
  const examples = file.examples ?? { accept: [], reject: [] };
  const { minExamples } = contentPolicy.typing;
  const issues: Issue[] = [];
  if (examples.accept.length < minExamples || examples.reject.length < minExamples) {
    const least = String(minExamples);
    issues.push(
      issue(
        'typed.examples_missing',
        'pending',
        ['EG-40'],
        ['examples'],
        `List at least ${least} answers under "examples.accept" that must be accepted, and ${least} under "examples.reject" that must be rejected, the near-misses among them.`,
      ),
    );
  }

  // Whatever examples there are run, so a wrong one shows even while more are missing.
  const cases = (['accept', 'reject'] as const).flatMap((list) =>
    examples[list].map((text, index) => ({
      id: `example/${list}/${String(index)}`,
      list,
      index,
      text,
    })),
  );
  const fixtures: GradingFixture[] = cases.map(({ id, list, text }) => ({
    id,
    cites: ['EG-40'],
    question,
    locale: file.locale,
    answer: { type: 'type_answer', response: { text } },
    expected: list === 'accept' ? correct() : incorrect(),
  }));
  const { failures } = runGradingFixtures(mvpRegistry, fixtures, specMvpTunables);

  const mismatches = failures.flatMap((failure) => {
    const found = cases.find((example) => example.id === failure.id);
    if (found === undefined) return [];
    const should = found.list === 'accept' ? 'accepted' : 'rejected';
    const status = String(valueAt(failure.actual, ['status']));
    return [
      issue(
        'typed.example_mismatch',
        'error',
        ['EG-40'],
        ['examples', found.list, found.index],
        `${quoted(found.text)} should be ${should}, and the grader marks it ${status}. Fix the key or the example.`,
      ),
    ];
  });

  // Every rejected entry is shown to be rejected by an example, equal to it once normalized.
  const exercised = new Set(examples.reject.map(normalize));
  const unexercised = (key.rejected ?? []).flatMap((entry, index) =>
    exercised.has(normalize(entry))
      ? []
      : [
          issue(
            'typed.rejected_not_exercised',
            'pending',
            ['EG-40'],
            keyPath('rejected', index),
            `No example under "examples.reject" tests ${quoted(entry)}, so nothing shows it is rejected. Add ${quoted(entry)} to "examples.reject".`,
          ),
        ],
  );
  return [...issues, ...mismatches, ...unexercised];
}

// Each accepted entry against its own key: lint (c), lint (d) and EG-37.

function acceptedRules({ file, question, normalize, grade }: Typed): Issue[] {
  const { key, payload } = question;
  const rejected = key.rejected ?? [];
  return key.accepted.flatMap((entry, index) => {
    if (grade(entry).status === 'correct') return [];
    const path = keyPath('accepted', index);
    const normalized = normalize(entry);
    const twin = rejected.find((nearMiss) => normalize(nearMiss) === normalized);
    if (twin !== undefined) {
      return [
        issue(
          'typed.accepted_rejected_by_article',
          'error',
          ['TA-08'],
          path,
          `In locale ${quoted(file.locale)}, ${quoted(entry)} is compared as ${quoted(normalized)}, the same as the rejected ${quoted(twin)}, so the right answer grades incorrect. Never reject the form without its article: remove ${quoted(twin)} from rejected.`,
        ),
      ];
    }
    if (payload.format === 'number') {
      const range =
        key.numeric === undefined
          ? 'its tolerance'
          : `${String(key.numeric.value)} ± ${String(key.numeric.tolerance)}`;
      return [
        issue(
          'typed.accepted_outside_tolerance',
          'error',
          ['TA-15'],
          path,
          `${quoted(entry)} grades incorrect against its own key: on a number question, an entry that reads as a number outside ${range} accepts nothing. Remove it, or correct the key.`,
        ),
      ];
    }
    return [
      issue(
        'typed.accepted_grades_incorrect',
        'error',
        ['EG-37'],
        path,
        `${quoted(entry)} grades incorrect against its own key, so a player who types it is marked wrong. Fix the entry.`,
      ),
    ];
  });
}

// Lint (b): spellings a player types that the engine never forgives (TA-05, TA-06). The patterns
// only find a grouped number or an initial; the engine decides what an entry accepts.

/** A comma, a space, a no-break space or a narrow no-break space between digit groups. */
const GROUP_SEPARATOR = /(?<=\d)[, \u00A0\u202F](?=\d{3})/gu;

function groupedNumbers({ question, normalize }: Typed): Issue[] {
  if (question.payload.format !== 'text') return [];
  const accepted = new Set(question.key.accepted.map(normalize));
  return question.key.accepted.flatMap((entry, index) => {
    const runTogether = entry.replace(GROUP_SEPARATOR, '');
    if (runTogether === entry || accepted.has(normalize(runTogether))) return [];
    const spaced = entry.replace(GROUP_SEPARATOR, ' ');
    const also = accepted.has(normalize(spaced)) ? '' : `, and ${quoted(spaced)} too`;
    return [
      issue(
        'typed.grouped_number_no_alias',
        'warning',
        ['TA-06'],
        keyPath('accepted', index),
        `A player may type this number without its separator, and no change inside a number is forgiven. Add ${quoted(runTogether)} as accepted${also}.`,
      ),
    ];
  });
}

/** One letter and a full stop, standing as a word: "D." in "John D. Rockefeller". */
const INITIAL = /^\p{L}\.$/u;

function initials({ question, normalize }: Typed): Issue[] {
  if (question.payload.format !== 'text') return [];
  const { accepted, rejected = [] } = question.key;
  const listed = new Set([...accepted, ...rejected].map(normalize));
  return accepted.flatMap((entry, index) => {
    const words = entry.trim().split(/\s+/u);
    // Only an initial between two words: a letter that begins or ends a name is part of it.
    const kept = words.filter(
      (word, at) => at === 0 || at === words.length - 1 || !INITIAL.test(word),
    );
    if (kept.length === words.length) return [];
    const without = kept.join(' ');
    if (listed.has(normalize(without))) return [];
    return [
      issue(
        'typed.initial_no_alias',
        'warning',
        ['TA-05'],
        keyPath('accepted', index),
        `A player may leave out the initial and type ${quoted(without)}. If that is still this person, add it as accepted; if it could be someone else, list it as rejected.`,
      ),
    ];
  });
}

// Spellings a player may type in place of the one written (TA-07, TA-11) and the key's own shape.

/** The word "and" on its own: a letter, a digit or a hyphen beside it makes it part of a longer word ("rock-and-roll"). */
const STANDALONE_AND = /(?<![\p{L}\p{N}-])and(?![\p{L}\p{N}-])/iu;
const STANDALONE_ANDS = new RegExp(STANDALONE_AND, 'giu');

/** The form of an entry with every "and" turned to "&", or every "&" to "and"; undefined if it has neither. */
function otherAndForm(entry: string): string | undefined {
  if (STANDALONE_AND.test(entry)) return entry.replace(STANDALONE_ANDS, '&');
  return /(?<!\S)&(?!\S)/u.test(entry) ? entry.replace(/(?<!\S)&(?!\S)/gu, 'and') : undefined;
}

/** A hyphen with a letter on each side: "Jean-Paul", not "11-1" or "A-". */
const LETTER_HYPHEN = /(?<=\p{L})-(?=\p{L})/u;
const LETTER_HYPHENS = new RegExp(LETTER_HYPHEN, 'gu');

/** The entries that need another entry accepted beside them, and the form that entry takes. */
function alternateForms(
  { question, normalize }: Typed,
  alternate: (entry: string) => string | undefined,
  code: IssueCode,
  rule: string,
  describe: (entry: string, form: string) => string,
): Issue[] {
  if (question.payload.format !== 'text') return [];
  const accepted = new Set(question.key.accepted.map(normalize));
  return question.key.accepted.flatMap((entry, index) => {
    const form = alternate(entry);
    if (form === undefined || accepted.has(normalize(form))) return [];
    return [issue(code, 'warning', [rule], keyPath('accepted', index), describe(entry, form))];
  });
}

const andForms = (typed: Typed): Issue[] =>
  alternateForms(
    typed,
    otherAndForm,
    'typed.and_form_missing',
    'TA-07',
    (entry, form) =>
      `A player may type this with "and" or with "&", and the engine treats them as different words. Add ${quoted(form)} as accepted beside ${quoted(entry)}.`,
  );

const joinedForms = (typed: Typed): Issue[] =>
  alternateForms(
    typed,
    (entry) => (LETTER_HYPHEN.test(entry) ? entry.replaceAll(LETTER_HYPHENS, '') : undefined),
    'typed.joined_form_missing',
    'TA-11',
    (entry, form) =>
      `A player may type the hyphen's words run together. Add ${quoted(form)} as accepted beside ${quoted(entry)}.`,
  );

/** TA-17: a letter outside the script of the file's locale, in an accepted entry. */
function otherScript({ file, question }: Typed): Issue[] {
  const script = contentPolicy.scripts[file.locale.split('-')[0] ?? ''];
  if (script === undefined) return [];
  const own = new RegExp(`^\\p{Script=${script}}$`, 'u');
  return question.key.accepted.flatMap((entry, index) => {
    const foreign = Array.from(entry).find((char) => /^\p{L}$/u.test(char) && !own.test(char));
    if (foreign === undefined) return [];
    return [
      issue(
        'typed.other_script',
        'warning',
        ['TA-17'],
        keyPath('accepted', index),
        `${quoted(entry)} has the letter ${quoted(foreign)}, which is not in the ${script} script of locale ${quoted(file.locale)}. A player types this answer in that script, so write it there, or say why it is not.`,
      ),
    ];
  });
}

/** EG-39: how a number question is asked. Units and a year's or a count's tolerance can't be checked. */
function numberAsked({ file, question }: Typed): Issue[] {
  const { numeric } = question.key;
  if (numeric === undefined) return [];
  const { toleranceWords, longNumber } = contentPolicy.typing;
  const issues: Issue[] = [];
  const stated = new RegExp(`\\b(?:${toleranceWords.map(escapeRegExp).join('|')})\\b`, 'iu');
  if (numeric.tolerance > 0 && !stated.test(visibleText(file.prompt as Block[]))) {
    issues.push(
      issue(
        'typed.tolerance_unstated',
        'warning',
        ['EG-39'],
        keyPath('numeric', 'tolerance'),
        `The answer is accepted within ${String(numeric.tolerance)} of ${String(numeric.value)}, and the prompt does not say so. Ask "about" or "to the nearest", so a player knows how close to be.`,
      ),
    );
  }
  if (Math.abs(numeric.value) >= longNumber) {
    issues.push(
      issue(
        'typed.number_too_long',
        'warning',
        ['EG-39'],
        keyPath('numeric', 'value'),
        `${String(numeric.value)} is long to type on a phone. Ask it in thousands or millions instead.`,
      ),
    );
  }
  return issues;
}

// Aliases and units

function aliasesAlike({ question, normalize }: Typed): Issue[] {
  const { accepted } = question.key;
  const normalized = accepted.map(normalize);
  return accepted.flatMap((entry, index) => {
    const form = normalized[index] ?? '';
    const earlier = normalized.indexOf(form);
    if (earlier === index) return [];
    return [
      issue(
        'typed.aliases_alike',
        'warning',
        ['ADR 0021'],
        keyPath('accepted', index),
        `${quoted(entry)} and ${quoted(accepted[earlier] ?? '')} are both compared as ${quoted(form)}, so this one accepts nothing more. Remove it.`,
      ),
    ];
  });
}

function unitFullStops({ question }: Typed): Issue[] {
  const { numeric } = question.key;
  if (numeric === undefined) return [];
  const value = String(numeric.value);
  return (numeric.units ?? []).flatMap((unit, index) => {
    const bare = unit.replace(/\.+$/u, '');
    if (bare === unit || bare === '') return [];
    return [
      issue(
        'typed.unit_full_stop',
        'warning',
        ['TA-13'],
        keyPath('numeric', 'units', index),
        `${quoted(unit)} matches only an answer typed with the full stop, such as ${quoted(`${value} ${unit}`)}. List ${quoted(bare)} instead: it accepts ${quoted(`${value} ${bare}`)} and ${quoted(`${value} ${unit}`)}.`,
      ),
    ];
  });
}

/**
 * The typed-answer rules for a file and the question built from it, as `buildEngineQuestion`
 * builds it (`validateQuestion` builds with `buildForRules`, as the file may have errors), so that
 * every grade is taken on the key a player meets, with its `maxTypos` written. Grading reads the
 * file's locale, never the machine's. A question of another type has none. An unbuilt typed key
 * throws (`assertBuiltKey`).
 */
export function typedRules(file: QuestionFile, built: Question): Issue[] {
  assertBuiltKey(built);
  if (built.type !== 'type_answer') return [];
  const context = { locale: file.locale, tunables: specMvpTunables };
  const typed: Typed = {
    file,
    question: built,
    normalize: (text) =>
      normalizeAnswerText(text, file.locale, specMvpTunables.type_answer.articles),
    grade: (text) =>
      gradeAnswer(mvpRegistry, built, { type: 'type_answer', response: { text } }, context),
  };
  return [
    typoCap,
    toleranceRules,
    exampleRules,
    acceptedRules,
    groupedNumbers,
    initials,
    andForms,
    joinedForms,
    otherScript,
    numberAsked,
    aliasesAlike,
    unitFullStops,
  ].flatMap((rule) => rule(typed));
}
