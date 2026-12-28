import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import type { AuditEntry, StaffRole, StaffSession } from '@repo/contracts/admin';
import { maxPageSize } from '@repo/contracts';
import { inTransaction, type Db } from '../db/client.ts';
import { SIGN_IN_SWEEP_ROWS, createSweep, type SweepDeps } from '../db/sweep.ts';
import type { Principal, Staff } from '../http/access.ts';
import { ApiError } from '../http/problem.ts';
import * as queries from './queries.ts';

// Staff sign-in (ADR 0111): a handle and a password, and a session held as a cookie the page's
// script cannot read. The token is 256 random bits and only its SHA-256 is stored.

export const SESSION_MS = 12 * 60 * 60 * 1000;
export const MIN_PASSWORD_LENGTH = 12;
const COOKIE = 'staff_session';
const NOT_READY_RETRY_SECONDS = 30;
/** Ten attempts that did not succeed, in ten minutes, lock a handle until the first is that old. */
const MAX_ATTEMPTS = 10;
const ATTEMPTS_MS = 10 * 60_000;

/** Why the staff command did not do what it was asked, in words its user can act on. */
export class StaffRefusal extends Error {
  override name = 'StaffRefusal';
}

// N = 2^15 needs 32 MiB, which is Node's default ceiling exactly: the ceiling is raised to fit.
const SCRYPT = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 } as const;
const derive = promisify(scrypt) as (
  password: string,
  salt: Buffer,
  length: number,
  options: typeof SCRYPT,
) => Promise<Buffer>;

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt, 32, SCRYPT);
  return `scrypt:${salt.toString('base64url')}:${key.toString('base64url')}`;
}

async function passwordMatches(password: string, stored: string): Promise<boolean> {
  const [, salt = '', key = ''] = stored.split(':');
  const derived = await derive(password, Buffer.from(salt, 'base64url'), 32, SCRYPT);
  const held = Buffer.from(key, 'base64url');
  return held.length === derived.length && timingSafeEqual(derived, held);
}

/** What an unknown handle's password is checked against, so its refusal costs what any does. */
let decoy: Promise<string> | undefined;

const hashToken = (token: string): Buffer => createHash('sha256').update(token).digest();

function cookieOf(value: string, maxAgeSeconds: number, origin: string): string {
  const secure = origin.startsWith('https://') ? '; Secure' : '';
  return `${COOKIE}=${value}; Path=/admin; HttpOnly; SameSite=Strict; Max-Age=${String(maxAgeSeconds)}${secure}`;
}

function tokenIn(request: Request): string | undefined {
  const cookies = request.headers.get('cookie')?.split(';') ?? [];
  const held = cookies.map((cookie) => cookie.trim()).find((c) => c.startsWith(`${COOKIE}=`));
  return held?.slice(COOKIE.length + 1);
}

function checkPassword(password: string): void {
  if (password.length < MIN_PASSWORD_LENGTH || password.length > 200) {
    throw new StaffRefusal(
      `A password is ${String(MIN_PASSWORD_LENGTH)} to 200 characters. Nothing was changed.`,
    );
  }
}

/** Adds a member of staff, for the staff command. The audit log names the actor `cli`. */
export async function addStaff(
  db: Db,
  member: { handle: string; role: StaffRole; password: string },
): Promise<void> {
  checkPassword(member.password);
  const passwordHash = await hashPassword(member.password);
  await inTransaction(db, async (tx) => {
    if (!(await queries.insertStaff(tx, { ...member, passwordHash }))) {
      throw new StaffRefusal(`"${member.handle}" is already a member of staff.`);
    }
    await queries.insertAudit(tx, {
      actor: 'cli',
      action: 'staff_add',
      detail: { handle: member.handle, role: member.role },
    });
  });
}

/** Disables a member or sets their password. Either ends every session they have open. */
export async function changeStaff(
  db: Db,
  handle: string,
  change: { password: string } | { disabled: true },
): Promise<void> {
  if ('password' in change) checkPassword(change.password);
  const update =
    'password' in change ? { passwordHash: await hashPassword(change.password) } : change;
  await inTransaction(db, async (tx) => {
    if (!(await queries.updateStaff(tx, handle, update))) {
      throw new StaffRefusal(`"${handle}" is not a member of staff.`);
    }
    await queries.deleteSessionsOf(tx, handle);
    await queries.insertAudit(tx, {
      actor: 'cli',
      action: 'disabled' in change ? 'staff_disable' : 'staff_password',
      detail: { handle },
    });
  });
}

export interface StaffDeps extends SweepDeps {
  /** Connected as the admin role. */
  readonly db: Db;
  /** The origin the console is served from: the API's own (ADR 0111). */
  readonly origin: string;
  readonly now: () => number;
  /** False until the admin role is checked (ADR 0092 decision 4). */
  readonly ready: () => boolean;
}

export type StaffService = ReturnType<typeof createStaffService>;

export function createStaffService({ db, origin, now, ready, ...deps }: StaffDeps) {
  const sweepSessions = createSweep(deps, () =>
    queries.deleteExpiredSessions(db, new Date(now()), SIGN_IN_SWEEP_ROWS),
  );
  const sessionOf = (staff: Pick<Staff, 'handle' | 'role' | 'expiresAtMs'>): StaffSession => ({
    handle: staff.handle,
    role: staff.role,
    expiresAt: new Date(staff.expiresAtMs).toISOString(),
  });

  return {
    signIn: async (handle: string, password: string) => {
      // Checked before the password, so a locked handle refuses the right one too: guessing stops,
      // and a guesser can hold a handle locked (ADR 0111).
      // The attempt is counted and stored under a lock on the handle, and committed before the
      // slow hash, so a burst of guesses cannot all pass the count.
      const at = new Date(now());
      const lockedForMs = await inTransaction(db, async (tx) => {
        const since = new Date(at.getTime() - ATTEMPTS_MS);
        const made = await queries.lockAndCountAttempts(tx, handle, since);
        if (made.count >= MAX_ATTEMPTS && made.first !== null) {
          return made.first.getTime() + ATTEMPTS_MS - at.getTime();
        }
        await queries.insertAudit(tx, { at, actor: handle, action: 'sign_in_attempt' });
        return 0;
      });
      if (lockedForMs > 0) {
        await queries.insertAudit(db, { at, actor: handle, action: 'sign_in_refused' });
        throw new ApiError('rate_limited', { retryAfterSeconds: Math.ceil(lockedForMs / 1000) });
      }
      const member = await queries.findStaff(db, handle);
      const usable = member?.disabledAt === null ? member.passwordHash : null;
      const matches = await passwordMatches(
        password,
        usable ?? (await (decoy ??= hashPassword(''))),
      );
      if (member === undefined || usable === null || !matches) {
        await queries.insertAudit(db, { at, actor: handle, action: 'sign_in_refused' });
        throw new ApiError('staff_credentials_invalid');
      }
      const token = randomBytes(32).toString('base64url');
      const expiresAtMs = now() + SESSION_MS;
      await inTransaction(db, async (tx) => {
        await queries.insertSession(tx, {
          tokenHash: hashToken(token),
          handle,
          expiresAt: new Date(expiresAtMs),
        });
        await queries.insertAudit(tx, { at, actor: handle, action: 'sign_in' });
      });
      sweepSessions();
      return {
        session: sessionOf({ handle, role: member.role, expiresAtMs }),
        cookie: cookieOf(token, SESSION_MS / 1000, origin),
      };
    },

    whoAmI: sessionOf,

    signOut: async (staff: Staff): Promise<string> => {
      await inTransaction(db, async (tx) => {
        await queries.deleteSession(tx, Buffer.from(staff.sessionKey, 'hex'));
        await queries.insertAudit(tx, { actor: staff.handle, action: 'sign_out' });
      });
      return cookieOf('', 0, origin);
    },

    auditLog: async (filter: {
      actor?: string;
      action?: AuditEntry['action'];
      cursor?: string;
      limit?: number;
    }): Promise<{ items: AuditEntry[]; nextCursor: string | null }> => {
      const limit = filter.limit ?? maxPageSize;
      const before =
        filter.cursor !== undefined && /^[0-9a-f-]{36}$/.test(filter.cursor)
          ? filter.cursor
          : undefined;
      if (filter.cursor !== undefined && before === undefined)
        throw new ApiError('invalid_request');
      const rows = await queries.listAudit(db, { ...filter, before, limit: limit + 1 });
      const items = rows.slice(0, limit).map((row) => ({
        ...row,
        at: row.at.toISOString(),
        action: row.action as AuditEntry['action'],
        kind: row.kind as AuditEntry['kind'],
        detail: row.detail as AuditEntry['detail'],
      }));
      return { items, nextCursor: rows.length > limit ? (items.at(-1)?.id ?? null) : null };
    },

    /** Who holds the cookie a request carries: the admin registry's `ResolvePrincipal`. */
    principalOf: async (request: Request): Promise<Principal | null> => {
      // A cookie rides along with a request another site makes, so a write must name this origin.
      if (
        request.method !== 'GET' &&
        request.method !== 'HEAD' &&
        request.headers.get('origin') !== origin
      ) {
        throw new ApiError('forbidden');
      }
      if (!ready()) {
        throw new ApiError('service_unavailable', { retryAfterSeconds: NOT_READY_RETRY_SECONDS });
      }
      const token = tokenIn(request);
      if (token === undefined) return null;
      const tokenHash = hashToken(token);
      const session = await queries.findSession(db, tokenHash);
      if (session === undefined || session.expiresAt.getTime() <= now()) return null;
      return {
        kind: 'admin',
        handle: session.handle,
        role: session.role,
        expiresAtMs: session.expiresAt.getTime(),
        sessionKey: tokenHash.toString('hex'),
      };
    },
  };
}

/** Records a staff action. Call it in the action's own transaction (roadmap §7). */
export const recordAudit = queries.insertAudit;
export const decisionTimes = queries.decisionTimes;
export type { AuditRecord } from './queries.ts';
