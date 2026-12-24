import type { Progress } from '../areas/progress.ts';

// Progress in the states the fake server's scenarios need (spec §19.6). Levels follow ADR 0004:
// reaching level L takes 20 × L × (L − 1) / 2 XP, so 22 XP is level 2 and 4,812 XP is level 22.

/** The parsed form of `?timeZone=Asia/Kathmandu&utcOffsetMinutes=345`. */
export const progressQueryFixture = { timeZone: 'Asia/Kathmandu', utcOffsetMinutes: 345 };

/** A guest who has not played yet. */
export const newPlayerProgressFixture: Progress = {
  serverTime: '2026-11-21T12:09:58.004Z',
  asOfDate: '2026-11-21',
  xp: { total: 0, today: 0 },
  level: 1,
  streak: { current: 0, best: 0, freezesHeld: 0, status: 'inactive', lastCreditedDate: null },
  dailyGoal: { tier: 'regular', target: 50 },
};

/** The same player after a first Global Daily with six of eight right: 10 + 2 × 6 XP. */
export const firstDailyProgressFixture: Progress = {
  serverTime: '2026-11-21T12:13:23.371Z',
  asOfDate: '2026-11-21',
  xp: { total: 22, today: 22 },
  level: 2,
  streak: { current: 1, best: 1, freezesHeld: 0, status: 'lit', lastCreditedDate: '2026-11-21' },
  dailyGoal: { tier: 'regular', target: 50 },
};

/** The next day, after that player's Daily 5 (D5-02): a second day in a row. */
export const daily5ProgressFixture: Progress = {
  serverTime: '2026-11-22T02:41:54.120Z',
  asOfDate: '2026-11-22',
  xp: { total: 40, today: 18 },
  level: 2,
  streak: { current: 2, best: 2, freezesHeld: 0, status: 'lit', lastCreditedDate: '2026-11-22' },
  dailyGoal: { tier: 'regular', target: 50 },
};

/** A hundred days in a row, today's included, holding both freezes. */
export const hundredDayStreakProgressFixture: Progress = {
  serverTime: '2026-11-21T12:13:23.371Z',
  asOfDate: '2026-11-21',
  xp: { total: 4812, today: 44 },
  level: 22,
  streak: {
    current: 100,
    best: 100,
    freezesHeld: 2,
    status: 'lit',
    lastCreditedDate: '2026-11-21',
  },
  dailyGoal: { tier: 'serious', target: 100 },
};

/** Yesterday was missed and a freeze covered it; today is not played yet. */
export const frozenStreakProgressFixture: Progress = {
  serverTime: '2026-11-21T03:40:10.905Z',
  asOfDate: '2026-11-21',
  xp: { total: 610, today: 0 },
  level: 8,
  streak: {
    current: 12,
    best: 31,
    freezesHeld: 0,
    status: 'frozen',
    lastCreditedDate: '2026-11-19',
  },
  dailyGoal: { tier: 'casual', target: 20 },
};

/** Twelve days in a row, up to yesterday, with no freeze held: a Regular player before playing. */
export const regularProgressFixture: Progress = {
  serverTime: '2026-11-21T03:40:10.905Z',
  asOfDate: '2026-11-21',
  xp: { total: 610, today: 0 },
  level: 8,
  streak: {
    current: 12,
    best: 23,
    freezesHeld: 0,
    status: 'at_risk',
    lastCreditedDate: '2026-11-20',
  },
  dailyGoal: { tier: 'regular', target: 50 },
};

/** The same player with today's eight and a friend's challenge played. */
export const regularPlayedProgressFixture: Progress = {
  ...regularProgressFixture,
  serverTime: '2026-11-21T12:13:23.371Z',
  xp: { total: 658, today: 48 },
  streak: {
    ...regularProgressFixture.streak,
    current: 13,
    status: 'lit',
    lastCreditedDate: '2026-11-21',
  },
};

/** Two days in a row, up to yesterday; the third earns a freeze (STK-06). */
export const buildingProgressFixture: Progress = {
  serverTime: '2026-11-21T03:40:10.905Z',
  asOfDate: '2026-11-21',
  xp: { total: 44, today: 0 },
  level: 2,
  streak: {
    current: 2,
    best: 2,
    freezesHeld: 0,
    status: 'at_risk',
    lastCreditedDate: '2026-11-20',
  },
  dailyGoal: { tier: 'regular', target: 50 },
};

/** Plays now and then: the last streak ended when yesterday went by. */
export const occasionalProgressFixture: Progress = {
  serverTime: '2026-11-21T03:40:10.905Z',
  asOfDate: '2026-11-21',
  xp: { total: 310, today: 0 },
  level: 6,
  streak: {
    current: 0,
    best: 4,
    freezesHeld: 0,
    status: 'inactive',
    lastCreditedDate: '2026-11-19',
  },
  dailyGoal: { tier: 'regular', target: 50 },
};

/** Back after two months, with a best streak of 23 days to show. */
export const returningProgressFixture: Progress = {
  serverTime: '2026-11-21T03:40:10.905Z',
  asOfDate: '2026-11-21',
  xp: { total: 980, today: 0 },
  level: 10,
  streak: {
    current: 0,
    best: 23,
    freezesHeld: 0,
    status: 'inactive',
    lastCreditedDate: '2026-09-18',
  },
  dailyGoal: { tier: 'regular', target: 50 },
};
