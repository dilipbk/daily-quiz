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
