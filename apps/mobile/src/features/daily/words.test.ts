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

describe('the player types before the eight (ADR 0136, boards Building to Returning and Rules)', () => {
  const before = {
    state: 'before',
    date: '2026-12-22',
    domains,
    type: 'building',
    counted: false,
    offline: false,
    streak: 2,
  } as const;
  const yesterday = { correctCount: 6, questionCount: 8, percentile: null };
  const next = 'Today’s eight is next, if you want it';

  it('names a Building player’s next day, and the first freeze it earns', () => {
    expect(words({ ...before, earnsFirstFreeze: true })).toMatchObject({
      headline: 'Make it three days',
      line: 'Play today to earn your first streak freeze',
      play: 'Play today’s eight',
    });
    expect(words({ ...before, streak: 1, yesterday })).toMatchObject({
      headline: 'Make it two days',
      line: 'You got 6 of 8 yesterday',
    });
    expect(words({ ...before, counted: true, streak: 3 })).toMatchObject({
      headline: 'Eight for Tuesday',
      line: next,
    });
  });

  it('tells an Occasional player when the eight starts with one of their topics', () => {
    const occasional = { ...before, type: 'occasional', streak: 0 } as const;
    expect(words({ ...occasional, interests: ['history', 'science'] })).toMatchObject({
      headline: 'Eight for Tuesday',
      line: 'Starts with Science, one of your topics',
    });
    expect(words({ ...occasional, interests: ['history'] }).line).toBeUndefined();
    expect(words({ ...occasional, interests: ['science'], counted: true }).line).toBe(next);
  });

  it('greets a Returning player with the Daily 5, then offers the eight', () => {
    expect(words({ state: 'warm_up', interests: ['history'] })).toEqual({
      headline: 'There you are',
      line: 'Warm up with five from your topics',
      octo: 'Octo wakes up, holding your Daily 5.',
    });
    // Without topics the five are a mix.
    expect(words({ state: 'warm_up', interests: [] }).line).toBeUndefined();
    const returning = { ...before, type: 'returning', streak: 1 } as const;
    expect(words({ ...returning, counted: true })).toMatchObject({
      headline: 'Warmed up',
      line: next,
      play: 'Play today’s eight',
    });
    expect(words({ ...returning, streak: 0 }).headline).toBe('There you are');
  });
});

describe('the streak’s news (STK-04, STK-06, board Streaks)', () => {
  const before = {
    state: 'before',
    date: '2026-12-22',
    domains,
    type: 'regular',
    counted: false,
    offline: false,
    streak: 12,
    yesterday: { correctCount: 7, questionCount: 8, percentile: 72 },
  } as const;

  it('says how to save a streak at risk, but keeps a Building player’s own words', () => {
    expect(words({ ...before, atRisk: true })).toMatchObject({
      headline: 'Eight for Tuesday',
      line: 'Play before midnight to make it 13 days',
    });
    expect(
      words({ ...before, type: 'building', streak: 2, atRisk: true, earnsFirstFreeze: true }),
    ).toMatchObject({
      headline: 'Make it three days',
      line: 'Play today to earn your first streak freeze',
    });
  });

  it('says first that a freeze covered yesterday, also once the day counts', () => {
    const line = 'A freeze covered yesterday';
    expect(words({ ...before, froze: true }).line).toBe(line);
    expect(words({ ...before, froze: true, counted: true, streak: 13 }).line).toBe(line);
  });

  it.each([
    [3, 'Three-day streak. First freeze earned'],
    [7, 'Seven-day streak. New badge earned'],
    [30, '30-day streak. New badge earned'],
  ])('names a milestone of %i days on the return that reached it', (milestone, line) => {
    expect(words({ ...before, counted: true, streak: milestone, milestone }).line).toBe(line);
    const after = { state: 'after', domains, marks: marks('11011111'), minutesLeft: 312 } as const;
    expect(words({ ...after, percentile: 72, fresh: true, milestone })).toMatchObject({
      headline: '7 of 8',
      line,
    });
  });
});

describe('back from a friend’s challenge (ADR 0137 decision 8, DS-14)', () => {
  const after = {
    state: 'after',
    domains,
    marks: marks('11011111'),
    percentile: 72,
    fresh: false,
    minutesLeft: 312,
  } as const;
  const before = {
    state: 'before',
    date: '2026-12-22',
    domains,
    type: 'regular',
    counted: true,
    offline: false,
    streak: 13,
  } as const;
  const won = { name: 'Maya', mine: 790, theirs: 640, next: 'daily_5' } as const;
  const lost = { name: 'Maya', mine: 590, theirs: 640, next: 'daily_5' } as const;
  const drawn = { name: 'Maya', mine: 640, theirs: 640, next: 'daily_5' } as const;
  const score = 'In today’s eight: seven right, question 3 wrong.';

  it.each([
    [won, 'You beat Maya', '790 points to 640', 'celebrates'],
    [lost, 'Maya won', '640 points to 590', 'smiles'],
    [drawn, 'A draw with Maya', '640 points each', 'grins'],
  ])('says who won, the winner’s points first: %j', (challenge, headline, points, mood) => {
    expect(words({ ...after, challenge })).toMatchObject({
      headline,
      headlineLabel: `${headline}. See how you both did`,
      line: `${points}. Your Daily 5 is next`,
      lineLabel: undefined,
      said: points,
      octo: `Octo ${mood}. ${score}`,
    });
  });

  it('says what is next only for the Daily 5 and today’s eight', () => {
    expect(words({ ...after, challenge: { ...lost, next: undefined } }).line).toBe(
      '640 points to 590',
    );
    expect(words({ ...before, challenge: { ...lost, next: 'global_daily' } })).toMatchObject({
      headline: 'Maya won',
      line: '640 points to 590. Today’s eight is next',
      play: 'Play today’s eight',
      octo: holding.replace('Octo holds', 'Octo smiles, holding'),
    });
  });

  it('waits for a result that hasn’t synced, with the day’s own headline and a calm Octo', () => {
    const line = 'Who won shows when your result syncs';
    const waits = { challengeWaits: true, corrected: 11 } as const;
    const back = words({ ...after, ...waits, fresh: true });
    expect(back).toMatchObject({
      headline: '7 of 8',
      line,
      octo: 'Octo smiles. Seven right, question 3 wrong.',
    });
    expect(back.tells).toBeUndefined();
    expect(words({ ...before, ...waits, offline: true })).toMatchObject({
      headline: 'Eight for Tuesday',
      line,
    });
    // It has a button to explain.
    expect(words({ ...after, ...waits, sync: 'failed' }).tells).toBe('sync');
  });

  it('comes before the news of a corrected streak (ADR 0137 decision 8)', () => {
    expect(words({ ...after, challenge: lost, corrected: 11 })).toMatchObject({
      headline: 'Maya won',
      tells: 'challenge',
    });
  });

  it('counts one point and none', () => {
    const challenge = { name: 'Maya', mine: 1, theirs: 0 };
    expect(words({ ...after, challenge }).line).toBe('1 point to 0');
    expect(words({ ...after, challenge: { ...challenge, mine: 0 } }).line).toBe('0 points each');
    expect(words({ ...after, challenge: { ...challenge, mine: 1040 } }).line).toBe(
      '1,040 points to 0',
    );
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
      tells: 'rank',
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

  it('has Octo smile later that day, as it is drawn', () => {
    expect(words({ ...after, fresh: false }).octo).toBe(
      'Octo smiles. Seven right, question 3 wrong.',
    );
  });

  it('says when the day is done, and Octo sleeps', () => {
    const done = { ...after, fresh: false, done: true } as const;
    expect(words(done)).toMatchObject({
      headline: 'That’s today done',
      headlineLabel: 'That’s today done. See your answers',
      line: 'Next eight in 5 hr, 12 min',
      octo: 'Octo sleeps, still holding the seven right answers.',
    });
    expect(words({ ...done, marks: marks('01000000') }).octo).toBe(
      'Octo sleeps, still holding the one right answer.',
    );
    expect(words({ ...done, marks: marks('00000000') }).octo).toBe('Octo sleeps.');
    // On the way back from the eight the score comes first.
    expect(words({ ...done, fresh: true }).headline).toBe('7 of 8');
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

describe('a streak the server corrected (STK-02, board Streaks)', () => {
  const news = {
    line: 'Your streak is 11 days. It was updated when your last result synced',
    tells: 'streak',
  };
  const before = {
    state: 'before',
    date: '2026-12-22',
    domains,
    type: 'regular',
    counted: true,
    corrected: 11,
    offline: false,
  } as const;

  it('comes before a freeze and the reasons to play', () => {
    expect(words({ ...before, froze: true })).toMatchObject({
      headline: 'Eight for Tuesday',
      ...news,
    });
    expect(words({ ...before, corrected: 1 }).line).toBe(
      'Your streak is 1 day. It was updated when your last result synced',
    );
    expect(words({ state: 'warm_up', interests: [], corrected: 11 })).toMatchObject(news);
  });

  it('waits while Today has more pressing words', () => {
    expect(words({ ...before, offline: true }).tells).toBeUndefined();
    const after = { state: 'after', domains, marks: marks('11011111'), minutesLeft: 312 } as const;
    const synced = { ...after, percentile: 72, fresh: true, corrected: 11 } as const;
    expect(words(synced)).toMatchObject({ headline: '7 of 8', ...news });
    expect(words({ ...synced, sync: 'failed' }).tells).toBe('sync');
  });
});

describe('a result on its way (RES-05, OFF-03, board Offline)', () => {
  const after = {
    state: 'after',
    domains,
    marks: marks('11011111'),
    percentile: undefined,
    fresh: true,
    minutesLeft: 312,
  } as const;

  it.each([
    ['offline', 'Saved on this phone. Your rank comes when you’re online'],
    ['waiting', 'Your rank shows when this result syncs'],
    ['failed', 'Your result hasn’t synced yet'],
  ] as const)('%s: says where it is, on each visit', (sync, line) => {
    expect(words({ ...after, sync })).toMatchObject({ headline: '7 of 8', line, tells: 'sync' });
    expect(words({ ...after, sync, fresh: false })).toMatchObject({
      headline: '7 of 8 today',
      line,
    });
  });

  it('gives the rank once it comes, also after the player has left the score', () => {
    const late = { ...after, fresh: false, percentile: 72 } as const;
    const line = 'Better than 72% of players today';
    expect(words({ ...late, rankIsNew: true })).toMatchObject({
      headline: '7 of 8 today',
      line,
      tells: 'rank',
    });
    expect(words(late).line).toBe('Next eight in 5 hr, 12 min');
  });
});
