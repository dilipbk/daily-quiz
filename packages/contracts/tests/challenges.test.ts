import { describe, expect, it } from 'vitest';
import {
  challengeCodeSchema,
  challengeSchema,
  challengesQuerySchema,
  listChallenges,
} from '../src/areas/challenges.ts';
import { challengeFixtures } from '../src/fixtures/challenges.ts';
import { accepts, withValue, without } from './support.ts';

// Challenges as Today's "Your turn" and Compete list them (CHL-01, CHL-03, ADR 0117), in the
// states of spec §12.9's ChallengeCard.

const { yourTurn, inProgress, waitingForAnyone, won, expiredUnaccepted } = challengeFixtures;

describe('GET /challenges', () => {
  it('CHL-03: lists one status at a time, a page at a time, for a player session', () => {
    expect(listChallenges).toMatchObject({ method: 'GET', path: '/challenges', access: 'player' });
    expect(accepts(challengesQuerySchema, { status: 'to_play' })).toBe(true);
    expect(accepts(challengesQuerySchema, { status: 'finished', cursor: 'c2', limit: '20' })).toBe(
      true,
    );
    expect(accepts(challengesQuerySchema, {})).toBe(false);
    expect(accepts(challengesQuerySchema, { status: 'your_turn' })).toBe(false);
  });

  it('CHL-01: a code is six capital letters or digits', () => {
    expect(accepts(challengeCodeSchema, 'K7Q4MX')).toBe(true);
    expect(accepts(challengeCodeSchema, 'k7q4mx')).toBe(false);
    expect(accepts(challengeCodeSchema, 'K7Q4M')).toBe(false);
  });
});

describe('a challenge (§12.9 ChallengeCard)', () => {
  it('every state the card draws has a fixture that parses', () => {
    const states = Object.values(challengeFixtures).map((challenge) => challenge.state);
    expect(new Set(states)).toEqual(
      new Set(['your_turn', 'in_progress', 'waiting', 'won', 'lost', 'draw', 'expired']),
    );
    for (const challenge of Object.values(challengeFixtures)) {
      expect(challengeSchema.parse(challenge)).toEqual(challenge);
    }
  });

  it('CHL-01: a finished one carries both scores, a waiting one only the player’s', () => {
    expect(accepts(challengeSchema, without(won, 'theirs'))).toBe(false);
    expect(accepts(challengeSchema, without(waitingForAnyone, 'mine'))).toBe(false);
  });

  it('CHL-03: one still to play carries the points to beat', () => {
    for (const challenge of [yourTurn, inProgress]) {
      expect(challenge.theirs.points, challenge.state).toBeGreaterThan(0);
      expect(accepts(challengeSchema, without(challenge, 'theirs')), challenge.state).toBe(false);
    }
  });

  it('a challenge waiting on this player, or finished, always has an opponent', () => {
    for (const challenge of [yourTurn, won]) {
      expect(
        accepts(challengeSchema, withValue(challenge, 'opponent', null)),
        challenge.state,
      ).toBe(false);
    }
  });

  it('CHL-05: one waiting on this player was sent by the other; one waiting on the other, by this player', () => {
    expect(accepts(challengeSchema, withValue(yourTurn, 'sentByMe', true))).toBe(false);
    expect(accepts(challengeSchema, withValue(waitingForAnyone, 'sentByMe', false))).toBe(false);
  });

  it('ADR 0117: no opponent until someone accepts', () => {
    expect(waitingForAnyone.opponent).toBeNull();
    expect(expiredUnaccepted.opponent).toBeNull();
    expect(accepts(challengeSchema, withValue(yourTurn, 'opponent', { username: 'S' }))).toBe(
      false,
    );
  });
});
