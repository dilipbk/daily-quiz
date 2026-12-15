import { describe, expect, it } from 'vitest';
import { contentPolicy, quizFileSchema, validateBank } from '../../src/index.ts';
import type { BankFile, Issue } from '../../src/index.ts';
import { choiceDraft, orderingDraft, questionAt, today, trueFalseDraft } from '../bank-files.ts';
import { typedDraft } from '../typed-draft.ts';
import type { Draft } from '../typed-draft.ts';

// The files that group questions: daily sets (DLY-01, EG-63 to EG-66, L10N-06, TX-13), quizzes
// (EG-68, EG-69) and collections. Each test changes one thing in a set that is sound without it.

const placed = (id: string, domain: string, topic: string, difficulty: string, draft: Draft) => ({
  ...draft,
  id,
  domain,
  topic,
  difficulty,
});

/** Eight sound questions: 3 easy, 3 medium, 2 hard, across six domains, a choice question first. */
const baseDrafts = (): Record<string, Draft> => ({
  'set-capital': placed(
    'set-capital',
    'geography',
    'countries-capitals',
    'easy',
    choiceDraft('x', ['Canberra', 'Sydney', 'Perth']),
  ),
  'set-planet': placed(
    'set-planet',
    'science',
    'physics',
    'easy',
    choiceDraft('x', ['Mercury', 'Venus', 'Mars']),
  ),
  'set-empire': placed(
    'set-empire',
    'history',
    'ancient',
    'easy',
    choiceDraft('x', ['Rome', 'Carthage', 'Sparta']),
  ),
  'set-spice': placed(
    'set-spice',
    'food-cooking',
    'ingredients',
    'medium',
    choiceDraft('x', ['Saffron', 'Turmeric', 'Paprika']),
  ),
  'set-order': placed(
    'set-order',
    'technology',
    'internet',
    'medium',
    orderingDraft('x', ['First', 'Second', 'Third']),
  ),
  'set-typed': placed(
    'set-typed',
    'math-logic',
    'numbers',
    'medium',
    typedDraft({ accepted: ['Seventeen'] }),
  ),
  'set-river': placed(
    'set-river',
    'geography',
    'physical',
    'hard',
    choiceDraft('x', ['Nile', 'Amazon', 'Danube']),
  ),
  'set-moon': placed('set-moon', 'science', 'space', 'hard', trueFalseDraft('x')),
});

const ids = Object.keys(baseDrafts());

const questionFiles = (changes: Record<string, Draft> = {}): BankFile[] =>
  Object.entries({ ...baseDrafts(), ...changes }).map(([id, draft]) =>
    questionAt({ ...draft, id }),
  );

const writeSet = (path: string, kind: BankFile['kind'], value: unknown): BankFile => ({
  path,
  kind,
  text: JSON.stringify(value, null, 2),
});

const drafter = { person: 'example-drafter' };

const dailyAt = (date: string, questions: readonly string[] = ids, path?: string): BankFile =>
  writeSet(path ?? `dailies/${date}.yaml`, 'daily', { date, drafter, questions });

const quizAt = (id: string, questions: readonly string[] = ids, extra: Draft = {}): BankFile =>
  writeSet(`quizzes/${id}.yaml`, 'quiz', {
    id,
    locale: 'en',
    title: 'A quiz',
    domain: 'science',
    drafter,
    questions,
    ...extra,
  });

const collectionAt = (slug: string, quizzes: readonly string[]): BankFile =>
  writeSet(`collections/${slug}.yaml`, 'collection', { slug, title: 'A collection', quizzes });

const brief = (issues: readonly Issue[]) =>
  issues.map(({ code, severity, path }) => ({ code, severity, path }));

function reportFor(files: readonly BankFile[], path: string) {
  const report = validateBank({ files }, { today });
  const found = report.files.find((file) => file.path === path);
  if (found === undefined) throw new Error(`no report for ${path}`);
  return found;
}

const dailyDate = '2027-01-01';
const dailyPath = `dailies/${dailyDate}.yaml`;

/** The issues of the daily at `dailyPath` when the questions are changed and the daily lists `list`. */
const dailyIssues = (changes: Record<string, Draft> = {}, list: readonly string[] = ids) =>
  reportFor([...questionFiles(changes), dailyAt(dailyDate, list)], dailyPath).issues;

describe('a daily set', () => {
  it('passes when it follows every rule (DLY-01, EG-63)', () => {
    const files = [...questionFiles(), dailyAt(dailyDate)];
    const report = validateBank({ files }, { today });
    expect(report.files.map(({ level }) => level)).toEqual(report.files.map(() => 'ready'));
  });

  it('takes a revision, a positive integer that changes nothing it checks (ADR 0119)', () => {
    const levelWith = (revision: unknown) => {
      const set = { date: dailyDate, drafter, questions: ids, revision };
      return reportFor([...questionFiles(), writeSet(dailyPath, 'daily', set)], dailyPath).level;
    };
    expect([1, 2].map(levelWith)).toEqual(['ready', 'ready']);
    expect([0, -1, 1.5, '1'].map(levelWith)).toEqual(Array(4).fill('invalid'));
  });

  it('a daily refuses a region-tagged question (L10N-06, TX-13)', () => {
    const found = dailyIssues({
      'set-empire': { ...baseDrafts()['set-empire'], regionTags: ['GB'] },
    });
    expect(brief(found)).toEqual([
      { code: 'daily.region_tagged', severity: 'error', path: ['questions', 2] },
    ]);
    expect(found[0]?.rules).toEqual(['L10N-06', 'TX-13', 'EG-64']);
  });

  it('refuses a time-sensitive question (EG-64)', () => {
    const found = dailyIssues({
      'set-spice': { ...baseDrafts()['set-spice'], checkBy: '2027-06-01' },
    });
    expect(brief(found)).toEqual([
      { code: 'daily.time_sensitive', severity: 'error', path: ['questions', 3] },
    ]);
    expect(found[0]?.rules).toEqual(['EG-64']);
  });

  it('refuses a question listed twice, at the later place (set.repeated_question)', () => {
    const list = [...ids.slice(0, 7), 'set-capital'];
    expect(
      brief(dailyIssues({}, list)).filter(({ code }) => code === 'set.repeated_question'),
    ).toEqual([{ code: 'set.repeated_question', severity: 'error', path: ['questions', 7] }]);
  });

  it('refuses a question with no file (set.missing_question)', () => {
    const list = [...ids.slice(0, 7), 'no-such-question'];
    expect(
      brief(dailyIssues({}, list)).filter(({ code }) => code === 'set.missing_question'),
    ).toEqual([{ code: 'set.missing_question', severity: 'error', path: ['questions', 7] }]);
  });

  it('holds a question below ready as pending, not invalid (DLY-08)', () => {
    const unchecked: Draft = { ...baseDrafts()['set-moon'], factCheck: undefined };
    const found = dailyIssues({ 'set-moon': unchecked });
    expect(brief(found)).toEqual([
      { code: 'set.question_not_ready', severity: 'pending', path: ['questions', 7] },
    ]);
    expect(found[0]?.rules).toEqual(['DLY-08']);
    const files = [...questionFiles({ 'set-moon': unchecked }), dailyAt(dailyDate)];
    expect(reportFor(files, dailyPath).level).toBe('draft');
  });

  it('refuses 3 easy, 3 medium, 2 hard out of order, at each place that differs (EG-63)', () => {
    const list = ['set-capital', 'set-planet', 'set-spice', 'set-empire', ...ids.slice(4)];
    expect(brief(dailyIssues({}, list))).toEqual([
      { code: 'daily.pattern', severity: 'error', path: ['questions', 2] },
      { code: 'daily.pattern', severity: 'error', path: ['questions', 3] },
    ]);
  });

  it('refuses a set that is not eight questions (EG-63)', () => {
    expect(brief(dailyIssues({}, ids.slice(0, 7)))).toEqual([
      { code: 'daily.pattern', severity: 'error', path: ['questions'] },
    ]);
  });

  it('refuses four domains (EG-63)', () => {
    const geography = (id: string, topic: string) => ({
      ...baseDrafts()[id],
      domain: 'geography',
      topic,
    });
    const found = dailyIssues({
      'set-planet': geography('set-planet', 'maps-borders'),
      'set-empire': geography('set-empire', 'flags-symbols'),
      'set-moon': geography('set-moon', 'people-places'),
    });
    expect(brief(found)).toEqual([
      { code: 'daily.domains', severity: 'error', path: ['questions'] },
    ]);
  });

  it('refuses two questions from one topic, at the later one (EG-63)', () => {
    const found = dailyIssues({ 'set-moon': { ...baseDrafts()['set-moon'], topic: 'physics' } });
    expect(brief(found)).toEqual([
      { code: 'daily.same_topic', severity: 'error', path: ['questions', 7] },
    ]);
  });

  it('refuses a first question that is not an easy choice question (EG-65)', () => {
    // The ordering question moves to the front, and a choice question takes its place.
    const found = dailyIssues({
      'set-capital': placed(
        'set-capital',
        'geography',
        'countries-capitals',
        'easy',
        orderingDraft('x', ['A', 'B', 'C']),
      ),
      'set-order': placed(
        'set-order',
        'technology',
        'internet',
        'medium',
        choiceDraft('x', ['Router', 'Switch', 'Hub']),
      ),
    });
    expect(brief(found)).toEqual([
      { code: 'daily.first_question', severity: 'error', path: ['questions', 0] },
    ]);
    expect(found[0]?.rules).toEqual(['EG-65']);
  });

  it('refuses a first question that is medium (EG-65)', () => {
    const list = ['set-spice', 'set-planet', 'set-empire', 'set-capital', ...ids.slice(4)];
    expect(brief(dailyIssues({}, list)).map(({ code }) => code)).toContain('daily.first_question');
  });

  it('refuses two typed questions, at the second (EG-65)', () => {
    const typedEasy = placed(
      'set-planet',
      'science',
      'physics',
      'easy',
      typedDraft({ accepted: ['Mercury'] }),
    );
    expect(brief(dailyIssues({ 'set-planet': typedEasy }))).toEqual([
      { code: 'daily.type_limits', severity: 'error', path: ['questions', 5] },
    ]);
  });

  it('refuses two ordering questions, at the second (EG-65)', () => {
    const second = placed(
      'set-empire',
      'history',
      'ancient',
      'easy',
      orderingDraft('x', ['A', 'B', 'C']),
    );
    expect(brief(dailyIssues({ 'set-empire': second }))).toEqual([
      { code: 'daily.type_limits', severity: 'error', path: ['questions', 4] },
    ]);
  });

  it('refuses two questions with one answer, at the later (EG-66)', () => {
    const found = dailyIssues({
      'set-planet': {
        ...baseDrafts()['set-planet'],
        ...choiceDraft('x', ['Canberra', 'Venus', 'Mars']),
        id: 'set-planet',
      },
    });
    expect(brief(found).filter(({ code }) => code === 'daily.shared_answer')).toEqual([
      { code: 'daily.shared_answer', severity: 'error', path: ['questions', 1] },
    ]);
  });

  it('compares answers normalized: a typed "CANBERRA" shares the choice answer "Canberra" (EG-66)', () => {
    const found = dailyIssues({
      'set-typed': placed(
        'set-typed',
        'math-logic',
        'numbers',
        'medium',
        typedDraft({ accepted: ['CANBERRA'] }),
      ),
    }).filter(({ code }) => code === 'daily.shared_answer');
    expect(brief(found)).toEqual([
      { code: 'daily.shared_answer', severity: 'error', path: ['questions', 5] },
    ]);
    expect(found[0]?.message).toBe(
      '"set-typed" has the same answer as "set-capital": "CANBERRA" here and "Canberra" there. Swap one of them.',
    );
  });

  it('compares answers normalized: "The Nile" shares the answer "Nile" (EG-66)', () => {
    const found = dailyIssues({
      'set-planet': {
        ...baseDrafts()['set-planet'],
        ...choiceDraft('x', ['The Nile', 'Venus', 'Mars']),
        id: 'set-planet',
      },
    }).filter(({ code }) => code === 'daily.shared_answer');
    expect(brief(found)).toEqual([
      { code: 'daily.shared_answer', severity: 'error', path: ['questions', 6] },
    ]);
    expect(found[0]?.message).toContain('"Nile" here and "The Nile" there');
  });

  describe('reuse (EG-66)', () => {
    const reuse = (later: string) =>
      reportFor([...questionFiles(), dailyAt(dailyDate), dailyAt(later)], `dailies/${later}.yaml`);

    it('refuses a question 364 days after it was in another daily, naming the other date', () => {
      const found = reuse('2027-12-31').issues;
      expect(found.map(({ code }) => code)).toEqual(Array(8).fill('daily.reused_within_year'));
      expect(found[0]?.message).toContain('2027-01-01');
      expect(found[0]?.rules).toEqual(['EG-66']);
      expect(contentPolicy.daily.reuseDays).toBe(365);
    });

    it('says "1 day earlier", in the singular', () => {
      const message = reuse('2027-01-02').issues[0]?.message ?? '';
      expect(message).toContain('2027-01-01, 1 day earlier.');
      expect(message).not.toContain('1 days');
    });

    it('passes 365 days later, and 366', () => {
      expect(reuse('2028-01-01').issues).toEqual([]);
      expect(reuse('2028-01-02').issues).toEqual([]);
    });

    it('puts the issue on the later daily only', () => {
      const files = [...questionFiles(), dailyAt(dailyDate), dailyAt('2027-12-31')];
      expect(reportFor(files, dailyPath).issues).toEqual([]);
    });
  });

  it('refuses two files for one date, at the later in path order (DLY-01)', () => {
    const files = [
      ...questionFiles(),
      dailyAt(dailyDate),
      dailyAt(dailyDate, ids, 'dailies/2027-01-01a.yaml'),
    ];
    expect(reportFor(files, dailyPath).issues).toEqual([]);
    const later = reportFor(files, 'dailies/2027-01-01a.yaml').issues;
    expect(later.map(({ code }) => code)).toContain('daily.date_repeated');
    expect(later.find(({ code }) => code === 'daily.date_repeated')?.rules).toEqual(['DLY-01']);
    const reused = later.find(({ code }) => code === 'daily.reused_within_year')?.message ?? '';
    expect(reused).toContain('2027-01-01, on the same day.');
    expect(reused).not.toContain('0 days');
  });

  it('refuses a date that is not the file name (TX-10)', () => {
    const files = [...questionFiles(), dailyAt(dailyDate, ids, 'dailies/2027-01-02.yaml')];
    const found = reportFor(files, 'dailies/2027-01-02.yaml').issues;
    expect(brief(found)).toEqual([
      { code: 'file.name_mismatch', severity: 'error', path: ['date'] },
    ]);
  });

  it('refuses a date that is not a calendar date (schema.invalid_value)', () => {
    const files = [...questionFiles(), dailyAt('2027-02-30')];
    const found = reportFor(files, 'dailies/2027-02-30.yaml').issues;
    expect(brief(found)).toEqual([
      { code: 'schema.invalid_value', severity: 'error', path: ['date'] },
    ]);
  });
});

describe('a quiz', () => {
  /** The eight sound questions, each moved into the quiz's domain (EG-68). */
  const scienceDrafts = (): Record<string, Draft> =>
    Object.fromEntries(
      Object.entries(baseDrafts()).map(([id, draft]) => [
        id,
        { ...draft, domain: 'science', topic: 'physics' },
      ]),
    );

  const quizIssues = (questions: readonly string[], changes: Record<string, Draft> = {}) =>
    reportFor(
      [...questionFiles({ ...scienceDrafts(), ...changes }), quizAt('a-quiz', questions)],
      'quizzes/a-quiz.yaml',
    );

  it('passes with eight questions of several types, easiest first (EG-68)', () => {
    expect(quizIssues(ids).issues).toEqual([]);
    expect(quizIssues(ids).level).toBe('ready');
  });

  it('refuses seven questions (EG-68)', () => {
    const found = quizIssues(ids.slice(0, 7)).issues;
    expect(brief(found)).toEqual([{ code: 'quiz.size', severity: 'error', path: ['questions'] }]);
    expect(found[0]?.rules).toEqual(['EG-68', 'EG-69']);
  });

  it('refuses a quiz of one question type (EG-68)', () => {
    const choices = Array.from({ length: 8 }, (_, at) => `set-choice-${String(at)}`);
    const files = choices.map((id, at) =>
      questionAt({
        ...choiceDraft(id, [`Answer ${String(at)}`, 'Wrong one', 'Wrong two']),
        ...{ id, domain: 'science', topic: 'physics' },
      }),
    );
    const report = reportFor([...files, quizAt('a-quiz', choices)], 'quizzes/a-quiz.yaml');
    expect(brief(report.issues)).toEqual([
      { code: 'quiz.types', severity: 'error', path: ['questions'] },
    ]);
  });

  it('refuses a first question that is not the easiest (EG-68)', () => {
    const list = ['set-spice', 'set-capital', ...ids.filter((id) => !/spice|capital/.test(id))];
    expect(brief(quizIssues(list).issues)).toEqual([
      { code: 'quiz.easiest_first', severity: 'error', path: ['questions', 0] },
    ]);
  });

  it('refuses two questions with one answer (EG-68)', () => {
    const found = quizIssues(ids, {
      'set-planet': {
        ...choiceDraft('x', ['Canberra', 'Venus', 'Mars']),
        ...{ domain: 'science', topic: 'physics' },
      },
    }).issues;
    expect(brief(found)).toEqual([
      { code: 'quiz.shared_answer', severity: 'error', path: ['questions', 1] },
    ]);
  });

  it('compares answers normalized: a typed "CANBERRA" and "Canberra" (EG-68)', () => {
    const found = quizIssues(ids, {
      'set-typed': placed(
        'set-typed',
        'science',
        'physics',
        'medium',
        typedDraft({ accepted: ['CANBERRA'] }),
      ),
    }).issues;
    expect(brief(found)).toEqual([
      { code: 'quiz.shared_answer', severity: 'error', path: ['questions', 5] },
    ]);
    expect(found[0]?.message).toContain('"CANBERRA" here and "Canberra" there');
  });

  it('compares answers normalized: "The Nile" and "Nile" (EG-68)', () => {
    const found = quizIssues(ids, {
      'set-planet': {
        ...choiceDraft('x', ['The Nile', 'Venus', 'Mars']),
        ...{ domain: 'science', topic: 'physics' },
      },
    }).issues;
    expect(brief(found)).toEqual([
      { code: 'quiz.shared_answer', severity: 'error', path: ['questions', 6] },
    ]);
  });

  it('prints one answer once when both are written alike', () => {
    const found = quizIssues(ids, {
      'set-planet': {
        ...choiceDraft('x', ['Canberra', 'Venus', 'Mars']),
        ...{ domain: 'science', topic: 'physics' },
      },
    }).issues;
    expect(found[0]?.message).toBe(
      '"set-planet" has the same answer as "set-capital": "Canberra". Swap one of them.',
    );
  });

  it('warns about a region-tagged question and stays ready (EG-69, TX-14)', () => {
    const report = quizIssues(ids, {
      'set-empire': { ...scienceDrafts()['set-empire'], regionTags: ['GB'] },
    });
    expect(brief(report.issues)).toEqual([
      { code: 'quiz.region_tagged', severity: 'warning', path: ['questions', 2] },
    ]);
    expect(report.issues[0]?.rules).toEqual(['EG-69', 'TX-14']);
    expect(report.level).toBe('ready');
  });

  it('refuses a locale or domain it does not know, in its own place', () => {
    const files = [
      ...questionFiles(scienceDrafts()),
      quizAt('a-quiz', ids, { locale: 'fr', domain: 'no-such-domain' }),
    ];
    // An unknown domain is reported once, at the quiz's domain: no question is off it.
    expect(brief(reportFor(files, 'quizzes/a-quiz.yaml').issues)).toEqual([
      { code: 'locale.unsupported', severity: 'error', path: ['locale'] },
      { code: 'taxonomy.unknown_domain', severity: 'error', path: ['domain'] },
    ]);
  });

  describe('one subject (EG-68)', () => {
    it('warns on a question of another domain, at its entry, and asks the reviewer to confirm the title covers it (item 1)', () => {
      const found = quizIssues(ids, {
        'set-river': placed(
          'set-river',
          'geography',
          'physical',
          'hard',
          choiceDraft('x', ['Nile', 'Amazon', 'Danube']),
        ),
      }).issues;
      expect(brief(found)).toEqual([
        { code: 'quiz.off_domain', severity: 'warning', path: ['questions', 6] },
      ]);
      expect(found[0]?.rules).toEqual(['EG-68']);
      expect(found[0]?.message).toBe(
        '"set-river" is in the geography domain, and this quiz is in science. Confirm that the quiz\'s title, "A quiz", names one subject that covers it, as "The Moon" covers questions from several domains. If it doesn\'t, swap the question.',
      );
    });

    it('names a domain without an article: "is in the arts-literature domain"', () => {
      const found = quizIssues(ids, {
        'set-river': placed(
          'set-river',
          'arts-literature',
          'literature',
          'hard',
          choiceDraft('x', ['Nile', 'Amazon', 'Danube']),
        ),
      }).issues;
      expect(found.map((issue) => issue.message)).toEqual([
        '"set-river" is in the arts-literature domain, and this quiz is in science. Confirm that the quiz\'s title, "A quiz", names one subject that covers it, as "The Moon" covers questions from several domains. If it doesn\'t, swap the question.',
      ]);
    });

    it('warns on each question of another domain, and the quiz stays ready (item 1)', () => {
      const report = reportFor([...questionFiles(), quizAt('a-quiz', ids)], 'quizzes/a-quiz.yaml');
      // Six domains: the two science questions (2nd and 8th) are the quiz's own.
      expect(brief(report.issues)).toEqual(
        [0, 2, 3, 4, 5, 6].map((at) => ({
          code: 'quiz.off_domain',
          severity: 'warning',
          path: ['questions', at],
        })),
      );
      expect(report.level).toBe('ready');
    });

    it('says nothing of a listed id with no file: set.missing_question covers it', () => {
      const found = quizIssues([...ids.slice(0, 7), 'no-such-question']).issues;
      expect(brief(found)).toEqual([
        { code: 'set.missing_question', severity: 'error', path: ['questions', 7] },
      ]);
    });
  });

  it('refuses a file named other than its id (TX-10)', () => {
    const files = [
      ...questionFiles(scienceDrafts()),
      { ...quizAt('a-quiz'), path: 'quizzes/other.yaml' },
    ];
    expect(brief(reportFor(files, 'quizzes/other.yaml').issues)).toEqual([
      { code: 'file.name_mismatch', severity: 'error', path: ['id'] },
    ]);
  });

  it('is a schema an editor can use (quizFileSchema)', () => {
    const quiz = JSON.parse(quizAt('a-quiz').text) as unknown;
    expect(quizFileSchema.safeParse(quiz).success).toBe(true);
    expect(quizFileSchema.safeParse({ ...(quiz as object), locale: 'fr' }).success).toBe(false);
  });
});

describe('a collection', () => {
  it('passes with quizzes that exist', () => {
    const files = [...questionFiles(), quizAt('a-quiz'), collectionAt('a-collection', ['a-quiz'])];
    expect(reportFor(files, 'collections/a-collection.yaml').issues).toEqual([]);
  });

  it('refuses a quiz that does not exist, and one listed twice', () => {
    const files = [
      ...questionFiles(),
      quizAt('a-quiz'),
      collectionAt('a-collection', ['a-quiz', 'no-such-quiz', 'a-quiz']),
    ];
    expect(brief(reportFor(files, 'collections/a-collection.yaml').issues)).toEqual([
      { code: 'collection.missing_quiz', severity: 'error', path: ['quizzes', 1] },
      { code: 'collection.repeated_quiz', severity: 'error', path: ['quizzes', 2] },
    ]);
  });
});

describe('the text of quiz, collection and daily files (review item 6)', () => {
  const issuesAt = (file: BankFile) =>
    brief(
      reportFor([...questionFiles(), file], file.path).issues.filter(({ code }) =>
        code.startsWith('text.'),
      ),
    );

  it('a quiz: a direction control is an error naming the code point, an invisible character a warning', () => {
    const quiz = quizAt('a-quiz', ids, {
      title: 'Science \u202Ewarm-up',
      description: 'Eight\u00A0questions.',
    });
    expect(issuesAt(quiz)).toEqual([
      { code: 'text.bidi_control', severity: 'error', path: ['title'] },
      { code: 'text.invisible_character', severity: 'warning', path: ['description'] },
    ]);
    const found = reportFor([...questionFiles(), quiz], quiz.path).issues;
    expect(found.find(({ code }) => code === 'text.bidi_control')?.message).toBe(
      'This text holds a right-to-left override (U+202E), which can show text in an order other than the one it is stored in. Remove it.',
    );
    expect(found.find(({ code }) => code === 'text.invisible_character')?.message).toBe(
      'This text holds a no-break space (U+00A0), which no one can see. Remove it.',
    );
  });

  it('a collection: its title and description are checked too', () => {
    const collection = writeSet('collections/a-collection.yaml', 'collection', {
      slug: 'a-collection',
      title: 'Starter \u2067quizzes',
      description: 'Quizzes to\u00ADbegin with.',
      quizzes: ['a-quiz'],
    });
    expect(issuesAt(collection)).toEqual([
      { code: 'text.bidi_control', severity: 'error', path: ['title'] },
      { code: 'text.invisible_character', severity: 'warning', path: ['description'] },
    ]);
  });

  it('a daily set: every string is checked, even one its shape refuses', () => {
    const daily = dailyAt(dailyDate, ['set-capital\u200F', ...ids.slice(1)]);
    const found = brief(reportFor([...questionFiles(), daily], dailyPath).issues);
    expect(found).toContainEqual({
      code: 'text.bidi_control',
      severity: 'error',
      path: ['questions', 0],
    });
    expect(found).toContainEqual({
      code: 'schema.invalid_value',
      severity: 'error',
      path: ['questions', 0],
    });

    const hidden = writeSet(dailyPath, 'daily', {
      date: dailyDate,
      drafter: { person: 'example\u200Bdrafter' },
      questions: ids,
    });
    expect(issuesAt(hidden)).toEqual([
      { code: 'text.invisible_character', severity: 'warning', path: ['drafter', 'person'] },
    ]);
  });

  it('a replacement character (U+FFFD) in any string of a set file is a warning (Fix B)', () => {
    const quiz = quizAt('a-quiz', ids, {
      description: 'Eight questions on the Sun\uFFFDs family.',
    });
    expect(issuesAt(quiz)).toEqual([
      { code: 'text.replacement_character', severity: 'warning', path: ['description'] },
    ]);
  });

  it('a set file with clean text has no text issue', () => {
    expect(issuesAt(quizAt('a-quiz'))).toEqual([]);
    expect(issuesAt(collectionAt('a-collection', ['a-quiz']))).toEqual([]);
    expect(issuesAt(dailyAt(dailyDate))).toEqual([]);
  });
});

describe('set files in YAML text', () => {
  const dailyText = `date: 2027-01-01
drafter: { person: example-drafter }
questions:
  - set-capital
  - no-such-question
`;

  it('places each issue at its line and column, and reads the same however the files arrive', () => {
    const daily: BankFile = { path: dailyPath, kind: 'daily', text: dailyText };
    const files = [...questionFiles(), daily];
    const found = reportFor(files, dailyPath).issues;
    const missing = found.find(({ code }) => code === 'set.missing_question');
    expect(missing).toMatchObject({ path: ['questions', 1], line: 5, column: 5 });
    expect(validateBank({ files: [...files].reverse() }, { today })).toEqual(
      validateBank({ files }, { today }),
    );
  });

  it('reports a YAML mistake in a set file as the question files do', () => {
    const files: BankFile[] = [{ path: dailyPath, kind: 'daily', text: 'date: [' }];
    expect(reportFor(files, dailyPath).issues.map(({ code }) => code)).toEqual(['yaml.syntax']);
  });
});
