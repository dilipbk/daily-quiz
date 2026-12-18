import type { GuestRequest, Player, UpdatePlayer } from '../areas/identity.ts';
import type { CreateSession } from '../areas/sessions.ts';
import type { Endpoint } from '../endpoint.ts';
import { endpoints } from '../endpoints.ts';
import type { ErrorCode } from '../errors.ts';
import {
  configFixture,
  fixtures,
  frozenStreakProgressFixture,
  globalDailySessionFixture,
  guestResponseFixture,
  hundredDayStreakProgressFixture,
  playerFixture,
  problemFixtures,
} from '../fixtures/index.ts';

// The fake server (spec §19.6, ADR 0042): it answers the registry's endpoints from the fixtures,
// inside the caller's own process. It remembers only what the API's identity rules need. It reads
// no clock and waits for nothing: its caller does the waiting that `delayMs` asks for.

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
] as const;
export type Scenario = (typeof scenarios)[number];

export interface FakeRequest {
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
  const tokens = new Map<string, string>();

  function guest({ deviceId, deviceSecret }: GuestRequest): FakeAnswer {
    const known = devices.get(deviceId);
    if (known !== undefined && known.secret !== deviceSecret) {
      return refuse('device_credential_invalid');
    }
    const playerId = known?.playerId ?? `player-${String(devices.size + 1).padStart(4, '0')}`;
    if (known === undefined) {
      devices.set(deviceId, { secret: deviceSecret, playerId });
      players.set(playerId, { ...playerFixture, playerId });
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

  function bodyOf(endpoint: Endpoint, player: Player | undefined, sent: unknown): unknown {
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
      case endpoints.createSession.id: {
        // Each date its own session, so a day can be finished and the next one is new (DLY-02).
        const create = sent as CreateSession;
        if (create.source !== 'global_daily') return fixtureFor(endpoint);
        return { ...globalDailySessionFixture, id: `session-${create.date}`, date: create.date };
      }
      case endpoints.getProgress.id:
        if (scenario === 'hundredDayStreak') return hundredDayStreakProgressFixture;
        if (scenario === 'frozenStreak') return frozenStreakProgressFixture;
        return fixtureFor(endpoint);
      default:
        return fixtureFor(endpoint);
    }
  }

  function answer(endpoint: Endpoint, { body, token, ifNoneMatch }: FakeRequest): FakeAnswer {
    if (endpoint.body !== null && !endpoint.body.safeParse(body).success) {
      return refuse('invalid_request');
    }
    if (endpoint.id === endpoints.authGuest.id) return guest(body as GuestRequest);

    const player = players.get(tokens.get(token ?? '') ?? '');
    const refused = player === undefined || scenario === 'sessionExpired';
    if (endpoint.access === 'player' && refused) return refuse('unauthenticated');

    const success = {
      status: endpoint.success.status,
      body: bodyOf(endpoint, player, body),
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
