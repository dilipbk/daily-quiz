import { describe, expect, it } from '@jest/globals';

import { i18n } from '../../lib/i18n';
import { wordsOf, type Day } from './words';

// The words of the canvas's boards Regular, PartWay, After, Slow, Offline, FirstDay and Rules.
const domains = [
  'science',
  'entertainment',
  'sports',
  'geography',
  'words-language',
  'arts-literature',
  'history',
  'science',
];
const marks = (score: string) => Array.from(score, (mark) => mark === '1');
const words = (day: Day) => wordsOf(day, i18n.t);
const holding =
  'Octo holds today’s eight questions: Science twice, Entertainment, Sports, Geography, Words & Language, Arts & Literature, History.';

describe('before the eight', () => {
  const before = {
    state: 'before',
    date: '2026-12-22',
    domains,
    type: 'regular',
    counted: false,
    offline: false,
  } as const;

  it('names the weekday and the share of players beaten yesterday', () => {
    const yesterday = { correctCount: 7, questionCount: 8, percentile: 72 };
    expect(words({ ...before, yesterday })).toEqual({
      headline: 'Eight for Tuesday',
      line: 'You beat 72% of players yesterday',
      play: 'Play today’s eight',
      octo: holding,
    });
  });

  it('gives yesterday’s score when there is no rank, or it is below half (ADR 0121)', () => {
    const yesterday = { correctCount: 6, questionCount: 8, percentile: null };
    const line = 'You got 6 of 8 yesterday';
    expect(words({ ...before, yesterday }).line).toBe(line);
    expect(words({ ...before, yesterday: { ...yesterday, percentile: 49 } }).line).toBe(line);
    expect(words({ ...before, yesterday: { ...yesterday, percentile: 50 } }).line).toBe(
      'You beat 50% of players yesterday',
    );
  });

  it('has no line when yesterday was not played', () => {
    expect(words(before).line).toBeUndefined();
  });

  it('urges nothing once the day counts (ADR 0137 decision 12)', () => {
    const yesterday = { correctCount: 7, questionCount: 8, percentile: 72 };
    expect(words({ ...before, yesterday, counted: true })).toMatchObject({
      headline: 'Eight for Tuesday',
      line: 'Today’s eight is next, if you want it',
      play: 'Play today’s eight',
    });
  });

  it('introduces the eight to a First day player, also when the day counts', () => {
    const first = { ...before, type: 'first_day' } as const;
    const play = 'Play your first eight';
    expect(words(first)).toMatchObject({
      headline: 'Meet today’s eight',
      line: 'Play it to start a streak',
      play,
    });
    expect(words({ ...first, counted: true })).toMatchObject({
      headline: 'Meet today’s eight',
      line: 'Same for everyone, under 3 minutes',
      play,
    });
  });

  it('says that the eight is on this phone when offline, also when the day counts', () => {
    expect(words({ ...before, offline: true, counted: true })).toMatchObject({
      headline: 'Eight for Tuesday',
      line: 'You’re offline. Today’s eight is on this phone',
      play: 'Play today’s eight',
    });
  });
});

describe('part way', () => {
  const part = (score: string) => words({ state: 'part', domains, marks: marks(score) });

  it('counts what is left and names the next subject', () => {
    expect(part('110')).toEqual({
      headline: 'Five to go',
      line: 'Two right so far. Geography is next',
      play: 'Continue at question 4',
      octo: 'Octo holds today’s eight. Questions 1 and 2 right, 3 wrong. Still to play: Geography, Words & Language, Arts & Literature, History, Science.',
    });
  });

  it('says one, none and all', () => {
    expect(part('0')).toMatchObject({
      headline: 'Seven to go',
      line: 'Entertainment is next',
      octo: expect.stringContaining('today’s eight. Question 1 wrong. Still to play:'),
    });
    expect(part('1011111')).toMatchObject({
      headline: 'One to go',
      line: 'Six right so far. Science is next',
      octo: expect.stringContaining('Questions 1, 3, 4, 5, 6 and 7 right, 2 wrong. Still'),
    });
    expect(part('1').line).toBe('One right so far. Entertainment is next');
  });
});

describe('after the eight', () => {
  const after = {
    state: 'after',
    domains,
    marks: marks('11011111'),
    percentile: 72,
    fresh: true,
    minutesLeft: 312,
  } as const;

  it('shows the score and the rank on the way back', () => {
    expect(words(after)).toEqual({
      headline: '7 of 8',
      headlineLabel: '7 of 8. See your answers',
      line: 'Better than 72% of players today',
      lineLabel: undefined,
      octo: 'Octo celebrates. Seven right, question 3 wrong.',
    });
  });

  it('counts down to the next eight later that day, or with no rank to be proud of', () => {
    const line = 'Next eight in 5 hr, 12 min';
    const lineLabel = 'Next eight in 5 hours, 12 minutes';
    expect(words({ ...after, fresh: false })).toMatchObject({
      headline: '7 of 8 today',
      headlineLabel: '7 of 8 today. See your answers',
      line,
      lineLabel,
    });
    expect(words({ ...after, percentile: null })).toMatchObject({ headline: '7 of 8', line });
    expect(words({ ...after, percentile: 49 }).line).toBe(line);
  });

  it('never counts down to 0 min in the last minute', () => {
    expect(words({ ...after, fresh: false, minutesLeft: 0 }).line).toBe(
      'Next eight in less than 1 min',
    );
  });

  it.each([
    ['11111111', 'Octo celebrates. All eight right.'],
    ['11011101', 'Octo celebrates. Six right, questions 3 and 7 wrong.'],
    ['00000000', 'Octo celebrates. No right answers this time.'],
  ])('names the score in Octo’s picture: %s', (score, octo) => {
    expect(words({ ...after, marks: marks(score) }).octo).toBe(octo);
  });
});

describe('with no eight to show', () => {
  const loading = { state: 'loading', date: '2026-12-22' } as const;
  const waits = 'Octo waits with empty arms.';
  const sorry = 'Octo looks sorry, with empty arms.';

  it.each([
    ['none', 'Octo is fetching your questions', 'Getting today’s eight'],
    ['loading', 'Loading…', 'Getting today’s eight'],
    ['slow', 'Still loading. You can wait or try again', 'Try again'],
  ] as const)('loads, stage %s', (slow, line, play) => {
    expect(words({ ...loading, slow })).toEqual({
      headline: 'Eight for Tuesday',
      line,
      play,
      octo: waits,
    });
  });

  it('says that today didn’t load', () => {
    expect(words({ state: 'failed', offline: false })).toEqual({
      headline: 'Today didn’t load',
      line: 'Something went wrong on our side',
      play: 'Try again',
      octo: sorry,
    });
  });

  it('says how to get the eight when offline with nothing kept', () => {
    expect(words({ state: 'failed', offline: true })).toEqual({
      headline: 'You’re offline',
      line: 'Connect to get today’s eight',
      play: 'Try again',
      octo: sorry,
    });
  });
});
