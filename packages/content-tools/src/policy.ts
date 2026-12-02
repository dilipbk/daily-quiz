import type { QuestionType } from '@repo/quiz-engine';

// The content rules as numbers, one place. Lengths are EG-20 (editorial-guidelines §4), in code points.

export interface LengthLimit {
  /** "Aim for": past it is a warning. `null` where the guidelines give no aim. */
  readonly aim: number | null;
  /** "Never over": past it is an error. */
  readonly max: number;
}

export type Difficulty = 'easy' | 'medium' | 'hard';

/** How many options or items a question type offers, and the editorial rule that says so. */
export interface CountLimit {
  readonly min: number;
  readonly max: number;
  readonly rule: string;
}

export interface ContentPolicy {
  readonly locales: readonly string[];
  readonly lengths: {
    readonly prompt: LengthLimit;
    readonly option: LengthLimit;
    readonly trueFalseStatement: LengthLimit;
    readonly orderingItem: LengthLimit;
    readonly typedAnswer: LengthLimit;
    readonly explanation: LengthLimit;
    readonly altText: LengthLimit;
  };
  /** A code block's size (EG-61), in lines and in code points per line. */
  readonly code: { readonly maxLines: number; readonly maxLineLength: number };
  /**
   * Options or items per type (EG-28, EG-30, EG-31). The engine's own bounds are checked first,
   * so a count is refused here only where the engine allows it.
   */
  readonly optionCounts: Readonly<Partial<Record<QuestionType, CountLimit>>>;
  /** The items an ordering has unless it is meant to be hard (EG-31). */
  readonly orderingItems: number;
  /** Words that date a question, matched as whole words in any case (EG-55). */
  readonly datedWords: readonly string[];
  /** Source tiers a player may be shown (EG-45). */
  readonly playerSourceTiers: readonly string[];
  /** Tiers a fact-check record may hold. */
  readonly recordTiers: readonly string[];
  readonly flags: readonly string[];
  readonly typing: {
    readonly maxTypos: number;
    readonly minLength: number;
    readonly maxNearMisses: number;
    /** The edits a typo threshold forgives at most: EG-34 caps maxTypos here, and so do the spec's thresholds. */
    readonly typoReach: 1 | 2;
    readonly minExamples: number;
    /** A number key's tolerance is said in the prompt by one of these phrases (EG-39). */
    readonly toleranceWords: readonly string[];
    /** A number key's value at or above this, in either sign, is asked in thousands or millions (EG-39). */
    readonly longNumber: number;
  };
  /**
   * Query parameters that only track a visit, by name, compared case-insensitively (EG-44). Known
   * names only: another `utm_` name, such as `utm_zone`, may be one a page needs.
   */
  readonly trackingParameters: readonly string[];
  /** The script each content locale is written in, as a Unicode script name (TA-17). */
  readonly scripts: Readonly<Record<string, string>>;
  readonly daily: {
    readonly size: number;
    readonly pattern: readonly Difficulty[];
    readonly minDomains: number;
    readonly maxTyped: number;
    readonly maxOrdering: number;
    readonly reuseDays: number;
  };
  /** A quiz holds this many questions, at least and at most (EG-68). */
  readonly quiz: { readonly minSize: number; readonly maxSize: number };
  /** The most sources a question lists (EG-44). */
  readonly maxSources: number;
  readonly checkByMaxDays: number;
  /** The most a content file may hold, in UTF-8 bytes (ADR 0082). */
  readonly maxFileBytes: number;
}

export const contentPolicy: ContentPolicy = Object.freeze({
  locales: Object.freeze(['en']),
  lengths: Object.freeze({
    prompt: { aim: 120, max: 200 },
    option: { aim: 30, max: 60 },
    trueFalseStatement: { aim: 100, max: 160 },
    orderingItem: { aim: 25, max: 40 },
    typedAnswer: { aim: null, max: 40 },
    explanation: { aim: 200, max: 400 },
    altText: { aim: 80, max: 150 },
  }),
  code: Object.freeze({ maxLines: 12, maxLineLength: 40 }),
  optionCounts: Object.freeze({
    single_choice: Object.freeze({ min: 3, max: 4, rule: 'EG-28' }),
    image_choice: Object.freeze({ min: 2, max: 4, rule: 'EG-30' }),
    ordering: Object.freeze({ min: 3, max: 6, rule: 'EG-31' }),
  }),
  orderingItems: 4,
  datedWords: Object.freeze(['currently', 'recently', 'this year', 'so far']),
  playerSourceTiers: Object.freeze(['A', 'B']),
  recordTiers: Object.freeze(['A', 'B', 'C']),
  flags: Object.freeze(['alcohol']),
  typing: Object.freeze({
    maxTypos: 2,
    minLength: 5,
    maxNearMisses: 2,
    typoReach: 2,
    minExamples: 3,
    toleranceWords: Object.freeze(['about', 'to the nearest']),
    longNumber: 100_000,
  }),
  trackingParameters: Object.freeze([
    'utm_source',
    'utm_medium',
    'utm_campaign',
    'utm_term',
    'utm_content',
    'utm_id',
    'fbclid',
    'gclid',
  ]),
  scripts: Object.freeze({ en: 'Latin' }),
  daily: Object.freeze({
    size: 8,
    pattern: Object.freeze<Difficulty[]>([
      'easy',
      'easy',
      'easy',
      'medium',
      'medium',
      'medium',
      'hard',
      'hard',
    ]),
    minDomains: 5,
    maxTyped: 1,
    maxOrdering: 1,
    reuseDays: 365,
  }),
  quiz: Object.freeze({ minSize: 8, maxSize: 10 }),
  maxSources: 10,
  checkByMaxDays: 366,
  maxFileBytes: 65_536,
});

/**
 * The keys whose values are not prose: ids and slugs, labels from fixed lists, dates, numbers,
 * links, tiers, results and identity fields. Taken from the file schemas (`schemas.ts`,
 * `set-schemas.ts`), the blocks and the answer keys. A "#" after a space in a plain value under
 * one of them starts a comment that cuts nothing a reader sees; under any other key the value is
 * text a player or reviewer reads, and the cut is an error (`yaml.comment_cuts_text`). A new
 * schema field that holds prose stays off this list.
 */
export const metadataKeys: readonly string[] = Object.freeze([
  'id',
  'slug',
  'date',
  'locale',
  'domain',
  'topic',
  'tags',
  'regionTags',
  'difficulty',
  'flags',
  'checkBy',
  'drafter',
  'person',
  'ai',
  'model',
  'run',
  'type',
  'result',
  'checker',
  'checkedOn',
  'openedOn',
  'tier',
  'url',
  'href',
  'assetId',
  'maxTypos',
  'correctOptionId',
  'order',
  'format',
  'part',
  'language',
  'marks',
  'questions',
  'quizzes',
]);
