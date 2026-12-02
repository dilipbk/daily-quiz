import { normalizeAnswerText, specMvpTunables } from '@repo/quiz-engine';
import { describe, expect, it } from 'vitest';
import {
  contentPolicy,
  countryNames,
  elementNameUsSpellings,
  elementNames,
  regionCodes,
  taxonomy,
} from '../src/index.ts';

const normalized = (names: readonly string[]): string[] =>
  names.map((name) => normalizeAnswerText(name, 'en', specMvpTunables.type_answer.articles));

describe('taxonomy', () => {
  it('11 domains; every topic id unique within its domain', () => {
    expect(taxonomy.domains).toHaveLength(11);
    for (const domain of taxonomy.domains) {
      const ids = domain.topics.map((topic) => topic.id);
      expect(new Set(ids).size, domain.id).toBe(ids.length);
    }
    const domainIds = taxonomy.domains.map((domain) => domain.id);
    expect(new Set(domainIds).size).toBe(11);
  });
});

describe('regionCodes', () => {
  it('region codes: 249, upper case; GB and NO in, UK out', () => {
    expect(regionCodes.size).toBe(249);
    for (const code of regionCodes) expect(code).toMatch(/^[A-Z]{2}$/);
    expect(regionCodes.has('GB')).toBe(true);
    expect(regionCodes.has('NO')).toBe(true);
    expect(regionCodes.has('UK')).toBe(false);
    expect(regionCodes.has('gb')).toBe(false);
    // Reserved, user-assigned and exceptional codes are not officially assigned.
    for (const code of ['EU', 'XK', 'ZZ', 'AC', 'UN'])
      expect(regionCodes.has(code), code).toBe(false);
  });

  it('every country name belongs to one assigned code', () => {
    expect(countryNames).toHaveLength(regionCodes.size);
  });
});

describe('word lists', () => {
  it('country and element names: no duplicates once normalized; elements count 118', () => {
    expect(elementNames).toHaveLength(118);
    expect(new Set(normalized(countryNames)).size).toBe(countryNames.length);
    expect(new Set(normalized(elementNames)).size).toBe(elementNames.length);
    expect(elementNames).toContain('aluminium');
    expect(elementNames).toContain('caesium');
    expect(elementNames).toContain('sulfur');
    expect(elementNameUsSpellings).toEqual(['aluminum', 'cesium']);
  });
});

describe('contentPolicy', () => {
  it('policy lengths equal EG-20', () => {
    expect(contentPolicy.lengths).toEqual({
      prompt: { aim: 120, max: 200 },
      option: { aim: 30, max: 60 },
      trueFalseStatement: { aim: 100, max: 160 },
      orderingItem: { aim: 25, max: 40 },
      typedAnswer: { aim: null, max: 40 },
      explanation: { aim: 200, max: 400 },
      altText: { aim: 80, max: 150 },
    });
  });

  it('holds the other values of the brief', () => {
    expect(contentPolicy.locales).toEqual(['en']);
    expect(contentPolicy.playerSourceTiers).toEqual(['A', 'B']);
    expect(contentPolicy.recordTiers).toEqual(['A', 'B', 'C']);
    expect(contentPolicy.flags).toEqual(['alcohol']);
    expect(contentPolicy.typing).toEqual({
      maxTypos: 2,
      typoReach: 2,
      minLength: 5,
      maxNearMisses: 2,
      minExamples: 3,
      toleranceWords: ['about', 'to the nearest'],
      longNumber: 100_000,
    });
    expect(contentPolicy.trackingParameters).toEqual([
      'utm_source',
      'utm_medium',
      'utm_campaign',
      'utm_term',
      'utm_content',
      'utm_id',
      'fbclid',
      'gclid',
    ]);
    expect(contentPolicy.scripts).toEqual({ en: 'Latin' });
    expect(contentPolicy.quiz).toEqual({ minSize: 8, maxSize: 10 });
    expect(contentPolicy.maxSources).toBe(10);
    expect(contentPolicy.daily).toEqual({
      size: 8,
      pattern: ['easy', 'easy', 'easy', 'medium', 'medium', 'medium', 'hard', 'hard'],
      minDomains: 5,
      maxTyped: 1,
      maxOrdering: 1,
      reuseDays: 365,
    });
    expect(contentPolicy.checkByMaxDays).toBe(366);
  });
});
