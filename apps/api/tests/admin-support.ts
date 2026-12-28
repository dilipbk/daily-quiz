import type { StaffRole } from '@repo/contracts/admin';
import { createApp } from '../src/app.ts';
import { memoryMediaStore } from '../src/content/index.ts';
import { createDb } from '../src/db/client.ts';
import { createAuth } from '../src/identity/index.ts';
import { addStaff } from '../src/staff/index.ts';
import type { TestDatabase } from './db/harness.ts';
import { NOW, recordingLogger } from './support.ts';

// The API as the admin console meets it (ADR 0111): the players' half on app_api, the admin
// half on app_admin, and a clock a test can move.
export const ORIGIN = 'https://console.example.com';
export const PASSWORD = 'correct horse battery staple';

export interface Sent {
  readonly body?: unknown;
  readonly cookie?: string;
  /** `null` sends no Origin header. */
  readonly origin?: string | null;
  readonly bearer?: string;
}

export function adminApi(db: TestDatabase, origin = ORIGIN, adminReady = true) {
  const logger = recordingLogger();
  let now = NOW;
  const work: Promise<void>[] = [];
  const app = createApp({
    commit: 'abc1234',
    now: () => now,
    logger,
    background: (started) => work.push(started),
    identity: {
      db: createDb(db.pool),
      auth: createAuth({ db: createDb(db.pool), secret: 'a'.repeat(43), logger }),
      ready: () => true,
    },
    admin: {
      db: createDb(db.staffPool),
      origin,
      ready: () => adminReady,
      media: memoryMediaStore(),
      mediaBaseUrl: 'https://media.example.com',
    },
  });
  const send = (method: string, path: string, sent: Sent = {}) =>
    Promise.resolve(
      app.request(path, {
        method,
        headers: {
          ...(sent.body === undefined ? {} : { 'Content-Type': 'application/json' }),
          ...(sent.cookie === undefined ? {} : { Cookie: sent.cookie }),
          ...(sent.origin === null ? {} : { Origin: sent.origin ?? origin }),
          ...(sent.bearer === undefined ? {} : { Authorization: `Bearer ${sent.bearer}` }),
        },
        body: sent.body === undefined ? undefined : JSON.stringify(sent.body),
      }),
    );
  return {
    send,
    logger,
    /** Resolves once the work that no answer waits for has ended. */
    settled: () => Promise.all(work),
    advance: (ms: number) => {
      now += ms;
    },
  };
}

export type AdminApi = ReturnType<typeof adminApi>;

export async function staffMember(
  db: TestDatabase,
  handle: string,
  role: StaffRole = 'reviewer',
): Promise<void> {
  await addStaff(createDb(db.staffPool), { handle, role, password: PASSWORD });
}

/** Signs `handle` in and returns the cookie a browser would send back. */
export async function signedIn(api: AdminApi, handle: string): Promise<string> {
  const response = await api.send('POST', '/admin/session', {
    body: { handle, password: PASSWORD },
  });
  if (response.status !== 200) throw new Error(`sign-in answered ${String(response.status)}`);
  return (response.headers.get('set-cookie') ?? '').split(';')[0] ?? '';
}

export async function auditRows(db: TestDatabase): Promise<Record<string, unknown>[]> {
  const { rows } = await db.staffPool.query<Record<string, unknown>>(
    'SELECT actor, action, kind, item_id, version, detail FROM admin_audit_log ORDER BY id',
  );
  return rows;
}
