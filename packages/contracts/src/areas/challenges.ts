import * as z from 'zod';
import { defineEndpoint } from '../endpoint.ts';
import { countSchema, isoTimestampSchema, pageOf, pageQueryShape } from '../primitives.ts';
import { quizSchema } from './content.ts';
import { usernameSchema } from './identity.ts';

// Async challenges as the player's lists show them (CHL-01, CHL-03, ADR 0117): Today's "Your
// turn" and Compete. Each is in one of spec §12.9's ChallengeCard states, from this player's side.

/** CHL-01: what a link carries and a player types. */
export const challengeCodeSchema = z.string().regex(/^[A-Z0-9]{6}$/);

const challengeScoreSchema = z.object({ points: countSchema, correctCount: countSchema });

/** Opponents show initials, never an avatar, so a username is all a card needs. */
const opponentSchema = z.object({ username: usernameSchema });

const challengeShape = {
  code: challengeCodeSchema,
  quiz: quizSchema.pick({ id: true, title: true, domain: true, questionCount: true }),
  /** 72 hours after it was sent (CHL-03). One started before then resumes until then (PLAY-07). */
  expiresAt: isoTimestampSchema,
};

/** Whether this player sent it: Rematch or Challenge back (CHL-05), and which expired card. */
const sentBy = { other: z.literal(false), me: z.literal(true), either: z.boolean() };

export const challengeSchema = z.discriminatedUnion('state', [
  z.object({
    ...challengeShape,
    state: z.literal('your_turn'),
    sentByMe: sentBy.other,
    opponent: opponentSchema,
    /** The score to beat: whoever sent it has played it (CHL-01). */
    theirs: challengeScoreSchema,
  }),
  /**
   * Accepted and started, not completed. The server learns nothing more until the completion
   * (Tier B), so how far the player got comes from the session saved on the device.
   */
  z.object({
    ...challengeShape,
    state: z.literal('in_progress'),
    sentByMe: sentBy.other,
    opponent: opponentSchema,
    theirs: challengeScoreSchema,
  }),
  /** Played by this player; `opponent` is `null` until someone accepts (ADR 0117). */
  z.object({
    ...challengeShape,
    state: z.literal('waiting'),
    sentByMe: sentBy.me,
    opponent: opponentSchema.nullable(),
    mine: challengeScoreSchema,
  }),
  z.object({
    ...challengeShape,
    state: z.enum(['won', 'lost', 'draw']),
    sentByMe: sentBy.either,
    opponent: opponentSchema,
    mine: challengeScoreSchema,
    theirs: challengeScoreSchema,
  }),
  /** It ended unplayed: no one accepted, or the one who did never finished, or a block ended it. */
  z.object({
    ...challengeShape,
    state: z.literal('expired'),
    sentByMe: sentBy.either,
    opponent: opponentSchema.nullable(),
  }),
]);

/**
 * Which list: waiting on this player (`your_turn`, `in_progress`: Today's "Your turn"), waiting on
 * someone else (`waiting`), or over (`won`, `lost`, `draw`, `expired`). Soonest `expiresAt` first,
 * the finished ones latest `expiresAt` first.
 */
export const challengesQuerySchema = z.strictObject({
  status: z.enum(['to_play', 'waiting', 'finished']),
  ...pageQueryShape,
});

export const challengePageSchema = pageOf(challengeSchema);

export type Challenge = z.infer<typeof challengeSchema>;
export type ChallengePage = z.infer<typeof challengePageSchema>;
export type ChallengeStatus = z.infer<typeof challengesQuerySchema>['status'];

export const listChallenges = defineEndpoint({
  id: 'challenges.list',
  area: 'challenges',
  method: 'GET',
  path: '/challenges',
  access: 'player',
  summary: "The player's challenges with one status, a page at a time.",
  params: null,
  query: challengesQuerySchema,
  body: null,
  idempotencyKey: false,
  caching: 'none',
  success: { status: 200, body: challengePageSchema },
  errors: [],
});
