import type { AuditAction, StaffRole } from '@repo/contracts/admin';
import { and, asc, desc, eq, gt, inArray, isNull, lt, lte, max, min, sql } from 'drizzle-orm';
import type { Executor, Tx } from '../db/client.ts';
import { adminAuditLog, staff, staffSessions } from './tables.ts';

export function findStaff(executor: Executor, handle: string) {
  return executor
    .select({
      role: staff.role,
      passwordHash: staff.passwordHash,
      disabledAt: staff.disabledAt,
    })
    .from(staff)
    .where(eq(staff.handle, handle))
    .then(([row]) => row);
}

/** False when the handle is taken. */
export async function insertStaff(
  executor: Executor,
  row: { handle: string; role: StaffRole; passwordHash: string | null },
): Promise<boolean> {
  const rows = await executor
    .insert(staff)
    .values(row)
    .onConflictDoNothing()
    .returning({ handle: staff.handle });
  return rows.length > 0;
}

/** False when there is no such member. */
export async function updateStaff(
  executor: Executor,
  handle: string,
  change: { passwordHash: string } | { disabled: true },
): Promise<boolean> {
  const result = await executor
    .update(staff)
    .set(
      'disabled' in change
        ? { disabledAt: sql`coalesce(${staff.disabledAt}, now())` }
        : { passwordHash: change.passwordHash },
    )
    .where(eq(staff.handle, handle));
  return (result.rowCount ?? 0) > 0;
}

export async function insertSession(
  executor: Executor,
  row: typeof staffSessions.$inferInsert,
): Promise<void> {
  await executor.insert(staffSessions).values(row);
}

/** A session of a member who is not disabled, whatever its expiry. */
export function findSession(executor: Executor, tokenHash: Buffer) {
  return executor
    .select({ handle: staff.handle, role: staff.role, expiresAt: staffSessions.expiresAt })
    .from(staffSessions)
    .innerJoin(staff, eq(staff.handle, staffSessions.handle))
    .where(and(eq(staffSessions.tokenHash, tokenHash), isNull(staff.disabledAt)))
    .then(([row]) => row);
}

export async function deleteSession(executor: Executor, tokenHash: Buffer): Promise<void> {
  await executor.delete(staffSessions).where(eq(staffSessions.tokenHash, tokenHash));
}

export async function deleteSessionsOf(executor: Executor, handle: string): Promise<void> {
  await executor.delete(staffSessions).where(eq(staffSessions.handle, handle));
}

/** Deletes up to `limit` sessions that have ended by `now`, oldest first (ADR 0141). */
export async function deleteExpiredSessions(
  executor: Executor,
  now: Date,
  limit: number,
): Promise<void> {
  const expired = executor
    .select({ ctid: sql`ctid` })
    .from(staffSessions)
    .where(lte(staffSessions.expiresAt, now))
    .orderBy(asc(staffSessions.expiresAt))
    .limit(limit);
  await executor.delete(staffSessions).where(sql`ctid = ANY (ARRAY(${expired}))`);
}

export interface AuditRecord {
  /** Left out, the database's clock. */
  readonly at?: Date;
  readonly actor: string;
  readonly action: AuditAction;
  readonly kind?: string;
  readonly itemId?: string;
  readonly version?: number;
  readonly detail?: Readonly<Record<string, unknown>>;
}

export async function insertAudit(executor: Executor, record: AuditRecord): Promise<void> {
  await executor.insert(adminAuditLog).values(record);
}

/**
 * A handle's sign-in attempts since `since` that did not succeed, and when the first attempt was.
 * It holds a lock on the handle to the end of the transaction, so parallel attempts count in turn.
 */
export async function lockAndCountAttempts(tx: Tx, handle: string, since: Date) {
  await tx.execute(
    sql`SELECT pg_advisory_xact_lock(hashtextextended(${`staff-sign-in:${handle}`}, 0))`,
  );
  const attempts = sql<number>`count(*) FILTER (WHERE ${adminAuditLog.action} = 'sign_in_attempt')`;
  const [row] = await tx
    .select({
      // A success is stored with its attempt's time, so the two leave the window together.
      count: sql<number>`(${attempts} - count(*) FILTER (WHERE ${adminAuditLog.action} = 'sign_in'))::int`,
      first: min(adminAuditLog.at),
    })
    .from(adminAuditLog)
    .where(
      and(
        eq(adminAuditLog.actor, handle),
        inArray(adminAuditLog.action, ['sign_in_attempt', 'sign_in']),
        gt(adminAuditLog.at, since),
        // `staff password` lifts a lock: attempts before it no longer count. Its row's time is the
        // database's, so a command run on a machine with a fast clock forgives nothing to come.
        sql`${adminAuditLog.at} >= coalesce((
          SELECT max(reset.at) FROM admin_audit_log reset
          WHERE reset.actor = 'cli' AND reset.action = 'staff_password'
            AND reset.detail ->> 'handle' = ${handle}), '-infinity')`,
      ),
    );
  return { count: row?.count ?? 0, first: row?.first ?? null };
}

/** Newest first: an id is a UUIDv7, so its order is the order of writing. */
export function listAudit(
  executor: Executor,
  filter: { actor?: string; action?: AuditAction; before?: string; limit: number },
) {
  return executor
    .select()
    .from(adminAuditLog)
    .where(
      and(
        filter.actor === undefined ? undefined : eq(adminAuditLog.actor, filter.actor),
        filter.action === undefined ? undefined : eq(adminAuditLog.action, filter.action),
        filter.before === undefined ? undefined : lt(adminAuditLog.id, filter.before),
      ),
    )
    .orderBy(desc(adminAuditLog.id))
    .limit(filter.limit);
}

/** When a reviewer approved or rejected since they last signed in. */
export async function decisionTimes(executor: Executor, actor: string): Promise<Date[]> {
  const signedIn = executor
    .select({ at: max(adminAuditLog.at) })
    .from(adminAuditLog)
    .where(and(eq(adminAuditLog.actor, actor), eq(adminAuditLog.action, 'sign_in')));
  const rows = await executor
    .select({ at: adminAuditLog.at })
    .from(adminAuditLog)
    .where(
      and(
        eq(adminAuditLog.actor, actor),
        inArray(adminAuditLog.action, ['approve', 'reject']),
        gt(adminAuditLog.at, signedIn),
      ),
    );
  return rows.map((row) => row.at);
}
