import { expect, it } from '@jest/globals';

import type { Day } from '../words';
import { octoOf } from './octo';

// The last one is newer than this build, which gives it Science's paper.
const domains = ['sports', 'science', 'science', 'unheard-of'];
const before: Day = {
  state: 'before',
  date: '2026-12-22',
  domains,
  type: 'regular',
  counted: false,
  offline: false,
};
const after: Day = {
  state: 'after',
  domains,
  marks: [true, false, true, true],
  percentile: 72,
  fresh: true,
  minutesLeft: 60,
};
const plain = { size: 0.76 };

// The canvas's boards Regular, PartWay, After, Slow, LoadError, Offline and FirstDay.
it('raises the first question, larger, and draws a second Science differently', () => {
  expect(octoOf(before)).toEqual({
    face: 'keen',
    pupils: [0, 0],
    raised: true,
    held: [
      { art: 'held-sports', size: 1.16 },
      { art: 'held-science', ...plain },
      { art: 'held-science-2', ...plain },
      { art: 'held-science-2', ...plain },
    ],
  });
});

it('greets a First day player, and is calm offline', () => {
  expect(octoOf({ ...before, type: 'first_day' }).face).toBe('hello');
  expect(octoOf({ ...before, offline: true }).face).toBe('ready');
});

it('has a face for each player type (ADR 0136)', () => {
  const face = (day: Partial<Extract<Day, { state: 'before' }>>) =>
    octoOf({ ...before, ...day }).face;
  expect(face({ type: 'building' })).toBe('ready');
  expect(face({ type: 'occasional' })).toBe('ready');
  expect(face({ type: 'returning', counted: true })).toBe('hello');
  // With the streak's news, or a day that counts, a Regular player's Octo is calm.
  expect(face({ atRisk: true })).toBe('ready');
  expect(face({ froze: true })).toBe('ready');
  expect(face({ counted: true })).toBe('ready');
  expect(face({ type: undefined })).toBe('keen');
});

it('wakes up for a Returning player, holding out the Daily 5', () => {
  expect(octoOf({ state: 'warm_up', interests: [] })).toEqual({
    face: 'wake',
    pupils: [0, 5],
    raised: true,
    held: [{ art: 'seabed-daily5', size: 1.16 }],
  });
});

it('celebrates a won challenge, smiles after a lost one and grins after a draw', () => {
  const back = (mine: number) => ({ challenge: { name: 'Maya', mine, theirs: 640 } });
  const later = { ...after, fresh: false, done: true };
  expect(octoOf({ ...later, ...back(790) })).toMatchObject({ face: 'done', pupils: undefined });
  expect(octoOf({ ...later, ...back(590) })).toMatchObject({ face: 'ready', pupils: [0, 0] });
  expect(octoOf({ ...later, ...back(640) })).toMatchObject({ face: 'hello', pupils: [0, 0] });
  expect(octoOf({ ...before, ...back(590) })).toMatchObject({ face: 'ready', raised: true });
});

it('sleeps when the day is done', () => {
  expect(octoOf({ ...after, fresh: false, done: true })).toMatchObject({
    face: 'all',
    pupils: undefined,
  });
});

it('shows each mark in an empty arm when the questions are not on the phone', () => {
  expect(octoOf({ ...after, domains: ['sports'], marks: [true, false, true] }).held).toEqual([
    { ...plain, mark: 'right' },
    { art: 'held-missed', size: 0.8 },
    { ...plain, mark: 'right' },
  ]);
});

it('marks what is answered and what is next, part way', () => {
  expect(octoOf({ state: 'part', domains, marks: [true, false] })).toEqual({
    face: 'part',
    pupils: [-4, 8],
    raised: false,
    held: [
      { art: 'held-sports', ...plain, mark: 'right' },
      { art: 'held-missed', size: 0.8 },
      { art: 'held-science-2', size: 1.16, mark: 'next' },
      { art: 'held-science-2', ...plain },
    ],
  });
});

it('celebrates on the way back, then smiles', () => {
  expect(octoOf(after)).toMatchObject({
    face: 'done',
    pupils: undefined,
    raised: false,
    held: [
      { art: 'held-sports', mark: 'right' },
      { art: 'held-missed' },
      { art: 'held-science-2', mark: 'right' },
      { art: 'held-science-2', mark: 'right' },
    ],
  });
  expect(octoOf({ ...after, fresh: false })).toMatchObject({ face: 'ready', pupils: [0, 0] });
  // Back from a challenge nobody knows the winner of yet (DS-14).
  expect(octoOf({ ...after, challengeWaits: true })).toMatchObject({ face: 'ready' });
});

it('holds nothing while it waits, and when today didn’t load', () => {
  const nothing = { raised: false, held: [] };
  expect(octoOf({ state: 'loading', date: '2026-12-22', slow: 'none' })).toEqual({
    face: 'wait',
    pupils: [0, -9],
    ...nothing,
  });
  expect(octoOf({ state: 'failed', offline: false })).toEqual({
    face: 'sorry',
    pupils: [0, 7],
    ...nothing,
  });
});
