import type { DailyGoalTier, Device } from '@repo/contracts';
import { asc, eq, lt, sql } from 'drizzle-orm';
import type { Executor } from '../db/client.ts';
import { players } from '../players/tables.ts';
import { authSessions, authUsers, deviceCredentials, profiles } from './tables.ts';

/** A device's credential, with the auth user of its player. */
export async function findCredential(executor: Executor, deviceId: string) {
  const [row] = await executor
    .select({
      playerId: deviceCredentials.playerId,
      secretHash: deviceCredentials.secretHash,
      userId: authUsers.id,
    })
    .from(deviceCredentials)
    .innerJoin(authUsers, eq(authUsers.playerId, deviceCredentials.playerId))
    .where(eq(deviceCredentials.deviceId, deviceId));
  return row;
}

/** False when the device already has a credential: another call got there first. */
export async function insertCredential(
  executor: Executor,
  credential: typeof deviceCredentials.$inferInsert,
): Promise<boolean> {
  const rows = await executor
    .insert(deviceCredentials)
    .values(credential)
    .onConflictDoNothing({ target: deviceCredentials.deviceId })
    .returning({ deviceId: deviceCredentials.deviceId });
  return rows.length > 0;
}

/** A guest's auth user, as Better Auth's anonymous plugin writes one. Returns its id. */
export async function insertGuestUser(executor: Executor, playerId: string): Promise<string> {
  const [user] = await executor
    .insert(authUsers)
    .values({
      name: 'Anonymous',
      // Better Auth wants an address; `.invalid` never resolves (RFC 2606).
      email: `temp-${playerId}@guest.invalid`,
      emailVerified: false,
      isAnonymous: true,
      playerId,
    })
    .returning({ id: authUsers.id });
  if (user === undefined) throw new Error('INSERT … RETURNING returned no row.');
  return user.id;
}

export async function insertProfile(
  executor: Executor,
  playerId: string,
  dailyGoal: DailyGoalTier,
): Promise<void> {
  await executor.insert(profiles).values({ playerId, dailyGoal });
}

/**
 * Deletes up to `limit` expired sessions, oldest first (ADR 0141). By the database's clock,
 * so a machine whose clock runs fast can't end a live one.
 */
export async function deleteExpiredSessions(executor: Executor, limit: number): Promise<void> {
  const expired = executor
    .select({ ctid: sql`ctid` })
    .from(authSessions)
    .where(lt(authSessions.expiresAt, sql`now()`))
    .orderBy(asc(authSessions.expiresAt))
    .limit(limit);
  await executor.delete(authSessions).where(sql`ctid = ANY (ARRAY(${expired}))`);
}

export async function findPlayer(executor: Executor, playerId: string) {
  const [row] = await executor
    .select({
      playerId: players.id,
      isAnonymous: authUsers.isAnonymous,
      dailyGoal: profiles.dailyGoal,
      createdAt: players.createdAt,
    })
    .from(players)
    .innerJoin(authUsers, eq(authUsers.playerId, players.id))
    .innerJoin(profiles, eq(profiles.playerId, players.id))
    .where(eq(players.id, playerId));
  return row;
}

export async function updateDailyGoal(
  executor: Executor,
  playerId: string,
  dailyGoal: DailyGoalTier,
): Promise<void> {
  await executor
    .update(profiles)
    .set({ dailyGoal, updatedAt: sql`now()` })
    .where(eq(profiles.playerId, playerId));
}

/**
 * Writes what a device says of itself, only if the device's credential is this player's. False
 * when it is not. One statement, so two calls at once leave one row.
 */
export async function upsertDevice(
  executor: Executor,
  playerId: string,
  deviceId: string,
  device: Device,
): Promise<boolean> {
  const result = await executor.execute(sql`
    INSERT INTO devices (id, player_id, platform, app_version, locale, time_zone, push_token)
    SELECT device_id, player_id, ${device.platform}, ${device.appVersion}, ${device.locale},
           ${device.timeZone}, ${device.pushToken}
      FROM device_credentials
     WHERE device_id = ${deviceId} AND player_id = ${playerId}
    ON CONFLICT (id) DO UPDATE
       SET player_id = excluded.player_id, platform = excluded.platform, app_version = excluded.app_version,
           locale = excluded.locale, time_zone = excluded.time_zone,
           push_token = excluded.push_token, updated_at = now()`);
  return result.rowCount === 1;
}
