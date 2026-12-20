import * as z from 'zod';
import { defineEndpoint } from '../endpoint.ts';
import {
  appVersionSchema,
  idSchema,
  isoTimestampSchema,
  localeSchema,
  platformSchema,
  slugSchema,
  timeZoneSchema,
} from '../primitives.ts';
import { dailyGoalTierSchema } from '../rules.ts';

// Identity (spec §19.3, roadmap §4.3). Most players never sign in, so the guest account is the
// account. The API serves these shapes as written (ADR 0106); sign-in, linking and deletion
// arrive with their own tickets.

/**
 * A device's credential. The device makes both values once, at first launch, and keeps them in
 * its secure store. `deviceId` names the device and is no secret; `deviceSecret` is 256 bits or
 * more from a secure random source, written in base64url.
 */
export const guestRequestSchema = z.strictObject({
  deviceId: idSchema,
  deviceSecret: z.string().regex(/^[A-Za-z0-9_-]{43,128}$/),
});

/** A server-side session. The app keeps the token in its secure store and sends it as a bearer. */
const sessionTokenSchema = z.object({
  token: z.string().min(16).max(512),
  expiresAt: isoTimestampSchema,
});

export const guestResponseSchema = z.object({
  /** Our own id for the player. All game data is keyed to it, never to the auth library's id. */
  playerId: idSchema,
  /** Whether this call created the player, or found the one this device already has. */
  isNew: z.boolean(),
  session: sessionTokenSchema,
  serverTime: isoTimestampSchema,
});

export const playerSchema = z.object({
  playerId: idSchema,
  /** `guest` until the player links Apple, Google or an email address. */
  kind: z.enum(['guest', 'registered']),
  dailyGoal: dailyGoalTierSchema,
  createdAt: isoTimestampSchema,
});

export const updatePlayerSchema = z.strictObject({
  dailyGoal: dailyGoalTierSchema,
});

export const deviceParamsSchema = z.strictObject({ deviceId: idSchema });

/** What a device tells the server about itself, sent whole each time something changes. */
export const deviceSchema = z.strictObject({
  platform: platformSchema,
  appVersion: appVersionSchema,
  /** The app's language. */
  locale: localeSchema,
  timeZone: timeZoneSchema,
  /** `null` until the player has allowed notifications (NTF-01). */
  pushToken: z.string().min(1).max(4096).nullable(),
});

// The profile: what other players may see of this player (spec §19.5). It sits beside `Player`
// because BE-17 serves it (ADR 0131).

/** ONB-07. The rule DS-05 board 11 proposes, for BE-17 to confirm with the filter (ADR 0062). */
export const usernameSchema = z.string().regex(/^[A-Za-z0-9_]{3,20}$/);

/** PRF-05's basic avatar: one option for each part of DS-05 board 12. DS-12 names the options. */
export const avatarSchema = z.strictObject({
  skinTone: slugSchema,
  hair: slugSchema,
  hairColour: slugSchema,
  face: slugSchema,
  glasses: slugSchema,
});

export const profileSchema = z.object({
  /** Generated when the player is made (ONB-07), until the player chooses another. */
  username: usernameSchema,
  /** `false` while the name is the generated one: Today's username card shows only then (DS-04 1.3). */
  usernameChosen: z.boolean(),
  /** `null` until the player saves one; the app shows initials. */
  avatar: avatarSchema.nullable(),
});

/**
 * Saving a username marks it chosen, so saving the generated name again is how "Keep this name"
 * dismisses Today's card on every device. A name can be taken between its check and its save. The
 * player's own name is never taken, so a retry after a lost answer succeeds.
 */
export const updateProfileSchema = z
  .strictObject({ username: usernameSchema.optional(), avatar: avatarSchema.optional() })
  .refine((update) => update.username !== undefined || update.avatar !== undefined, {
    error: 'An update changes the username, the avatar or both.',
  });

export const usernameQuerySchema = z.strictObject({ username: usernameSchema });

/** DS-05 board 11: free, taken (with names that are free), or refused by the filter (ADR 0062). */
export const usernameCheckSchema = z.discriminatedUnion('result', [
  z.object({ result: z.literal('available') }),
  z.object({ result: z.literal('taken'), suggestions: z.array(usernameSchema).max(3) }),
  z.object({ result: z.literal('not_allowed') }),
]);

export type GuestRequest = z.infer<typeof guestRequestSchema>;
export type GuestResponse = z.infer<typeof guestResponseSchema>;
export type Player = z.infer<typeof playerSchema>;
export type UpdatePlayer = z.infer<typeof updatePlayerSchema>;
export type Device = z.infer<typeof deviceSchema>;
export type Avatar = z.infer<typeof avatarSchema>;
export type Profile = z.infer<typeof profileSchema>;
export type UpdateProfile = z.infer<typeof updateProfileSchema>;
export type UsernameCheck = z.infer<typeof usernameCheckSchema>;

/**
 * Get-or-create. The first call with a credential creates the guest player; any later call with
 * the same credential finds that player and starts a new session, so an expired session never
 * orphans a streak, and a retry after a lost response makes no second player. A known device id
 * with another secret is refused.
 */
export const authGuest = defineEndpoint({
  id: 'auth.guest',
  area: 'identity',
  method: 'POST',
  path: '/auth/guest',
  access: 'public',
  summary: 'Create the guest player for a device, or start a new session for it.',
  params: null,
  query: null,
  body: guestRequestSchema,
  idempotencyKey: false,
  caching: 'none',
  success: { status: 200, body: guestResponseSchema },
  errors: ['device_credential_invalid'],
});

export const getMe = defineEndpoint({
  id: 'me.get',
  area: 'identity',
  method: 'GET',
  path: '/me',
  access: 'player',
  summary: 'The signed-in player.',
  params: null,
  query: null,
  body: null,
  idempotencyKey: false,
  caching: 'none',
  success: { status: 200, body: playerSchema },
  errors: [],
});

export const updateMe = defineEndpoint({
  id: 'me.update',
  area: 'identity',
  method: 'PATCH',
  path: '/me',
  access: 'player',
  summary: "Change the player's daily goal.",
  params: null,
  query: null,
  body: updatePlayerSchema,
  idempotencyKey: false,
  caching: 'none',
  success: { status: 200, body: playerSchema },
  errors: [],
});

export const putDevice = defineEndpoint({
  id: 'devices.put',
  area: 'identity',
  method: 'PUT',
  path: '/devices/:deviceId',
  access: 'player',
  summary: 'Register this device, or replace what the server knows about it.',
  params: deviceParamsSchema,
  query: null,
  body: deviceSchema,
  idempotencyKey: false,
  caching: 'none',
  success: { status: 204, body: null },
  errors: ['forbidden'],
});

export const getProfile = defineEndpoint({
  id: 'profile.get',
  area: 'identity',
  method: 'GET',
  path: '/me/profile',
  access: 'player',
  summary: "The player's username and avatar.",
  params: null,
  query: null,
  body: null,
  idempotencyKey: false,
  caching: 'none',
  success: { status: 200, body: profileSchema },
  errors: [],
});

export const updateProfile = defineEndpoint({
  id: 'profile.update',
  area: 'identity',
  method: 'PATCH',
  path: '/me/profile',
  access: 'player',
  summary: "Change the player's username, avatar or both.",
  params: null,
  query: null,
  body: updateProfileSchema,
  idempotencyKey: false,
  caching: 'none',
  success: { status: 200, body: profileSchema },
  errors: ['username_taken', 'username_not_allowed'],
});

export const checkUsername = defineEndpoint({
  id: 'usernames.check',
  area: 'identity',
  method: 'GET',
  path: '/usernames/check',
  access: 'player',
  summary: 'Whether a username is free and allowed, with free ones to try when it is taken.',
  params: null,
  query: usernameQuerySchema,
  body: null,
  idempotencyKey: false,
  caching: 'none',
  success: { status: 200, body: usernameCheckSchema },
  errors: [],
});
