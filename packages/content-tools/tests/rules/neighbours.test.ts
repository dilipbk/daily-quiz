import { gradeAnswer, mvpRegistry, normalizeAnswerText, specMvpTunables } from '@repo/quiz-engine';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  assertBuiltKey,
  buildEngineQuestion,
  candidatesNear,
  nearNeighbours,
  neighbourIndex,
  typedRules,
  validateBank,
  validateQuestion,
} from '../../src/index.ts';
import type { BankFile, Issue } from '../../src/index.ts';
import { buildForRules } from '../../src/build.ts';
import { choiceDraft, questionAt, today } from '../bank-files.ts';
import { fileOf, issuesOf, typedDraft } from '../typed-draft.ts';
import type { Draft, TypedOptions } from '../typed-draft.ts';

// Lint (a), done-when 5(a): a real answer within a typo of an accepted entry (TA-01, EG-35,
// EG-36). The index only picks which candidates to grade; `gradeAnswer` decides each verdict.

const brief = (issues: readonly Issue[]) =>
  issues.map(({ code, severity, path, rules }) => ({ code, severity, path, rules }));

const accepted = (index: number) => ['question', 'key', 'accepted', index];

const art = (draft: Draft): Draft => ({ ...draft, domain: 'arts-literature', topic: 'visual-art' });

const typedAt = (id: string, options: TypedOptions, labels: (draft: Draft) => Draft = art) =>
  questionAt(labels({ ...typedDraft(options), id }));

/** The issues `validateBank` reports for `file`, in a bank of `files`. */
function issuesIn(files: readonly BankFile[], file: BankFile): Issue[] {
  const found = validateBank({ files }, { today }).files.find(({ path }) => path === file.path);
  if (found === undefined) throw new Error(`no report for ${file.path}`);
  return found.issues;
}

describe('done-when 5(a): "Monet" and "Manet"', () => {
  const olympia = questionAt(
    art(choiceDraft('example-olympia-painter', ['Manet', 'Degas', 'Renoir', 'Cézanne'])),
  );
  const lilies = (options: Partial<TypedOptions>) =>
    typedAt('example-water-lilies-painter', { accepted: ['Monet'], maxTypos: 1, ...options });

  it('"Monet" with maxTypos 1, in a bank where a single_choice question offers "Manet", warns typed.near_neighbour', () => {
    const typed = lilies({});
    const issues = issuesIn([typed, olympia], typed);
    expect(brief(issues)).toEqual([
      {
        code: 'typed.near_neighbour',
        severity: 'warning',
        path: accepted(0),
        rules: ['TA-01', 'EG-36'],
      },
    ]);
    const message = issues[0]?.message ?? '';
    expect(message).toContain('"Manet"');
    expect(message).toContain('question example-olympia-painter');
    expect(message).toContain('rejected');
    expect(message).toContain('maxTypos to 0');
    expect(issuesIn([typed, olympia], olympia)).toEqual([]);
  });

  it('twin: with rejected: [Manet] it is clean', () => {
    const typed = lilies({ rejected: ['Manet'] });
    expect(issuesIn([typed, olympia], typed)).toEqual([]);
  });

  it('the same pair through the API: nearNeighbours on the built key and a one-entry index', () => {
    const file = fileOf(typedDraft({ accepted: ['Monet'], maxTypos: 1 }));
    const index = neighbourIndex([{ text: 'Manet', source: 'question example-olympia' }], 2);
    expect(brief(nearNeighbours(file, buildEngineQuestion(file), index))).toEqual([
      {
        code: 'typed.near_neighbour',
        severity: 'warning',
        path: accepted(0),
        rules: ['TA-01', 'EG-36'],
      },
    ]);
  });
});

describe('done-when 5(a): "Iceland" and "Ireland"', () => {
  const sagas = (options: TypedOptions) =>
    typedAt('example-land-of-sagas', options, (draft) => draft);

  it.each<[string, string[] | undefined]>([
    ['with nothing rejected', undefined],
    ['even with rejected: [Ireland]', ['Ireland']],
  ])('"Iceland" with maxTypos 1 is typed.near_place, %s', (_, rejected) => {
    const typed = sagas({ accepted: ['Iceland'], maxTypos: 1, ...(rejected ? { rejected } : {}) });
    const issues = issuesIn([typed], typed);
    expect(brief(issues)).toEqual([
      { code: 'typed.near_place', severity: 'error', path: accepted(0), rules: ['EG-35'] },
    ]);
    const message = issues[0]?.message ?? '';
    expect(message).toContain('"Ireland"');
    expect(message).toContain('countries');
    expect(message).toContain("rejected doesn't clear");
    expect(message).toContain('maxTypos to 0');
  });

  it('twin: "Iceland" with maxTypos 0 is clean', () => {
    const typed = sagas({ accepted: ['Iceland'], maxTypos: 0 });
    expect(issuesIn([typed], typed)).toEqual([]);
  });

  it('a country reached first from an alias that is no country is still typed.near_place, at the country', () => {
    const typed = sagas({ accepted: ['Ísland', 'Iceland'], maxTypos: 1 });
    expect(brief(issuesIn([typed], typed))).toEqual([
      { code: 'typed.near_place', severity: 'error', path: accepted(1), rules: ['EG-35'] },
    ]);
  });

  it('a country name read around its parenthetical: "Burma" reaches "Myanmar (Burma)"', () => {
    const typed = sagas({ accepted: ['Burmah'], maxTypos: 1 });
    const issues = issuesIn([typed], typed);
    expect(brief(issues).map(({ code }) => code)).toEqual(['typed.near_neighbour']);
    expect(issues[0]?.message).toContain('"Burma"');
  });
});

describe('Fix A: one file alone refuses what EG-35 forbids outright (word lists in validateQuestion)', () => {
  const iceland = (options: Partial<TypedOptions> = {}) =>
    typedDraft({ accepted: ['Iceland'], maxTypos: 1, ...options });
  const sagas = (options: TypedOptions) =>
    typedAt('example-land-of-sagas', options, (draft) => draft);

  it('validateQuestion: "Iceland" with maxTypos 1 is typed.near_place, and buildEngineQuestion throws on that file (EG-35)', () => {
    const { file, issues } = validateQuestion(iceland(), { today });
    expect(brief(issues)).toEqual([
      { code: 'typed.near_place', severity: 'error', path: accepted(0), rules: ['EG-35'] },
    ]);
    expect(issues[0]?.message).toBe(
      `"Ireland" (countries) is another place, and the grader would accept it as a typo of "Iceland". Listing it under rejected doesn't clear this: a place a typo away from another stays exact. Set maxTypos to 0.`,
    );
    if (file === undefined) throw new Error('the file should parse');
    expect(() => buildEngineQuestion(file)).toThrow(/not a file that validateQuestion returned/u);
  });

  it('clean twins: an exact "Iceland", with maxTypos 0 or none, has no issue and builds', () => {
    for (const draft of [iceland({ maxTypos: 0 }), typedDraft({ accepted: ['Iceland'] })]) {
      const { file, issues } = validateQuestion(draft, { today });
      expect(issues).toEqual([]);
      if (file === undefined) throw new Error('the file should parse');
      expect(buildEngineQuestion(file).key).toMatchObject({ accepted: ['Iceland'], maxTypos: 0 });
    }
  });

  it('the word lists\' typed.near_neighbour comes from validateQuestion too: "Burmah" and "Burma"', () => {
    const issues = issuesOf(typedDraft({ accepted: ['Burmah'], maxTypos: 1 }));
    expect(brief(issues)).toEqual([
      {
        code: 'typed.near_neighbour',
        severity: 'warning',
        path: accepted(0),
        rules: ['TA-01', 'EG-36'],
      },
    ]);
    expect(issues[0]?.message).toContain('"Burma" (countries)');
  });

  it('validateBank on a one-file bank reports the typed.near_place once', () => {
    const typed = sagas({ accepted: ['Iceland'], maxTypos: 1 });
    expect(brief(issuesIn([typed], typed))).toEqual([
      { code: 'typed.near_place', severity: 'error', path: accepted(0), rules: ['EG-35'] },
    ]);
  });

  it("a bank answer that is also a word-list entry is reported once, as the word list's", () => {
    const typed = sagas({ accepted: ['Iceland'], maxTypos: 1 });
    const isles = questionAt(
      choiceDraft('example-emerald-isle', ['Ireland', 'Scotland', 'Wales', 'England']),
    );
    const issues = issuesIn([typed, isles], typed);
    expect(brief(issues)).toEqual([
      { code: 'typed.near_place', severity: 'error', path: accepted(0), rules: ['EG-35'] },
    ]);
    expect(issues[0]?.message).toContain('"Ireland" (countries)');
  });

  it("the bank's own part stays in validateBank: validateQuestion alone never names another question", () => {
    // "Manet" is in no word list, so only the bank holding the question that offers it finds it.
    expect(issuesOf(typedDraft({ accepted: ['Monet'], maxTypos: 1 }))).toEqual([]);
  });
});

describe('lint (a): what counts as a neighbour', () => {
  it("a question's own entries are never its own neighbours", () => {
    const typed = typedAt('example-nutcracker-composer', {
      accepted: ['Tchaikovsky', 'Tchaikovski'],
      maxTypos: 1,
    });
    expect(issuesIn([typed], typed)).toEqual([]);
  });

  it('one issue per neighbour, however many accepted entries reach it', () => {
    const typed = typedAt('example-nutcracker-composer', {
      accepted: ['Tchaikovsky', 'Tchaikovski'],
      maxTypos: 2,
    });
    const other = questionAt(
      art(choiceDraft('example-polish-spelling', ['Tchaikowsky', 'Chopin', 'Liszt', 'Brahms'])),
    );
    expect(brief(issuesIn([typed, other], typed))).toEqual([
      {
        code: 'typed.near_neighbour',
        severity: 'warning',
        path: accepted(0),
        rules: ['TA-01', 'EG-36'],
      },
    ]);
  });
});

describe('lint (a): the entry a neighbour is a typo of', () => {
  it('an alias key blames the entry the neighbour is a typo of', () => {
    // "Bombai" shares a lookup string with "Mumbai" too, but it is two edits from it, and a
    // six-letter entry forgives one: only "Bombay" accepts it.
    const typed = typedAt(
      'example-city-of-seven-islands',
      { accepted: ['Mumbai', 'Bombay'], maxTypos: 2 },
      (draft) => draft,
    );
    const spelling = questionAt(
      choiceDraft('example-old-spelling', ['Bombai', 'Delhi', 'Kolkata', 'Chennai']),
    );
    const issues = issuesIn([typed, spelling], typed);
    expect(brief(issues)).toEqual([
      {
        code: 'typed.near_neighbour',
        severity: 'warning',
        path: accepted(1),
        rules: ['TA-01', 'EG-36'],
      },
    ]);
    expect(issues[0]?.message).toContain('"Bombai"');
    expect(issues[0]?.message).toContain('a typo of "Bombay"');
  });

  it('a country a typo only of an alias that is no country is no near_place, and blames the alias', () => {
    // "Irlande" (French for Ireland) is one edit from "Islande", French for Iceland, and three
    // from "Iceland", whose lookup still reaches it. A hand-built index, as the English list
    // holds neither French name.
    // The file has an error of its own ("Ireland" is a typo from "Iceland"), so it is built as
    // the rules build it.
    const file = fileOf(typedDraft({ accepted: ['Iceland', 'Islande'], maxTypos: 2 }));
    const index = neighbourIndex([{ text: 'Irlande', source: 'countries' }], 2);
    const issues = nearNeighbours(file, buildForRules(file), index);
    expect(brief(issues)).toEqual([
      {
        code: 'typed.near_neighbour',
        severity: 'warning',
        path: accepted(1),
        rules: ['TA-01', 'EG-36'],
      },
    ]);
    expect(issues[0]?.message).toContain('a typo of "Islande"');
  });
});

// The index: sound, and linear in the size of the bank.

const letter = fc.constantFrom(...Array.from('abcdefghijklmnopqrstuvwxyz'));
const entry = fc.string({ unit: letter, minLength: 5, maxLength: 20 });

type Edit =
  | { kind: 'substitute' | 'insert'; at: number; letter: string }
  | { kind: 'delete' | 'swap'; at: number };

const edit: fc.Arbitrary<Edit> = fc.oneof(
  fc.record({
    kind: fc.constantFrom('substitute' as const, 'insert' as const),
    at: fc.nat(),
    letter,
  }),
  fc.record({ kind: fc.constantFrom('delete' as const, 'swap' as const), at: fc.nat() }),
);

/** `text` with one edit, at a position taken modulo its length. */
function applied(text: string, change: Edit): string {
  const at = change.at % text.length;
  switch (change.kind) {
    case 'substitute':
      return text.slice(0, at) + change.letter + text.slice(at + 1);
    case 'insert':
      return text.slice(0, at) + change.letter + text.slice(at);
    case 'delete':
      return text.slice(0, at) + text.slice(at + 1);
    case 'swap': {
      const first = Math.min(at, text.length - 2);
      return (
        text.slice(0, first) + text.charAt(first + 1) + text.charAt(first) + text.slice(first + 2)
      );
    }
  }
}

describe('neighbourIndex', () => {
  it('finds the original from any string k ≤ 2 substitutions, insertions, deletions or swaps away', () => {
    const edits = fc
      .constantFrom(1 as const, 2 as const)
      .chain((k) => fc.tuple(fc.constant(k), fc.array(edit, { maxLength: k })));
    fc.assert(
      fc.property(
        entry,
        edits,
        fc.array(entry, { maxLength: 5 }),
        (original, [k, changes], others) => {
          const typedText = changes.reduce(applied, original);
          const candidates = [...others, original].map((text) => ({ text, source: 'test' }));
          const found = candidatesNear(neighbourIndex(candidates, k), typedText, k);
          expect(found.map(({ text }) => text)).toContain(original);
        },
      ),
      { numRuns: 500 },
    );
  });

  it('never misses what gradeAnswer accepts: on a built key with maxTypos k, the query finds the original', () => {
    const edits = fc
      .constantFrom(1 as const, 2 as const)
      .chain((k) => fc.tuple(fc.constant(k), fc.array(edit, { maxLength: k })));
    let accepted = 0;
    fc.assert(
      fc.property(
        entry,
        edits,
        fc.array(entry, { maxLength: 5 }),
        (original, [k, changes], others) => {
          const file = fileOf({ ...typedDraft({ accepted: [original], maxTypos: k }), id: 'x' });
          const built = buildEngineQuestion(file);
          const typedText = changes.reduce(applied, original);
          const grade = gradeAnswer(
            mvpRegistry,
            built,
            { type: 'type_answer', response: { text: typedText } },
            { locale: file.locale, tunables: specMvpTunables },
          );
          if (grade.status !== 'correct') return;
          if (typedText !== original) accepted += 1;
          const candidates = [...others, original].map((text) => ({ text, source: 'test' }));
          const query = normalizeAnswerText(
            typedText,
            file.locale,
            specMvpTunables.type_answer.articles,
          );
          const found = candidatesNear(neighbourIndex(candidates, k), query, k);
          expect(found.map(({ text }) => text)).toContain(original);
        },
      ),
      { numRuns: 300 },
    );
    // The property says something only if the grader accepted edited texts: about 130 of 300 do.
    expect(accepted).toBeGreaterThan(50);
  });

  it('the candidates returned for 2n distinct entries are under 2.2 times those for n', () => {
    const n = 1000;
    // Without fast-check's bias, which favours the first letters and so makes look-alikes common.
    const entries = fc.noBias(fc.uniqueArray(entry, { minLength: 2 * n, maxLength: 2 * n }));
    const [pool = []] = fc.sample(entries, { seed: 20261201, numRuns: 1 });
    const returned = (entries: readonly string[]): number => {
      const index = neighbourIndex(
        entries.map((text) => ({ text, source: 'test' })),
        2,
      );
      return entries.reduce((sum, text) => sum + candidatesNear(index, text, 2).length, 0);
    };
    const forN = returned(pool.slice(0, n));
    const for2N = returned(pool);
    expect(forN).toBeGreaterThanOrEqual(n);
    expect(for2N).toBeLessThan(2.2 * forN);
  });

  it('keeps only candidates whose length is within maxEdits of a length it will be asked for', () => {
    const index = neighbourIndex(
      ['abcde', 'abcdefg', 'abcdefgh', 'abcdefghijk'].map((text) => ({ text, source: 'test' })),
      2,
      [6],
    );
    expect(index.candidates.map(({ text }) => text)).toEqual(['abcde', 'abcdefg', 'abcdefgh']);
  });
});

describe('assertBuiltKey: rules grade only the key a player meets (Task 6 review)', () => {
  const file = fileOf(typedDraft({ accepted: ['Kilimanjaro'] }));

  it("the file's own key has no maxTypos of its own", () => {
    expect(Object.hasOwn(file.question.key, 'maxTypos')).toBe(false);
  });

  // The type refuses the as-written question (review item 1); assertBuiltKey still stands behind
  // it for a caller that casts.
  it('typedRules on an unbuilt key throws', () => {
    // @ts-expect-error -- the as-written question is not the engine's Question
    expect(() => typedRules(file, file.question)).toThrow(/maxTypos/);
  });

  it('nearNeighbours on an unbuilt key throws', () => {
    // @ts-expect-error -- the as-written question is not the engine's Question
    expect(() => nearNeighbours(file, file.question, neighbourIndex([], 2))).toThrow(/maxTypos/);
  });

  it('a built key passes, and so does a question of another type', () => {
    expect(() => {
      assertBuiltKey(buildEngineQuestion(file));
    }).not.toThrow();
    expect(() => {
      assertBuiltKey({ type: 'true_false', payload: {}, key: { value: true } });
    }).not.toThrow();
  });
});
