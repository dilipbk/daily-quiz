import type * as z from 'zod';
import type { ChallengeStatus } from '../areas/challenges.ts';
import type {
  GuestRequest,
  Player,
  Profile,
  UpdatePlayer,
  UpdateProfile,
} from '../areas/identity.ts';
import type { Progress } from '../areas/progress.ts';
import type { CreateSession, Session } from '../areas/sessions.ts';
import type { DailyGoalTier } from '../rules.ts';
import type { Endpoint } from '../endpoint.ts';
import { endpoints } from '../endpoints.ts';
import type { ErrorCode } from '../errors.ts';
import {
  chosenProfileFixture,
  completedDaily5SessionFixture,
  completionResultFixture,
  configFixture,
  daily5ResultFixture,
  daily5SessionFixture,
  emptyChallengePageFixture,
  finishedChallengePageFixture,
  fixtures,
  frozenStreakProgressFixture,
  gameRulesFixture,
  globalDailySessionFixture,
  guestResponseFixture,
  hundredDayStreakProgressFixture,
  newPlayerProfileFixture,
  playerFixture,
  problemFixtures,
  quizSessionFixture,
  refusedUsernameFixture,
  takenUsernameFixture,
  toPlayChallengePageFixture,
  usernameAvailableFixture,
  usernameNotAllowedFixture,
  usernameTakenFixture,
  waitingChallengePageFixture,
} from '../fixtures/index.ts';

// The fake server (spec §19.6, ADR 0042): it answers the registry's endpoints from the fixtures,
// inside the caller's own process. It remembers what the API's identity rules need and each
// player's goal and profile. A session's source is read from the id the fake gave it, so it
// survives the app's restart as the session does. It reads no clock and waits for nothing: its
// caller does the waiting that `delayMs` asks for.

export const scenarios = [
  'newPlayer',
  'hundredDayStreak',
  'frozenStreak',
  'offline',
  'slowNetwork',
  'serverErrors',
  'forcedUpdate',
  'rateLimited',
  /** No token is accepted, not even a new one: what a player sees when renewing doesn't help. */
  'sessionExpired',
  /** One challenge in each ChallengeCard state (spec §12.9), the expired ones included. */
  'challenges',
  /** The Daily 5 comes back completed, as on a second device. */
  'daily5Played',
  /** Today's XP is past the daily goal. */
  'goalMet',
] as const;
export type Scenario = (typeof scenarios)[number];

type Values = Readonly<Record<string, string | number | undefined>>;

export interface FakeRequest {
  readonly params?: Values | undefined;
  readonly query?: Values | undefined;
  readonly body?: unknown;
  /** The bearer token. */
  readonly token?: string | undefined;
  readonly ifNoneMatch?: string | undefined;
}

export type FakeAnswer =
  | { readonly offline: true }
  | {
      readonly status: number;
      readonly body?: unknown;
      readonly etag?: string;
      readonly retryAfterSeconds?: number;
      readonly delayMs?: number;
    };

/** Past the 3 s and 6 s stages of a slow screen, inside the client's 10 s limit. */
const slowMs = 7000;

function refuse(code: ErrorCode): FakeAnswer {
  const body = problemFixtures[code];
  return {
    status: body.status,
    body,
    ...(body.retryAfterSeconds !== undefined && { retryAfterSeconds: body.retryAfterSeconds }),
  };
}

/** Whether the contract refuses this part of a request. */
const refuses = (schema: z.ZodType | null, value: unknown): boolean =>
  schema !== null && !schema.safeParse(value).success;

/** The first answer the fixtures hold for an endpoint: `undefined` when it has no body. */
const fixtureFor = (endpoint: Endpoint): unknown =>
  fixtures.find((fixture) => fixture.endpoint === endpoint.id && fixture.part === 'response')
    ?.value;

export function createFakeServer({ scenario = 'newPlayer' }: { scenario?: Scenario } = {}) {
  const devices = new Map<string, { readonly secret: string; readonly playerId: string }>();
  const players = new Map<string, Player>();
  const profiles = new Map<string, Profile>();
  const tokens = new Map<string, string>();
  /** The goals players changed; a scenario's progress keeps its own tier until then. */
  const goals = new Map<string, DailyGoalTier>();
  const challengePages = {
    to_play: toPlayChallengePageFixture,
    waiting: waitingChallengePageFixture,
    finished: finishedChallengePageFixture,
  };

  function guest({ deviceId, deviceSecret }: GuestRequest): FakeAnswer {
    const known = devices.get(deviceId);
    if (known !== undefined && known.secret !== deviceSecret) {
      return refuse('device_credential_invalid');
    }
    const playerId = known?.playerId ?? `player-${String(devices.size + 1).padStart(4, '0')}`;
    if (known === undefined) {
      devices.set(deviceId, { secret: deviceSecret, playerId });
      players.set(playerId, { ...playerFixture, playerId });
      profiles.set(
        playerId,
        scenario === 'hundredDayStreak' ? chosenProfileFixture : newPlayerProfileFixture,
      );
    }
    const token = `fake-session-token-${String(tokens.size + 1).padStart(4, '0')}`;
    tokens.set(token, playerId);
    return {
      status: 200,
      body: {
        ...guestResponseFixture,
        playerId,
        isNew: known === undefined,
        session: { ...guestResponseFixture.session, token },
      },
    };
  }

  function createSession(create: CreateSession): Session {
    // Each date its own session, so a day can be finished and the next one is new (DLY-02).
    switch (create.source) {
      case 'global_daily':
        return {
          ...globalDailySessionFixture,
          id: `session-${create.date}`,
          date: create.date,
        };
      case 'daily_5': {
        const id = `session-daily5-${create.date}`;
        if (scenario !== 'daily5Played') return { ...daily5SessionFixture, id, date: create.date };
        const result = { ...daily5ResultFixture, sessionId: id, creditedDate: create.date };
        return { ...completedDaily5SessionFixture, id, date: create.date, result };
      }
      case 'quiz':
        return {
          ...quizSessionFixture,
          id: `session-quiz-${create.quizId}`,
          quizId: create.quizId,
          mode: create.mode,
        };
    }
  }

  function updateProfile(playerId: string, current: Profile, update: UpdateProfile): FakeAnswer {
    if (update.username === takenUsernameFixture) return refuse('username_taken');
    if (update.username === refusedUsernameFixture) return refuse('username_not_allowed');
    const updated: Profile = {
      ...current,
      ...update,
      usernameChosen: current.usernameChosen || update.username !== undefined,
    };
    profiles.set(playerId, updated);
    return { status: 200, body: updated };
  }

  function bodyOf(
    endpoint: Endpoint,
    player: Player | undefined,
    profile: Profile | undefined,
    { params = {}, query = {}, body: sent }: FakeRequest,
  ): unknown {
    switch (endpoint.id) {
      case endpoints.getConfig.id: {
        const minimum = scenario === 'forcedUpdate' ? '999.0.0' : '0.0.0';
        return {
          ...configFixture,
          version: `fake-${scenario}`,
          minAppVersion: { ios: minimum, android: minimum },
        };
      }
      case endpoints.getMe.id:
        return player;
      case endpoints.updateMe.id: {
        const updated = { ...(player ?? playerFixture), ...(sent as UpdatePlayer) };
        players.set(updated.playerId, updated);
        goals.set(updated.playerId, updated.dailyGoal);
        return updated;
      }
      case endpoints.createSession.id:
        return createSession(sent as CreateSession);
      case endpoints.completeSession.id: {
        // DLY-06: only the Global Daily has a rank. Any id this fake did not make is taken as one.
        const sessionId = String(params.sessionId);
        const source = sessionId.startsWith('session-daily5-')
          ? 'daily_5'
          : sessionId.startsWith('session-quiz-')
            ? 'quiz'
            : 'global_daily';
        if (source === 'daily_5') return { ...daily5ResultFixture, sessionId };
        // shortcut: a quiz gets the daily's eight-question result, unranked; add a quiz result fixture when a screen shows one.
        const ranked = source === 'global_daily';
        return {
          ...completionResultFixture,
          sessionId,
          percentile: ranked ? completionResultFixture.percentile : null,
        };
      }
      case endpoints.getProfile.id:
        return profile;
      case endpoints.checkUsername.id:
        if (query.username === takenUsernameFixture) return usernameTakenFixture;
        if (query.username === refusedUsernameFixture) return usernameNotAllowedFixture;
        return usernameAvailableFixture;
      case endpoints.listChallenges.id:
        return scenario === 'challenges'
          ? challengePages[query.status as ChallengeStatus]
          : emptyChallengePageFixture;
      case endpoints.getProgress.id: {
        const progress =
          scenario === 'hundredDayStreak'
            ? hundredDayStreakProgressFixture
            : scenario === 'frozenStreak'
              ? frozenStreakProgressFixture
              : (fixtureFor(endpoint) as Progress);
        if (scenario === 'goalMet') {
          const today = progress.dailyGoal.target + 10;
          return { ...progress, xp: { ...progress.xp, today } };
        }
        const tier = goals.get(player?.playerId ?? '');
        if (tier === undefined) return progress;
        return { ...progress, dailyGoal: { tier, target: gameRulesFixture.dailyGoal[tier] } };
      }
      default:
        return fixtureFor(endpoint);
    }
  }

  function answer(endpoint: Endpoint, request: FakeRequest): FakeAnswer {
    const { params = {}, query = {}, body, token, ifNoneMatch } = request;
    if (
      refuses(endpoint.params, params) ||
      refuses(endpoint.query, query) ||
      refuses(endpoint.body, body)
    ) {
      return refuse('invalid_request');
    }
    if (endpoint.id === endpoints.authGuest.id) return guest(body as GuestRequest);

    const playerId = tokens.get(token ?? '') ?? '';
    const player = players.get(playerId);
    const profile = profiles.get(playerId);
    const refused = player === undefined || scenario === 'sessionExpired';
    if (endpoint.access === 'player' && refused) return refuse('unauthenticated');

    if (endpoint.id === endpoints.updateProfile.id && profile !== undefined) {
      return updateProfile(playerId, profile, body as UpdateProfile);
    }
    const success = {
      status: endpoint.success.status,
      body: bodyOf(endpoint, player, profile, request),
    };
    if (endpoint.caching !== 'etag') return success;
    // CI looks for `octoday-fake-server` in a production export (ADR 0122), so keep it in code that runs.
    const etag = `"octoday-fake-server-${scenario}"`;
    return ifNoneMatch === etag ? { status: 304, etag } : { ...success, etag };
  }

  return {
    handle(endpoint: Endpoint, request: FakeRequest = {}): FakeAnswer {
      if (scenario === 'offline') return { offline: true };
      if (scenario === 'serverErrors') return refuse('internal_error');
      if (scenario === 'rateLimited') return refuse('rate_limited');
      const given = answer(endpoint, request);
      return scenario === 'slowNetwork' ? { ...given, delayMs: slowMs } : given;
    },
  };
}
