import type { AuditAction, StaffRole } from '@repo/contracts/admin';
import { and, count, desc, eq, gt, isNull, lt, min, sql } from 'drizzle-orm';
import type { Executor } from '../db/client.ts';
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

/** How many passwords were refused for a handle since `since`, and when the first of them was. */
export async function refusedSignIns(executor: Executor, handle: string, since: Date) {
  const [row] = await executor
    .select({ count: count(), first: min(adminAuditLog.at) })
    .from(adminAuditLog)
    .where(
      and(
        eq(adminAuditLog.actor, handle),
        eq(adminAuditLog.action, 'sign_in_refused'),
        gt(adminAuditLog.at, since),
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
