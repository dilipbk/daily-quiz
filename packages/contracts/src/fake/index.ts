import type { ChallengeStatus } from '../areas/challenges.ts';
import type {
  GuestRequest,
  Player,
  Profile,
  UpdatePlayer,
  UpdateProfile,
} from '../areas/identity.ts';
import type { CreateSession, Session } from '../areas/sessions.ts';
import type { Endpoint } from '../endpoint.ts';
import { endpoints } from '../endpoints.ts';
import type { ErrorCode } from '../errors.ts';
import type * as z from 'zod';
import {
  chosenProfileFixture,
  completedDaily5SessionFixture,
  completionResultFixture,
  configFixture,
  daily5SessionFixture,
  emptyChallengePageFixture,
  finishedChallengePageFixture,
  fixtures,
  frozenStreakProgressFixture,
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
// inside the caller's own process. It remembers what the API's identity rules need, each player's
// goal and profile, and the source of each session it started. It reads no clock and waits for
// nothing: its caller does the waiting that `delayMs` asks for.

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

/** The first answer the fixtures hold for an endpoint: `undefined` when it has no body. */
const fixtureFor = (endpoint: Endpoint): unknown =>
  fixtures.find((fixture) => fixture.endpoint === endpoint.id && fixture.part === 'response')
    ?.value;

export function createFakeServer({ scenario = 'newPlayer' }: { scenario?: Scenario } = {}) {
  const devices = new Map<string, { readonly secret: string; readonly playerId: string }>();
  const players = new Map<string, Player>();
  const profiles = new Map<string, Profile>();
  const tokens = new Map<string, string>();
  const sessionSources = new Map<string, Session['source']>();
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

  function started(session: Session): Session {
    sessionSources.set(session.id, session.source);
    return session;
  }

  function createSession(create: CreateSession): Session {
    // Each date its own session, so a day can be finished and the next one is new (DLY-02).
    switch (create.source) {
      case 'global_daily':
        return started({
          ...globalDailySessionFixture,
          id: `session-${create.date}`,
          date: create.date,
        });
      case 'daily_5': {
        const fixture =
          scenario === 'daily5Played' ? completedDaily5SessionFixture : daily5SessionFixture;
        return started({ ...fixture, id: `session-daily5-${create.date}`, date: create.date });
      }
      case 'quiz':
        return started({
          ...quizSessionFixture,
          id: `session-quiz-${create.quizId}`,
          quizId: create.quizId,
          mode: create.mode,
        });
    }
  }

  function updateProfile(playerId: string, update: UpdateProfile): FakeAnswer {
    if (update.username === takenUsernameFixture) return refuse('username_taken');
    if (update.username === refusedUsernameFixture) return refuse('username_not_allowed');
    const current = profiles.get(playerId) ?? newPlayerProfileFixture;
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
    { params, query, body: sent }: FakeRequest,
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
        return updated;
      }
      case endpoints.createSession.id:
        return createSession(sent as CreateSession);
      case endpoints.completeSession.id: {
        // DLY-06: only the Global Daily has a rank. A session this fake did not start is taken as one.
        const sessionId = String(params?.sessionId ?? completionResultFixture.sessionId);
        const source = sessionSources.get(sessionId) ?? 'global_daily';
        return {
          ...completionResultFixture,
          sessionId,
          percentile: source === 'global_daily' ? completionResultFixture.percentile : null,
        };
      }
      case endpoints.getProfile.id:
        return profiles.get(player?.playerId ?? '') ?? newPlayerProfileFixture;
      case endpoints.checkUsername.id:
        if (query?.username === takenUsernameFixture) return usernameTakenFixture;
        if (query?.username === refusedUsernameFixture) return usernameNotAllowedFixture;
        return usernameAvailableFixture;
      case endpoints.listChallenges.id:
        return scenario === 'challenges'
          ? challengePages[query?.status as ChallengeStatus]
          : emptyChallengePageFixture;
      case endpoints.getProgress.id:
        if (scenario === 'hundredDayStreak') return hundredDayStreakProgressFixture;
        if (scenario === 'frozenStreak') return frozenStreakProgressFixture;
        return fixtureFor(endpoint);
      default:
        return fixtureFor(endpoint);
    }
  }

  function answer(endpoint: Endpoint, request: FakeRequest): FakeAnswer {
    const { params = {}, query = {}, body, token, ifNoneMatch } = request;
    const refusedPart = [
      [endpoint.params, params],
      [endpoint.query, query],
      [endpoint.body, body],
    ].some(([schema, value]) => schema !== null && !(schema as z.ZodType).safeParse(value).success);
    if (refusedPart) return refuse('invalid_request');
    if (endpoint.id === endpoints.authGuest.id) return guest(body as GuestRequest);

    const player = players.get(tokens.get(token ?? '') ?? '');
    const refused = player === undefined || scenario === 'sessionExpired';
    if (endpoint.access === 'player' && refused) return refuse('unauthenticated');

    if (endpoint.id === endpoints.updateProfile.id && player !== undefined) {
      return updateProfile(player.playerId, body as UpdateProfile);
    }
    const success = {
      status: endpoint.success.status,
      body: bodyOf(endpoint, player, request),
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
