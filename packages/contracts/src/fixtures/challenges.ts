import type { Challenge, ChallengePage } from '../areas/challenges.ts';

// One challenge in each ChallengeCard state (spec §12.9), with the designs' copy, seen by a player on 21 November 2026 at noon UTC.

const famousFirsts = {
  id: 'quiz-famous-firsts',
  title: 'Famous firsts',
  domain: 'history',
  questionCount: 5,
};
const worldCapitals = {
  id: 'quiz-world-capitals',
  title: 'World capitals',
  domain: 'geography',
  questionCount: 8,
};
const solarSystem = {
  id: 'quiz-solar-system',
  title: 'The Solar System',
  domain: 'science',
  questionCount: 8,
};

export const challengeFixtures = {
  /** "Sam challenged you. History, 5 questions, ends in 2 days." */
  yourTurn: {
    code: 'K7Q4MX',
    state: 'your_turn',
    sentByMe: false,
    opponent: { username: 'Sam' },
    quiz: famousFirsts,
    expiresAt: '2026-11-23T18:00:00.000Z',
    theirs: { points: 640, correctCount: 4 },
  },
  /** §9.1 item 2: started and left, with Continue until it expires (PLAY-07). */
  inProgress: {
    code: 'P2W8RT',
    state: 'in_progress',
    sentByMe: false,
    opponent: { username: 'Amira' },
    quiz: worldCapitals,
    expiresAt: '2026-11-22T08:00:00.000Z',
    theirs: { points: 905, correctCount: 6 },
  },
  /** "Waiting for someone to accept. You got 6 of 8. Ends in 3 days." (ADR 0117) */
  waitingForAnyone: {
    code: 'D5N3HB',
    state: 'waiting',
    sentByMe: true,
    opponent: null,
    quiz: worldCapitals,
    expiresAt: '2026-11-24T14:00:00.000Z',
    mine: { points: 860, correctCount: 6 },
  },
  /** "Waiting for Kenji": accepted, not played yet. */
  waitingForOpponent: {
    code: 'F9J6LC',
    state: 'waiting',
    sentByMe: true,
    opponent: { username: 'Kenji' },
    quiz: solarSystem,
    expiresAt: '2026-11-24T09:00:00.000Z',
    mine: { points: 910, correctCount: 6 },
  },
  won: {
    code: 'A3B7C9',
    state: 'won',
    sentByMe: true,
    opponent: { username: 'Amira' },
    quiz: worldCapitals,
    expiresAt: '2026-11-20T15:00:00.000Z',
    mine: { points: 1020, correctCount: 7 },
    theirs: { points: 860, correctCount: 6 },
  },
  /** "Kenji won. Kenji: 1,110 points. You: 1,020." */
  lost: {
    code: 'G4H8K2',
    state: 'lost',
    sentByMe: false,
    opponent: { username: 'Kenji' },
    quiz: solarSystem,
    expiresAt: '2026-11-19T11:00:00.000Z',
    mine: { points: 1020, correctCount: 6 },
    theirs: { points: 1110, correctCount: 7 },
  },
  /** Equal points is a draw; time breaks no tie (ADR 0117). */
  draw: {
    code: 'M6T2V5',
    state: 'draw',
    sentByMe: false,
    opponent: { username: 'Kenji' },
    quiz: solarSystem,
    expiresAt: '2026-11-18T20:00:00.000Z',
    mine: { points: 940, correctCount: 6 },
    theirs: { points: 940, correctCount: 6 },
  },
  /** "Sam's challenge ended. It ended before you played it." */
  expiredUnplayed: {
    code: 'R8S3W7',
    state: 'expired',
    sentByMe: false,
    opponent: { username: 'Sam' },
    quiz: famousFirsts,
    expiresAt: '2026-11-17T13:00:00.000Z',
  },
  /** "No one accepted. Your challenge has ended." */
  expiredUnaccepted: {
    code: 'X2Y5Z8',
    state: 'expired',
    sentByMe: true,
    opponent: null,
    quiz: solarSystem,
    expiresAt: '2026-11-16T07:00:00.000Z',
  },
} as const satisfies Record<string, Challenge>;

export const challengesQueryFixture = { status: 'to_play', limit: 20 } as const;

/** Today's "Your turn": the two challenges waiting on the player. */
export const toPlayChallengePageFixture: ChallengePage = {
  items: [challengeFixtures.inProgress, challengeFixtures.yourTurn],
  nextCursor: null,
};

export const waitingChallengePageFixture: ChallengePage = {
  items: [challengeFixtures.waitingForOpponent, challengeFixtures.waitingForAnyone],
  nextCursor: null,
};

/** Compete's history, latest first. */
export const finishedChallengePageFixture: ChallengePage = {
  items: [
    challengeFixtures.won,
    challengeFixtures.lost,
    challengeFixtures.draw,
    challengeFixtures.expiredUnplayed,
    challengeFixtures.expiredUnaccepted,
  ],
  nextCursor: null,
};

export const emptyChallengePageFixture: ChallengePage = { items: [], nextCursor: null };
