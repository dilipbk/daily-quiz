import type {
  Avatar,
  Device,
  GuestRequest,
  GuestResponse,
  Player,
  Profile,
  UpdatePlayer,
  UpdateProfile,
  UsernameCheck,
} from '../areas/identity.ts';

// The secret and the token below are fixtures, spelled so that nobody mistakes them for real ones.

export const guestRequestFixture: GuestRequest = {
  deviceId: '0193a1b2-7c3d-7e4f-8a5b-6c7d8e9f0a1b',
  deviceSecret: 'fixture-device-secret-not-a-real-credential-0000',
};

export const guestResponseFixture: GuestResponse = {
  playerId: 'player-0001',
  isNew: true,
  session: {
    token: 'fixture-session-token-not-a-real-credential',
    expiresAt: '2026-12-20T09:31:40.105Z',
  },
  serverTime: '2026-11-20T09:31:40.105Z',
};

/** A new guest, on the goal a new player starts with. */
export const playerFixture: Player = {
  playerId: 'player-0001',
  kind: 'guest',
  dailyGoal: 'regular',
  createdAt: '2026-11-20T09:31:40.105Z',
};

export const updatePlayerFixture: UpdatePlayer = { dailyGoal: 'serious' };

/** The same player after `updatePlayerFixture`. */
export const updatedPlayerFixture: Player = { ...playerFixture, dailyGoal: 'serious' };

export const deviceParamsFixture = { deviceId: guestRequestFixture.deviceId };

/** A phone in Kathmandu that has not been asked about notifications yet. */
export const deviceFixture: Device = {
  platform: 'android',
  appVersion: '1.0.0',
  locale: 'en',
  timeZone: 'Asia/Kathmandu',
  pushToken: null,
};

/** A new player's profile: the generated name (ONB-07), not chosen yet, and no avatar. */
export const newPlayerProfileFixture: Profile = {
  username: 'QuietFalcon42',
  usernameChosen: false,
  avatar: null,
};

/** DS-05 12.1: the stand-in parts until DS-12. */
export const avatarFixture: Avatar = {
  skinTone: 'medium-brown',
  hair: 'curly',
  hairColour: 'black',
  face: 'smile',
  glasses: 'none',
};

/** A player who chose a name and built an avatar. */
export const chosenProfileFixture: Profile = {
  username: 'SamR',
  usernameChosen: true,
  avatar: avatarFixture,
};

export const updateProfileFixture: UpdateProfile = { username: 'SamR', avatar: avatarFixture };

export const usernameQueryFixture = { username: 'SamR' };

/** DS-05 11.4 and 11.5: the names the fake answers as taken or refused; any other is free. */
export const takenUsernameFixture = 'Sam';
export const refusedUsernameFixture = 'Sam_xx';

export const usernameAvailableFixture: UsernameCheck = { result: 'available' };
export const usernameTakenFixture: UsernameCheck = {
  result: 'taken',
  suggestions: ['SamRivera_7', 'SamQuizzes', 'Sam_R'],
};
export const usernameNotAllowedFixture: UsernameCheck = { result: 'not_allowed' };
