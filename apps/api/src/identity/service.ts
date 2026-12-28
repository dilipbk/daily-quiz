import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { DailyGoalTier, Device, GuestRequest, GuestResponse, Player } from '@repo/contracts';
import { inTransaction, type Db, type Executor } from '../db/client.ts';
import { SIGN_IN_SWEEP_ROWS, createSweep, type SweepDeps } from '../db/sweep.ts';
import type { Principal } from '../http/access.ts';
import { ApiError } from '../http/problem.ts';
import { insertPlayer, lockPlayer } from '../players/index.ts';
import type { Auth } from './auth.ts';
import * as queries from './queries.ts';

export interface IdentityDeps extends SweepDeps {
  readonly db: Db;
  readonly auth: Auth;
  /** Counts a refused secret against its device, and throws `rate_limited` over the limit. */
  readonly limitDevice: (deviceId: string) => Promise<void>;
  /** False until the database role is checked (ADR 0092 decision 4). */
  readonly ready: () => boolean;
}

const NEW_PLAYER_DAILY_GOAL: DailyGoalTier = 'regular';
const NOT_READY_RETRY_SECONDS = 30;

/** Thrown inside the create's transaction to roll back a player whose device another call won. */
class LostRace extends Error {}

const hashToken = (token: string): string => createHash('sha256').update(token).digest('hex');

/**
 * The headers with the bearer token as its hash, which is the only token Better Auth knows
 * (ADR 0140). Anything else that could carry a token is dropped, cookies too: passed on, a stored
 * hash would open its session.
 */
function withHashedBearer(from: Headers): Headers {
  const [, token] = /^bearer (.+)$/i.exec(from.get('authorization') ?? '') ?? [];
  const headers = new Headers(from);
  headers.delete('authorization');
  headers.delete('cookie');
  if (token !== undefined) headers.set('authorization', `Bearer ${hashToken(token.trim())}`);
  return headers;
}

export type IdentityService = ReturnType<typeof createIdentityService>;

export function createIdentityService({ db, auth, limitDevice, ready, ...deps }: IdentityDeps) {
  const sweepSessions = createSweep(deps, () =>
    queries.deleteExpiredSessions(db, SIGN_IN_SWEEP_ROWS),
  );

  function requireReady(): void {
    if (!ready()) {
      throw new ApiError('service_unavailable', { retryAfterSeconds: NOT_READY_RETRY_SECONDS });
    }
  }

  async function createGuest(deviceId: string, secretHash: Buffer) {
    try {
      return await inTransaction(db, async (tx) => {
        const player = await insertPlayer(tx);
        const won = await queries.insertCredential(tx, {
          deviceId,
          playerId: player.id,
          secretHash,
        });
        if (!won) throw new LostRace();
        const userId = await queries.insertGuestUser(tx, player.id);
        await queries.insertProfile(tx, player.id, NEW_PLAYER_DAILY_GOAL);
        return { playerId: player.id, secretHash, userId };
      });
    } catch (error) {
      if (error instanceof LostRace) return undefined;
      throw error;
    }
  }

  async function player(playerId: string, executor: Executor = db): Promise<Player> {
    const row = await queries.findPlayer(executor, playerId);
    if (row === undefined) throw new Error('A signed-in player has no profile.');
    return {
      playerId: row.playerId,
      kind: row.isAnonymous ? 'guest' : 'registered',
      dailyGoal: row.dailyGoal as DailyGoalTier,
      createdAt: row.createdAt.toISOString(),
    };
  }

  return {
    /** Get-or-create on the device's credential, then a new session (ADR 0106). */
    guest: async (
      { deviceId, deviceSecret }: GuestRequest,
      nowMs: number,
    ): Promise<GuestResponse> => {
      requireReady();
      const secretHash = createHash('sha256').update(deviceSecret).digest();
      const existing = await queries.findCredential(db, deviceId);
      const created = existing === undefined ? await createGuest(deviceId, secretHash) : undefined;
      // Neither found nor created: another call made it meanwhile, and has committed.
      const credential = existing ?? created ?? (await queries.findCredential(db, deviceId));
      if (credential === undefined || !timingSafeEqual(credential.secretHash, secretHash)) {
        // Only refusals count against a device, so guesses cannot lock its holder out.
        await limitDevice(deviceId);
        throw new ApiError('device_credential_invalid');
      }
      const { internalAdapter } = await auth.$context;
      const token = randomBytes(32).toString('base64url');
      const session = await internalAdapter.createSession(
        credential.userId,
        false,
        { token: hashToken(token) },
        true, // Without it, the library's own token replaces ours.
      );
      sweepSessions();
      return {
        playerId: credential.playerId,
        isNew: created !== undefined,
        session: { token, expiresAt: session.expiresAt.toISOString() },
        serverTime: new Date(nowMs).toISOString(),
      };
    },

    me: (playerId: string) => player(playerId),

    updateMe: (playerId: string, dailyGoal: DailyGoalTier): Promise<Player> => {
      return inTransaction(db, async (tx) => {
        await lockPlayer(tx, playerId);
        await queries.updateDailyGoal(tx, playerId, dailyGoal);
        return player(playerId, tx);
      });
    },

    putDevice: async (playerId: string, deviceId: string, device: Device): Promise<void> => {
      if (!(await queries.upsertDevice(db, playerId, deviceId, device))) {
        throw new ApiError('forbidden');
      }
    },

    /** Who holds the bearer token a request carries: the pipeline's `ResolvePrincipal`. */
    principalOf: async (request: Request): Promise<Principal | null> => {
      if (!request.headers.has('authorization')) return null;
      requireReady();
      const session = await auth.api.getSession({
        headers: withHashedBearer(request.headers),
      });
      return session === null ? null : { kind: 'player', playerId: session.user.playerId };
    },

    /** Better Auth's own routes, for `mountAuthRoutes` (ADR 0107). */
    authHandler: (request: Request): Promise<Response> => {
      requireReady();
      return auth.handler(new Request(request, { headers: withHashedBearer(request.headers) }));
    },
  };
}
