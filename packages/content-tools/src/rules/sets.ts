import { daysBetween, parseLocalDate } from '@repo/game-rules';
import { mvpRegistry } from '@repo/quiz-engine';
import { byCodeUnits, issue, quoted } from '../helpers.ts';
import { domainById } from '../data/taxonomy.ts';
import type { Issue, Level, Severity } from '../issues.ts';
import type { Path } from '../path.ts';
import { contentPolicy } from '../policy.ts';
import type { Difficulty } from '../policy.ts';
import type { QuestionFile } from '../schemas.ts';
import type { CollectionFile, DailyFile, QuizFile } from '../set-schemas.ts';
import { answersAsWritten, comparableAnswer, typeMap } from '../types.ts';

// The rules of the files that group questions: a quiz (EG-68, EG-69), a collection, and a daily
// set (DLY-01, EG-63 to EG-66, L10N-06, TX-13). Each is one pass over the file's list with a Map;
// the reuse check reads one index of every daily, never every pair.

/** A question the bank holds: its file when it parsed, and its level once every rule has run. */
export interface QuestionEntry {
  readonly file: QuestionFile | undefined;
  readonly level: Level;
}

/** Every question file in the bank, by id. */
export type QuestionLookup = ReadonlyMap<string, QuestionEntry>;

const rank: Record<Difficulty, number> = { easy: 0, medium: 1, hard: 2 };

// What a list refers to

/** One listed question that has a file, at its place in the list; a repeat of an earlier id is left out. */
interface Known {
  readonly index: number;
  readonly id: string;
  readonly file: QuestionFile;
}

interface Listed {
  readonly issues: Issue[];
  readonly known: Known[];
}

/** Each id of the list looked up: what is missing, repeated or not ready, and the questions that can be read. */
function listed(ids: readonly string[], lookup: QuestionLookup): Listed {
  const issues: Issue[] = [];
  const known: Known[] = [];
  const seen = new Set<string>();
  ids.forEach((id, index) => {
    const path: Path = ['questions', index];
    if (seen.has(id)) {
      issues.push(
        issue(
          'set.repeated_question',
          'error',
          [],
          path,
          `${quoted(id)} is already in this list. Use each question once.`,
        ),
      );
      return;
    }
    seen.add(id);
    const entry = lookup.get(id);
    if (entry === undefined) {
      issues.push(
        issue(
          'set.missing_question',
          'error',
          [],
          path,
          `No question has the id ${quoted(id)}. Check its spelling, or add the question.`,
        ),
      );
      return;
    }
    if (entry.level !== 'ready') {
      issues.push(
        issue(
          'set.question_not_ready',
          'pending',
          ['DLY-08'],
          path,
          `The question ${quoted(id)} is not ready: it is ${entry.level}. Finish it, or swap it.`,
        ),
      );
    }
    if (entry.file !== undefined) known.push({ index, id, file: entry.file });
  });
  return { issues, known };
}

/** Two questions with one answer, compared normalized: each later one, at its own place, names the earlier. */
function sharedAnswers(
  known: readonly Known[],
  code: 'quiz.shared_answer' | 'daily.shared_answer',
  rules: readonly string[],
  severity: Severity,
): Issue[] {
  const first = new Map<string, { known: Known; written: string }>();
  return known.flatMap((question) => {
    const { file } = question;
    const answer = comparableAnswer(file);
    if (answer === undefined) return [];
    const written = typeMap[file.question.type].answerOf(file.question) ?? answer;
    const earlier = first.get(answer);
    if (earlier === undefined) {
      first.set(answer, { known: question, written });
      return [];
    }
    return [
      issue(
        code,
        severity,
        rules,
        ['questions', question.index],
        `${quoted(question.id)} has the same answer as ${quoted(earlier.known.id)}: ${answersAsWritten(written, earlier.written)}. Swap one of them.`,
      ),
    ];
  });
}

const isChoice = (file: QuestionFile): boolean =>
  mvpRegistry.get(file.question.type)?.timeClass === 'choice';

/** A question with region tags: one place's fact, which a set for every player can't hold (L10N-06). */
const regionTagged = ({ file }: Known): boolean => (file.regionTags ?? []).length > 0;

// Quiz

const quizRulesIds = ['EG-68', 'EG-69'];

export function quizRules(quiz: QuizFile, lookup: QuestionLookup): Issue[] {
  const { issues, known } = listed(quiz.questions, lookup);
  const { minSize, maxSize } = contentPolicy.quiz;

  if (quiz.questions.length < minSize || quiz.questions.length > maxSize) {
    issues.push(
      issue(
        'quiz.size',
        'error',
        quizRulesIds,
        ['questions'],
        `A quiz holds ${String(minSize)} to ${String(maxSize)} questions, and this one lists ${String(quiz.questions.length)}.`,
      ),
    );
  }

  const types = new Set(known.map(({ file }) => file.question.type));
  if (known.length > 0 && types.size < 2) {
    issues.push(
      issue(
        'quiz.types',
        'error',
        quizRulesIds,
        ['questions'],
        'Use at least two question types: every question here is of one type.',
      ),
    );
  }

  // One subject (EG-68). A subject such as "The Moon" crosses domains, so a question of another
  // domain is a warning for the reviewer, who confirms the title's subject covers it (the PM's
  // second review, item 1). A domain the taxonomy doesn't know is reported once, at the quiz's own
  // `domain`: every question would be off it.
  if (domainById(quiz.domain) !== undefined) {
    for (const { index, id, file } of known) {
      if (file.domain === quiz.domain) continue;
      issues.push(
        issue(
          'quiz.off_domain',
          'warning',
          ['EG-68'],
          ['questions', index],
          `${quoted(id)} is in the ${file.domain} domain, and this quiz is in ${quiz.domain}. Confirm that the quiz's title, ${quoted(quiz.title)}, names one subject that covers it, as "The Moon" covers questions from several domains. If it doesn't, swap the question.`,
        ),
      );
    }
  }

  const first = known[0];
  if (first?.index === 0) {
    const lowest = Math.min(...known.map(({ file }) => rank[file.difficulty]));
    if (rank[first.file.difficulty] > lowest) {
      issues.push(
        issue(
          'quiz.easiest_first',
          'error',
          quizRulesIds,
          ['questions', 0],
          `Start with the easiest question: the first is ${first.file.difficulty}, and an easier one follows.`,
        ),
      );
    }
  }

  issues.push(...sharedAnswers(known, 'quiz.shared_answer', quizRulesIds, 'error'));

  for (const question of known) {
    if (!regionTagged(question)) continue;
    issues.push(
      issue(
        'quiz.region_tagged',
        'warning',
        ['EG-69', 'TX-14'],
        ['questions', question.index],
        `${quoted(question.id)} is tagged for ${(question.file.regionTags ?? []).join(', ')}. Make the title name the region.`,
      ),
    );
  }
  return issues;
}

// Collection

/** A collection's quizzes: those with no file, and those listed twice. */
export function collectionRules(collection: CollectionFile, quizIds: ReadonlySet<string>): Issue[] {
  const seen = new Set<string>();
  return collection.quizzes.flatMap((id, index) => {
    const path: Path = ['quizzes', index];
    if (seen.has(id)) {
      return [
        issue(
          'collection.repeated_quiz',
          'error',
          [],
          path,
          `${quoted(id)} is already in this list. Use each quiz once.`,
        ),
      ];
    }
    seen.add(id);
    return quizIds.has(id)
      ? []
      : [
          issue(
            'collection.missing_quiz',
            'error',
            [],
            path,
            `No quiz has the id ${quoted(id)}. Check its spelling, or add the quiz.`,
          ),
        ];
  });
}

// Daily set

/** A daily file with the path it was read from. */
export interface DailyEntry {
  readonly path: string;
  readonly file: DailyFile;
}

/** Every daily by date, and by each question it holds, in order of date and then path. */
export interface DailyIndex {
  readonly byDate: ReadonlyMap<string, readonly DailyEntry[]>;
  readonly byQuestion: ReadonlyMap<string, readonly DailyEntry[]>;
}

const dailyOrder = (a: DailyEntry, b: DailyEntry): number =>
  byCodeUnits(a.file.date, b.file.date) || byCodeUnits(a.path, b.path);

/** One pass over the dailies: no pair of them is compared to find a reuse or a repeated date. */
export function dailyIndex(entries: readonly DailyEntry[]): DailyIndex {
  const byDate = new Map<string, DailyEntry[]>();
  const byQuestion = new Map<string, DailyEntry[]>();
  const add = (map: Map<string, DailyEntry[]>, key: string, entry: DailyEntry) => {
    const list = map.get(key);
    if (list === undefined) map.set(key, [entry]);
    else list.push(entry);
  };
  for (const entry of [...entries].sort(dailyOrder)) {
    add(byDate, entry.file.date, entry);
    for (const id of new Set(entry.file.questions)) add(byQuestion, id, entry);
  }
  return { byDate, byQuestion };
}

const dailyRuleIds = ['DLY-01', 'EG-63'];

/** "on the same day", "1 day earlier" or "12 days earlier". */
const daysEarlier = (days: number): string =>
  days === 0 ? 'on the same day' : `${String(days)} ${days === 1 ? 'day' : 'days'} earlier`;

/** The date repeated, and each question that another daily used within `reuseDays`. */
function dailyDates(entry: DailyEntry, index: DailyIndex): Issue[] {
  const issues: Issue[] = [];
  const same = index.byDate.get(entry.file.date) ?? [];
  const firstOfDate = same[0];
  if (firstOfDate !== undefined && firstOfDate !== entry) {
    issues.push(
      issue(
        'daily.date_repeated',
        'error',
        ['DLY-01'],
        ['date'],
        `${quoted(firstOfDate.path)} is already the set for ${entry.file.date}. Remove one: a day has one set.`,
      ),
    );
  }

  const date = parseLocalDate(entry.file.date);
  const reported = new Set<string>();
  entry.file.questions.forEach((id, at) => {
    if (reported.has(id)) return;
    reported.add(id);
    const uses = index.byQuestion.get(id) ?? [];
    // Sorted by date: only the nearest earlier use can be the closest, so one look is enough.
    const before = uses[uses.indexOf(entry) - 1];
    if (before === undefined) return;
    const apart = Math.abs(daysBetween(parseLocalDate(before.file.date), date));
    if (apart >= contentPolicy.daily.reuseDays) return;
    issues.push(
      issue(
        'daily.reused_within_year',
        'error',
        ['EG-66'],
        ['questions', at],
        `${quoted(id)} was in the set for ${before.file.date}, ${daysEarlier(apart)}. Leave ${String(contentPolicy.daily.reuseDays)} days before a question comes back: swap it.`,
      ),
    );
  });
  return issues;
}

export function dailyRules(entry: DailyEntry, lookup: QuestionLookup, index: DailyIndex): Issue[] {
  const { size, pattern, minDomains, maxTyped, maxOrdering } = contentPolicy.daily;
  const { issues, known } = listed(entry.file.questions, lookup);
  const at = (position: number): Path => ['questions', position];

  if (entry.file.questions.length !== size) {
    issues.push(
      issue(
        'daily.pattern',
        'error',
        dailyRuleIds,
        ['questions'],
        `A daily set holds ${String(size)} questions, and this one lists ${String(entry.file.questions.length)}.`,
      ),
    );
  } else {
    for (const { index: position, file } of known) {
      const wanted = pattern[position];
      if (wanted === undefined || file.difficulty === wanted) continue;
      issues.push(
        issue(
          'daily.pattern',
          'error',
          dailyRuleIds,
          at(position),
          `Question ${String(position + 1)} should be ${wanted}, and ${file.difficulty} is what this one is. The order is ${pattern.join(', ')}.`,
        ),
      );
    }
  }

  const domains = new Set(known.map(({ file }) => file.domain));
  if (domains.size < minDomains) {
    issues.push(
      issue(
        'daily.domains',
        'error',
        dailyRuleIds,
        ['questions'],
        `Draw from at least ${String(minDomains)} domains: these questions come from ${String(domains.size)}.`,
      ),
    );
  }

  const topics = new Map<string, Known>();
  for (const question of known) {
    const key = `${question.file.domain}/${question.file.topic}`;
    const earlier = topics.get(key);
    if (earlier === undefined) {
      topics.set(key, question);
      continue;
    }
    issues.push(
      issue(
        'daily.same_topic',
        'error',
        dailyRuleIds,
        at(question.index),
        `${quoted(question.id)} and ${quoted(earlier.id)} are both about ${quoted(question.file.topic)}. Swap one.`,
      ),
    );
  }

  for (const question of known) {
    if (regionTagged(question)) {
      issues.push(
        issue(
          'daily.region_tagged',
          'error',
          ['L10N-06', 'TX-13', 'EG-64'],
          at(question.index),
          `${quoted(question.id)} is tagged for ${(question.file.regionTags ?? []).join(', ')}, and a daily set is the same for every player. Swap it.`,
        ),
      );
    }
    if (question.file.checkBy !== undefined) {
      issues.push(
        issue(
          'daily.time_sensitive',
          'error',
          ['EG-64'],
          at(question.index),
          `${quoted(question.id)} must be checked again by ${question.file.checkBy}, and a daily set may not go stale. Swap it.`,
        ),
      );
    }
  }

  const first = known[0];
  if (first?.index === 0 && (first.file.difficulty !== 'easy' || !isChoice(first.file))) {
    issues.push(
      issue(
        'daily.first_question',
        'error',
        ['EG-65'],
        at(0),
        'Open with an easy choice question: the first is not both easy and a choice question.',
      ),
    );
  }

  const limits = [
    { type: 'type_answer', max: maxTyped, noun: 'typed' },
    { type: 'ordering', max: maxOrdering, noun: 'ordering' },
  ];
  for (const { type, max, noun } of limits) {
    const ofType = known.filter(({ file }) => file.question.type === type);
    const extra = ofType[max];
    if (extra === undefined) continue;
    issues.push(
      issue(
        'daily.type_limits',
        'error',
        ['EG-65'],
        at(extra.index),
        `Use at most ${String(max)} ${noun} question${max === 1 ? '' : 's'} in a daily set: this is number ${String(max + 1)}. Swap it.`,
      ),
    );
  }

  issues.push(
    ...sharedAnswers(known, 'daily.shared_answer', ['EG-66'], 'error'),
    ...dailyDates(entry, index),
  );
  return issues;
}
