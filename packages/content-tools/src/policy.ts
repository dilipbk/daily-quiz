// The content rules as numbers, one place. Lengths are EG-20 (editorial-guidelines §4), in code points.

export interface LengthLimit {
  /** "Aim for": past it is a warning. `null` where the guidelines give no aim. */
  readonly aim: number | null;
  /** "Never over": past it is an error. */
  readonly max: number;
}

export type Difficulty = 'easy' | 'medium' | 'hard';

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
  /** Source tiers a player may be shown (EG-45). */
  readonly playerSourceTiers: readonly string[];
  /** Tiers a fact-check record may hold. */
  readonly recordTiers: readonly string[];
  readonly flags: readonly string[];
  readonly typing: {
    readonly maxTypos: number;
    readonly minLength: number;
    readonly maxNearMisses: number;
    readonly minExamples: number;
  };
  readonly daily: {
    readonly size: number;
    readonly pattern: readonly Difficulty[];
    readonly minDomains: number;
    readonly maxTyped: number;
    readonly maxOrdering: number;
    readonly reuseDays: number;
  };
  readonly checkByMaxDays: number;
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
  playerSourceTiers: Object.freeze(['A', 'B']),
  recordTiers: Object.freeze(['A', 'B', 'C']),
  flags: Object.freeze(['alcohol']),
  typing: Object.freeze({ maxTypos: 2, minLength: 5, maxNearMisses: 2, minExamples: 3 }),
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
  checkByMaxDays: 366,
});
