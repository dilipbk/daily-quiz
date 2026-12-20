import { describe, expect, it } from 'vitest';
import {
  authGuest,
  avatarSchema,
  checkUsername,
  deviceSchema,
  getMe,
  getProfile,
  guestRequestSchema,
  guestResponseSchema,
  playerSchema,
  profileSchema,
  putDevice,
  updateMe,
  updatePlayerSchema,
  updateProfile,
  updateProfileSchema,
  usernameCheckSchema,
  usernameQuerySchema,
  usernameSchema,
} from '../src/areas/identity.ts';
import {
  avatarFixture,
  deviceFixture,
  guestRequestFixture,
  guestResponseFixture,
  newPlayerProfileFixture,
  playerFixture,
} from '../src/fixtures/identity.ts';
import { accepts, withValue, without } from './support.ts';

// Guest identity (roadmap §4.3, ONB-02): the guest account is the account, and a device-held
// secret can start a new session at any time. Provisional until BE-03 (ADR 0024).

describe('POST /auth/guest', () => {
  it('is public, and takes the device credential', () => {
    expect(authGuest).toMatchObject({ method: 'POST', path: '/auth/guest', access: 'public' });
    expect(authGuest.body).toBe(guestRequestSchema);
    expect(authGuest.errors).toEqual(['device_credential_invalid']);
    expect(guestRequestSchema.parse(guestRequestFixture)).toEqual(guestRequestFixture);
  });

  it('a device secret shorter than 43 characters is refused', () => {
    const secretOf = (length: number) =>
      withValue(guestRequestFixture, 'deviceSecret', 'a'.repeat(length));

    expect(accepts(guestRequestSchema, secretOf(43))).toBe(true);
    expect(accepts(guestRequestSchema, secretOf(42))).toBe(false);
    expect(accepts(guestRequestSchema, secretOf(129))).toBe(false);
    expect(accepts(guestRequestSchema, withValue(guestRequestFixture, 'deviceSecret', ''))).toBe(
      false,
    );
  });

  it('a guest request refuses an extra field and needs both values', () => {
    expect(accepts(guestRequestSchema, { ...guestRequestFixture, playerId: 'player-0002' })).toBe(
      false,
    );
    expect(accepts(guestRequestSchema, without(guestRequestFixture, 'deviceId'))).toBe(false);
    expect(accepts(guestRequestSchema, without(guestRequestFixture, 'deviceSecret'))).toBe(false);
  });

  it('the response names our player id, a session and server time', () => {
    expect(guestResponseSchema.parse(guestResponseFixture)).toEqual(guestResponseFixture);
    for (const field of ['playerId', 'session', 'serverTime', 'isNew']) {
      expect(accepts(guestResponseSchema, without(guestResponseFixture, field)), field).toBe(false);
    }
  });

  it('the response never echoes the secret back', () => {
    const echoed = { ...guestResponseFixture, deviceSecret: guestRequestFixture.deviceSecret };

    expect(guestResponseSchema.parse(echoed)).toEqual(guestResponseFixture);
  });
});

describe('/me', () => {
  it('reading and changing the player need a player session', () => {
    expect(getMe).toMatchObject({ method: 'GET', path: '/me', access: 'player' });
    expect(updateMe).toMatchObject({ method: 'PATCH', path: '/me', access: 'player' });
    expect(playerSchema.parse(playerFixture)).toEqual(playerFixture);
  });

  it('a daily goal is one of the three tiers', () => {
    expect(accepts(updatePlayerSchema, { dailyGoal: 'casual' })).toBe(true);
    expect(accepts(updatePlayerSchema, { dailyGoal: 'heroic' })).toBe(false);
    expect(accepts(updatePlayerSchema, {})).toBe(false);
    expect(accepts(updatePlayerSchema, { dailyGoal: 'casual', kind: 'registered' })).toBe(false);
  });
});

describe('PUT /devices/:deviceId', () => {
  it('answers with no body', () => {
    expect(putDevice).toMatchObject({
      method: 'PUT',
      path: '/devices/:deviceId',
      access: 'player',
    });
    expect(putDevice.success).toEqual({ status: 204, body: null });
  });

  it('a device says its platform, version, language, zone and push token', () => {
    expect(deviceSchema.parse(deviceFixture)).toEqual(deviceFixture);
    expect(accepts(deviceSchema, { ...deviceFixture, pushToken: 'ExponentPushToken[abc]' })).toBe(
      true,
    );

    expect(accepts(deviceSchema, without(deviceFixture, 'pushToken'))).toBe(false);
    expect(accepts(deviceSchema, { ...deviceFixture, platform: 'windows' })).toBe(false);
    expect(accepts(deviceSchema, { ...deviceFixture, appVersion: '1.0' })).toBe(false);
    expect(accepts(deviceSchema, { ...deviceFixture, timeZone: '' })).toBe(false);
  });
});

describe('/me/profile (ONB-07, PRF-05)', () => {
  it('reading and changing the profile need a player session', () => {
    expect(getProfile).toMatchObject({ method: 'GET', path: '/me/profile', access: 'player' });
    expect(updateProfile).toMatchObject({ method: 'PATCH', path: '/me/profile', access: 'player' });
    expect(updateProfile.errors).toEqual(['username_taken', 'username_not_allowed']);
    expect(profileSchema.parse(newPlayerProfileFixture)).toEqual(newPlayerProfileFixture);
  });

  it('ONB-07: a username is 3 to 20 letters, digits or underscores', () => {
    expect(accepts(usernameSchema, 'Sam')).toBe(true);
    expect(accepts(usernameSchema, 'Quiet_Falcon_42_abcd')).toBe(true);
    expect(accepts(usernameSchema, 'Sa')).toBe(false);
    expect(accepts(usernameSchema, 'Quiet_Falcon_42_abcde')).toBe(false);
    expect(accepts(usernameSchema, 'Sam R')).toBe(false);
    expect(accepts(usernameSchema, 'Sám')).toBe(false);
  });

  it('PRF-05: an avatar names one option for each of the five parts, and no other part', () => {
    expect(avatarSchema.parse(avatarFixture)).toEqual(avatarFixture);
    expect(accepts(avatarSchema, without(avatarFixture, 'glasses'))).toBe(false);
    expect(accepts(updateProfileSchema, { avatar: { ...avatarFixture, hat: 'beanie' } })).toBe(
      false,
    );
    expect(accepts(profileSchema, { ...newPlayerProfileFixture, avatar: null })).toBe(true);
  });

  it('an update changes the username, the avatar or both, and never nothing', () => {
    expect(accepts(updateProfileSchema, { username: 'SamR' })).toBe(true);
    expect(accepts(updateProfileSchema, { avatar: avatarFixture })).toBe(true);
    expect(accepts(updateProfileSchema, { username: 'SamR', avatar: avatarFixture })).toBe(true);
    expect(accepts(updateProfileSchema, {})).toBe(false);
    expect(accepts(updateProfileSchema, { usernameChosen: true })).toBe(false);
  });
});

describe('GET /usernames/check (ONB-07, ADR 0062)', () => {
  it('takes the name in the query and needs a player session', () => {
    expect(checkUsername.query).toBe(usernameQuerySchema);
    expect(checkUsername).toMatchObject({
      method: 'GET',
      path: '/usernames/check',
      access: 'player',
    });
    expect(accepts(usernameQuerySchema, { username: 'SamR' })).toBe(true);
    expect(accepts(usernameQuerySchema, { username: 'S' })).toBe(false);
  });

  it('answers available, taken with at most three suggestions, or not allowed', () => {
    expect(accepts(usernameCheckSchema, { result: 'available' })).toBe(true);
    expect(accepts(usernameCheckSchema, { result: 'not_allowed' })).toBe(true);
    const taken = { result: 'taken', suggestions: ['SamRivera_7', 'SamQuizzes', 'Sam_R'] };
    expect(accepts(usernameCheckSchema, taken)).toBe(true);
    expect(
      accepts(usernameCheckSchema, { ...taken, suggestions: [...taken.suggestions, 'Sam_Q'] }),
    ).toBe(false);
    expect(accepts(usernameCheckSchema, { result: 'taken' })).toBe(false);
  });
});
