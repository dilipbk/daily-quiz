import type { Question } from '@repo/quiz-engine';
import { describe, expect, it } from 'vitest';
import { buildForRules } from '../../src/build.ts';
import { typedRules } from '../../src/index.ts';
import type { Issue } from '../../src/index.ts';
import { fileOf, issuesOf, typedDraft } from '../typed-draft.ts';
import type { TypedOptions } from '../typed-draft.ts';

// The typed-answer rules (editorial-guidelines §7, ADR 0021): done-when 5 (b), (c) and (d), the
// aliases, EG-34 to EG-36 and EG-40. Each case runs through `validateQuestion`, so the rules are
// shown wired in; the drafts are sound in every part a test doesn't set.

/** What a test pins down: the code, the severity, where, and the rules it cites. */
const brief = (issues: readonly Issue[]) =>
  issues.map(({ code, severity, path, rules }) => ({ code, severity, path, rules }));

const issuesFor = (options: TypedOptions) => issuesOf(typedDraft(options));
const briefFor = (options: TypedOptions) => brief(issuesFor(options));

const accepted = (index: number) => ['question', 'key', 'accepted', index];

describe('lint (b): a grouped number with no alias (TA-06)', () => {
  it('"20,000 Leagues Under the Sea" alone warns, and the message offers both spellings', () => {
    const issues = issuesFor({ accepted: ['20,000 Leagues Under the Sea'] });
    expect(brief(issues)).toEqual([
      {
        code: 'typed.grouped_number_no_alias',
        severity: 'warning',
        path: accepted(0),
        rules: ['TA-06'],
      },
    ]);
    expect(issues[0]?.message).toContain('"20000 Leagues Under the Sea"');
    expect(issues[0]?.message).toContain('"20 000 Leagues Under the Sea"');
  });

  it('clean twin: with "20000 Leagues Under the Sea" accepted too, nothing is reported', () => {
    expect(
      issuesFor({ accepted: ['20,000 Leagues Under the Sea', '20000 Leagues Under the Sea'] }),
    ).toEqual([]);
  });

  it('a narrow no-break space is a separator too, and its spaced form adds nothing', () => {
    const issues = issuesFor({ accepted: ['20 000 Leagues Under the Sea'] });
    expect(brief(issues).map((found) => found.code)).toEqual(['typed.grouped_number_no_alias']);
    expect(issues[0]?.message).toContain('"20000 Leagues Under the Sea"');
    expect(issues[0]?.message).not.toContain('"20 000');
  });

  it('a number question is left to the number rules', () => {
    expect(
      issuesFor({ accepted: ['20000', '20,000'], numeric: { value: 20000, tolerance: 0 } }),
    ).toEqual([]);
  });
});

describe('lint (b): an initial with no alias (TA-05)', () => {
  it('"John D. Rockefeller" alone warns, and the message names the name without it', () => {
    const issues = issuesFor({ accepted: ['John D. Rockefeller'] });
    expect(brief(issues)).toEqual([
      { code: 'typed.initial_no_alias', severity: 'warning', path: accepted(0), rules: ['TA-05'] },
    ]);
    expect(issues[0]?.message).toContain('"John Rockefeller"');
  });

  it('clean twins: "John Rockefeller" accepted, or rejected', () => {
    expect(issuesFor({ accepted: ['John D. Rockefeller', 'John Rockefeller'] })).toEqual([]);
    expect(
      issuesFor({ accepted: ['John D. Rockefeller'], rejected: ['John Rockefeller'] }),
    ).toEqual([]);
  });

  it('a letter that begins or ends the entry is no initial', () => {
    expect(issuesFor({ accepted: ['Malcolm X.'] })).toEqual([]);
    expect(issuesFor({ accepted: ['J. Edgar Hoover'] })).toEqual([]);
  });
});

describe('lint (c): an accepted entry outside the tolerance (TA-15)', () => {
  const numeric = { value: 10, tolerance: 1 };
  const prompt = 'About how many are there?';

  it('value 10, tolerance 1: an accepted "12" is typed.accepted_outside_tolerance', () => {
    const issues = issuesFor({ accepted: ['10', '12'], numeric, prompt });
    expect(brief(issues)).toEqual([
      {
        code: 'typed.accepted_outside_tolerance',
        severity: 'error',
        path: accepted(1),
        rules: ['TA-15'],
      },
    ]);
    expect(issues[0]?.message).toContain('10 ± 1');
  });

  it('clean twin: accepted ["10", "ten"]', () => {
    expect(issuesFor({ accepted: ['10', 'ten'], numeric, prompt })).toEqual([]);
  });
});

describe('lint (d): an accepted entry rejected once its article is dropped (TA-08)', () => {
  const examples = {
    accept: ['The Who', 'the who', 'THE WHO'],
    reject: ['The Kinks', 'The Doors', 'Wham'],
  };

  it('"The Who" with "Who" rejected is refused, and so is every example of it', () => {
    const issues = issuesFor({ accepted: ['The Who'], rejected: ['Who'], examples });
    expect(brief(issues)).toEqual([
      ...[0, 1, 2].map((index) => ({
        code: 'typed.example_mismatch',
        severity: 'error',
        path: ['examples', 'accept', index],
        rules: ['EG-40'],
      })),
      {
        code: 'typed.rejected_not_exercised',
        severity: 'pending',
        path: ['question', 'key', 'rejected', 0],
        rules: ['EG-40'],
      },
      {
        code: 'typed.accepted_rejected_by_article',
        severity: 'error',
        path: accepted(0),
        rules: ['TA-08'],
      },
    ]);
    expect(issues.at(-1)?.message).toContain('"Who"');
  });

  it('twin: with both accepted it grades; in English "Who" then adds nothing, so it warns as alike', () => {
    expect(briefFor({ accepted: ['The Who', 'Who'], examples })).toEqual([
      {
        code: 'typed.aliases_alike',
        severity: 'warning',
        path: accepted(1),
        rules: ['ADR 0021'],
      },
    ]);
  });

  it('is judged in the file\'s locale: "en" flags it, and the same file read as "fr" does not', () => {
    const exercised = { ...examples, reject: [...examples.reject, 'Who'] };
    const file = fileOf(
      typedDraft({ accepted: ['The Who'], rejected: ['Who'], examples: exercised }),
    );
    // The file has the error this test looks for, so it is built as the rules build it.
    const built = buildForRules(file);
    expect(typedRules(file, built).map((found) => found.code)).toContain(
      'typed.accepted_rejected_by_article',
    );
    expect(typedRules({ ...file, locale: 'fr' }, built)).toEqual([]);
  });
});

describe('aliases alike once normalized (ADR 0021)', () => {
  it('["Mars", "mars"] warns at the later entry', () => {
    const issues = issuesFor({ accepted: ['Mars', 'mars'] });
    expect(brief(issues)).toEqual([
      {
        code: 'typed.aliases_alike',
        severity: 'warning',
        path: accepted(1),
        rules: ['ADR 0021'],
      },
    ]);
    expect(issues[0]?.message).toContain('"Mars"');
  });

  it('clean twin: ["Mars"]', () => {
    expect(issuesFor({ accepted: ['Mars'] })).toEqual([]);
  });
});

describe('EG-34: when tolerance may be switched on', () => {
  it('"Nile" with maxTypos 1 is typed.tolerance_too_short', () => {
    expect(briefFor({ accepted: ['Nile'], maxTypos: 1 })).toEqual([
      {
        code: 'typed.tolerance_too_short',
        severity: 'error',
        path: accepted(0),
        rules: ['EG-34'],
      },
    ]);
  });

  it('"Kilimanjaro" with maxTypos 1 and a tolerance note is clean', () => {
    expect(issuesFor({ accepted: ['Kilimanjaro'], maxTypos: 1 })).toEqual([]);
  });

  it('maxTypos 1 with no toleranceNote is typed.tolerance_note_missing, pending', () => {
    expect(briefFor({ accepted: ['Kilimanjaro'], maxTypos: 1, toleranceNote: null })).toEqual([
      {
        code: 'typed.tolerance_note_missing',
        severity: 'pending',
        path: ['toleranceNote'],
        rules: ['EG-34'],
      },
    ]);
  });

  it('maxTypos 3, which the engine allows, is over the cap of 2: schema.invalid_value', () => {
    expect(briefFor({ accepted: ['Kilimanjaro'], maxTypos: 3 })).toEqual([
      {
        code: 'schema.invalid_value',
        severity: 'error',
        path: ['question', 'key', 'maxTypos'],
        rules: ['EG-34'],
      },
    ]);
  });
});

describe('EG-35: tolerance is never switched on for a single letter or a number', () => {
  const forbidden = (path: (string | number)[]) => ({
    code: 'typed.tolerance_forbidden',
    severity: 'error',
    path,
    rules: ['EG-35', 'TA-02'],
  });

  it.each([['Vitamin A'], ['Type O'], ['Apollo 11']])('"%s" with maxTypos 1', (answer) => {
    expect(briefFor({ accepted: [answer], maxTypos: 1 })).toEqual([forbidden(accepted(0))]);
  });

  it('a one-letter part is named in the message', () => {
    const [found] = issuesFor({ accepted: ['Vitamin A'], maxTypos: 1 });
    expect(found?.message).toBe(
      '"Vitamin A" has a part of one letter or digit, "a", and a typo there gives another answer, as "Vitamin E" is not "Vitamin A". Set maxTypos to 0.',
    );
  });

  it('"Marks & Spencer" with maxTypos 1: "&" is not a letter or a digit, so it is allowed', () => {
    expect(issuesFor({ accepted: ['Marks & Spencer', 'Marks and Spencer'], maxTypos: 1 })).toEqual(
      [],
    );
  });

  it('a digit in a later accepted entry is found there', () => {
    expect(briefFor({ accepted: ['Catch Twenty Two', 'Catch 22'], maxTypos: 1 })).toEqual([
      forbidden(accepted(1)),
    ]);
  });

  it('a number question with maxTypos 1, once, at maxTypos', () => {
    expect(briefFor({ accepted: ['5'], numeric: { value: 5, tolerance: 0 }, maxTypos: 1 })).toEqual(
      [
        forbidden(['question', 'key', 'maxTypos']),
        {
          code: 'typed.tolerance_too_short',
          severity: 'error',
          path: accepted(0),
          rules: ['EG-34'],
        },
      ],
    );
  });

  it('none of it applies at maxTypos 0', () => {
    expect(issuesFor({ accepted: ['Vitamin A'] })).toEqual([]);
    expect(issuesFor({ accepted: ['Vitamin A'], maxTypos: 0 })).toEqual([]);
  });
});

describe('EG-36: more than two near-misses keep the answer exact', () => {
  it('three rejected entries with maxTypos 1 are typed.too_many_near_misses', () => {
    expect(
      briefFor({
        accepted: ['Methanol'],
        rejected: ['Ethanol', 'Menthol', 'Methane'],
        maxTypos: 1,
      }),
    ).toEqual([
      {
        code: 'typed.too_many_near_misses',
        severity: 'error',
        path: ['question', 'key', 'rejected'],
        rules: ['EG-36'],
      },
    ]);
  });

  it('two are clean, and three are clean on an exact answer', () => {
    expect(
      issuesFor({ accepted: ['Methanol'], rejected: ['Ethanol', 'Menthol'], maxTypos: 1 }),
    ).toEqual([]);
    expect(
      issuesFor({ accepted: ['Methanol'], rejected: ['Ethanol', 'Menthol', 'Methane'] }),
    ).toEqual([]);
  });
});

describe('EG-40: the examples run through the real grader', () => {
  const missing = {
    code: 'typed.examples_missing',
    severity: 'pending',
    path: ['examples'],
    rules: ['EG-40'],
  };

  it('no examples, or fewer than three of either, is typed.examples_missing, pending', () => {
    expect(briefFor({ accepted: ['Australia'], examples: null })).toEqual([missing]);
    expect(
      briefFor({
        accepted: ['Australia'],
        examples: { accept: ['Australia', 'australia', 'AUSTRALIA'], reject: ['Austria'] },
      }),
    ).toEqual([missing]);
  });

  it('two examples, one of them wrong: examples_missing, and the wrong one is still graded', () => {
    expect(
      briefFor({
        accepted: ['Australia'],
        rejected: ['Austria'],
        examples: { accept: ['Australia', 'Austrailia'], reject: ['Austria', 'Austral'] },
      }),
    ).toEqual([
      missing,
      {
        code: 'typed.example_mismatch',
        severity: 'error',
        path: ['examples', 'accept', 1],
        rules: ['EG-40'],
      },
    ]);
  });

  it('"Austrailia" as an accept example on an exact key is typed.example_mismatch', () => {
    const issues = issuesFor({
      accepted: ['Australia'],
      rejected: ['Austria'],
      examples: {
        accept: ['Australia', 'australia', 'Austrailia'],
        reject: ['Austria', 'Austral', 'AUSTRALIA'],
      },
    });
    expect(brief(issues)).toEqual([
      {
        code: 'typed.example_mismatch',
        severity: 'error',
        path: ['examples', 'accept', 2],
        rules: ['EG-40'],
      },
      {
        code: 'typed.example_mismatch',
        severity: 'error',
        path: ['examples', 'reject', 2],
        rules: ['EG-40'],
      },
    ]);
    expect(issues[0]?.message).toContain('"Austrailia" should be accepted');
    expect(issues[0]?.message).toContain('incorrect');
    expect(issues[1]?.message).toContain('"AUSTRALIA" should be rejected');
  });

  it('"５" is accepted for 5', () => {
    expect(
      issuesFor({
        accepted: ['5'],
        numeric: { value: 5, tolerance: 0 },
        examples: { accept: ['5', '５', '5.'], reject: ['6', '-5', '50'] },
      }),
    ).toEqual([]);
  });
});

describe('units written with a full stop (TA-13)', () => {
  it('units: ["in."] warns and offers "in"', () => {
    const issues = issuesFor({
      accepted: ['12'],
      numeric: { value: 12, tolerance: 0, units: ['in.'] },
    });
    expect(brief(issues)).toEqual([
      {
        code: 'typed.unit_full_stop',
        severity: 'warning',
        path: ['question', 'key', 'numeric', 'units', 0],
        rules: ['TA-13'],
      },
    ]);
    expect(issues[0]?.message).toContain('"in"');
  });

  it('clean twin: units: ["in"]', () => {
    expect(
      issuesFor({ accepted: ['12'], numeric: { value: 12, tolerance: 0, units: ['in'] } }),
    ).toEqual([]);
  });
});

describe('typedRules', () => {
  it('an accepted entry that grades incorrect for no reason above is typed.accepted_grades_incorrect (EG-37)', () => {
    // The engine's schema refuses a text key that holds a number, so no valid file reaches this
    // today. Built by hand, it holds the last branch, so a future engine change is reported.
    const file = fileOf(typedDraft({ accepted: ['12'], examples: null }));
    const built: Question = {
      type: 'type_answer',
      payload: { format: 'text' },
      key: { accepted: ['12'], maxTypos: 0, numeric: { value: 10, tolerance: 0 } },
    };
    expect(
      brief(typedRules(file, built)).filter(
        (found) => found.code === 'typed.accepted_grades_incorrect',
      ),
    ).toEqual([
      {
        code: 'typed.accepted_grades_incorrect',
        severity: 'error',
        path: accepted(0),
        rules: ['EG-37'],
      },
    ]);
  });

  it('reports nothing for a question of another type', () => {
    const file = fileOf(typedDraft({ accepted: ['Australia'] }));
    expect(typedRules(file, { type: 'true_false', payload: {}, key: { value: true } })).toEqual([]);
  });
});

// Review items 8 and 12, EG-39, TA-07, TA-11 (R4).

describe('EG-40: each rejected entry is exercised by an example', () => {
  const rejected = ['Sydney', 'Melbourne'];
  const examples = (reject: string[]) => ({
    accept: ['Canberra', 'canberra', 'CANBERRA'],
    reject,
  });

  it('a rejected entry no example equals is pending at its own path (I2)', () => {
    const issues = issuesFor({
      accepted: ['Canberra'],
      rejected,
      examples: examples(['Sydney', 'Nothing like it', 'No idea']),
    });
    expect(brief(issues)).toEqual([
      {
        code: 'typed.rejected_not_exercised',
        severity: 'pending',
        path: ['question', 'key', 'rejected', 1],
        rules: ['EG-40'],
      },
    ]);
    expect(issues[0]?.message).toContain('"Melbourne"');
  });

  it('clean twin: an example that equals it once normalized, in another case, exercises it', () => {
    expect(
      issuesFor({
        accepted: ['Canberra'],
        rejected,
        examples: examples(['sydney', 'MELBOURNE!', 'No idea']),
      }),
    ).toEqual([]);
  });

  it('an entry listed as rejected with no examples at all is reported once per entry', () => {
    const codes = briefFor({ accepted: ['Canberra'], rejected, examples: null }).map(
      (found) => found.code,
    );
    expect(codes).toEqual([
      'typed.examples_missing',
      'typed.rejected_not_exercised',
      'typed.rejected_not_exercised',
    ]);
  });
});

describe('TA-17: an accepted entry in another script (typed.other_script)', () => {
  it('a Cyrillic letter in an English file is a warning at that entry', () => {
    const issues = issuesFor({ accepted: ['Moscow', 'Москва'] });
    expect(brief(issues)).toEqual([
      { code: 'typed.other_script', severity: 'warning', path: accepted(1), rules: ['TA-17'] },
    ]);
  });

  it('clean twin: digits, punctuation, spaces and accented Latin letters do not count', () => {
    expect(issuesFor({ accepted: ['Zoë Saldaña', 'R2-D2', '3.14'] })).toEqual([]);
  });
});

describe('EG-39: a number key says how it is asked', () => {
  const numeric = (value: number, tolerance: number) => ({
    accepted: [String(value)],
    numeric: { value, tolerance },
  });
  const briefOf = (draft: unknown) => brief(issuesOf(draft));

  it('a tolerance with a prompt that does not say so is a warning at the tolerance', () => {
    const draft = typedDraft({ ...numeric(10, 1), prompt: 'How long is it?' });
    expect(briefOf(draft)).toEqual([
      {
        code: 'typed.tolerance_unstated',
        severity: 'warning',
        path: ['question', 'key', 'numeric', 'tolerance'],
        rules: ['EG-39'],
      },
    ]);
  });

  it('clean twins: "about" and "to the nearest" state it, and so does no tolerance', () => {
    expect(issuesFor({ ...numeric(10, 1), prompt: 'About how long is it?' })).toEqual([]);
    expect(
      issuesFor({ ...numeric(10, 1), prompt: 'How long is it, to the nearest metre?' }),
    ).toEqual([]);
    expect(issuesFor({ ...numeric(10, 0), prompt: 'How long is it?' })).toEqual([]);
  });

  it('a value of 100000 or more, or -100000 or less, is too long to type', () => {
    const codes = (value: number) =>
      briefOf(typedDraft({ ...numeric(value, 0), prompt: 'How many are there?' })).map(
        (found) => found.code,
      );
    expect(codes(100000)).toEqual(['typed.number_too_long']);
    expect(codes(-100000)).toEqual(['typed.number_too_long']);
    expect(codes(99999)).toEqual([]);
    const found = issuesFor({ ...numeric(250000, 0), prompt: 'How many are there?' })[0];
    expect(found).toMatchObject({
      severity: 'warning',
      path: ['question', 'key', 'numeric', 'value'],
      rules: ['EG-39'],
    });
    expect(found?.message).toContain('thousands or millions');
  });
});

describe('TA-07: "and" and "&" are both accepted', () => {
  it('"Rock and Roll" alone warns, and names the form to add', () => {
    const issues = issuesFor({ accepted: ['Rock and Roll'] });
    expect(brief(issues)).toEqual([
      { code: 'typed.and_form_missing', severity: 'warning', path: accepted(0), rules: ['TA-07'] },
    ]);
    expect(issues[0]?.message).toContain('"Rock & Roll"');
  });

  it('"Rock & Roll" alone warns and names the "and" form', () => {
    const issues = issuesFor({ accepted: ['Rock & Roll'] });
    expect(brief(issues).map((found) => found.code)).toEqual(['typed.and_form_missing']);
    expect(issues[0]?.message).toContain('"Rock and Roll"');
  });

  it('clean twin: both forms listed, compared under normalization', () => {
    expect(issuesFor({ accepted: ['Rock and Roll', 'rock & roll'] })).toEqual([]);
  });

  it('a hyphen is part of the word: the "and" of "Rock-and-Roll" stands for no "&"', () => {
    expect(issuesFor({ accepted: ['Rock-and-Roll', 'RockandRoll'] })).toEqual([]);
    expect(brief(issuesFor({ accepted: ['Rock and Roll 2-1'] })).map((f) => f.code)).toEqual([
      'typed.and_form_missing',
    ]);
  });

  it('"Sand" and "Standard" hold no word "and"', () => {
    expect(issuesFor({ accepted: ['Sand Standard Andes'] })).toEqual([]);
  });
});

describe('TA-11: a hyphen between letters needs its run-together form', () => {
  it('"Jean-Paul Sartre" alone warns and names "JeanPaul Sartre"', () => {
    const issues = issuesFor({ accepted: ['Jean-Paul Sartre'] });
    expect(brief(issues)).toEqual([
      {
        code: 'typed.joined_form_missing',
        severity: 'warning',
        path: accepted(0),
        rules: ['TA-11'],
      },
    ]);
    expect(issues[0]?.message).toContain('"JeanPaul Sartre"');
  });

  it('clean twin: the run-together form accepted, and a hyphen beside a digit is no hyphen between letters', () => {
    expect(issuesFor({ accepted: ['Jean-Paul Sartre', 'JeanPaul Sartre'] })).toEqual([]);
    expect(issuesFor({ accepted: ['Apollo 11-1'] })).toEqual([]);
  });
});
