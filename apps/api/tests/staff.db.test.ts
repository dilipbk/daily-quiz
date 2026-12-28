import { describe, expect, it } from 'vitest';
import { checkApplicationRole } from '../src/db/role-check.ts';
import { runStaff } from '../scripts/staff.ts';
import { createDb } from '../src/db/client.ts';
import { changeStaff } from '../src/staff/index.ts';
import { ORIGIN, PASSWORD, adminApi, auditRows, signedIn, staffMember } from './admin-support.ts';
import { inParallel, useTestDatabase } from './db/harness.ts';
import { NOW, problemIn } from './support.ts';

// Staff sign-in, roles and the audit log (CMS-01, ADR 0111). A staff session is a cookie the
// page cannot read, and every write must come from the console's own origin.
const db = useTestDatabase();
const TWELVE_HOURS_MS = 12 * 60 * 60 * 1000;
const INSUFFICIENT_PRIVILEGE = '42501';

const codeOf = (run: Promise<unknown>): Promise<unknown> =>
  run.then(
    () => 'no error',
    (error: unknown) => (error as { code?: unknown }).code,
  );

describe('staff sign-in', () => {
  it('answers who signed in and sets the session as a cookie the page cannot read', async () => {
    await staffMember(db, 'ada', 'admin');
    const api = adminApi(db);

    const response = await api.send('POST', '/admin/session', {
      body: { handle: 'ada', password: PASSWORD },
    });

    expect(response.status).toBe(200);
    const body = (await response.json()) as Record<string, unknown>;
    expect(body).toEqual({
      handle: 'ada',
      role: 'admin',
      expiresAt: new Date(NOW + TWELVE_HOURS_MS).toISOString(),
    });
    const cookie = response.headers.get('set-cookie') ?? '';
    expect(cookie).toMatch(/^staff_session=[A-Za-z0-9_-]{43}; /);
    expect(cookie.split('; ').slice(1).sort()).toEqual([
      'HttpOnly',
      'Max-Age=43200',
      'Path=/admin',
      'SameSite=Strict',
      'Secure',
    ]);
    const token = cookie.slice('staff_session='.length, cookie.indexOf(';'));
    expect(JSON.stringify(body)).not.toContain(token);

    const who = await api.send('GET', '/admin/session', { cookie: cookie.split(';')[0] });
    expect(await who.json()).toEqual(body);
  });

  it('leaves Secure off when the API is served over plain http, as local compose is', async () => {
    await staffMember(db, 'local');
    const api = adminApi(db, 'http://127.0.0.1:3000');

    const response = await api.send('POST', '/admin/session', {
      body: { handle: 'local', password: PASSWORD },
    });

    expect(response.status).toBe(200);
    expect(response.headers.get('set-cookie')).not.toContain('Secure');
  });

  it('refuses a wrong password and an unknown handle with the same answer, and records both', async () => {
    await staffMember(db, 'grace');
    const api = adminApi(db);

    const wrong = await api.send('POST', '/admin/session', {
      body: { handle: 'grace', password: 'not the password' },
    });
    const unknown = await api.send('POST', '/admin/session', {
      body: { handle: 'nobody-here', password: PASSWORD },
    });

    expect(wrong.status).toBe(401);
    expect(wrong.headers.get('set-cookie')).toBeNull();
    const strip = (problem: Record<string, unknown>) => ({ ...problem, requestId: undefined });
    expect(strip(await problemIn(wrong))).toEqual(strip(await problemIn(unknown)));
    expect(await auditRows(db)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ actor: 'grace', action: 'sign_in_refused' }),
        expect.objectContaining({ actor: 'nobody-here', action: 'sign_in_refused' }),
      ]),
    );
  });

  it('a session ends twelve hours after sign-in, on the app’s clock', async () => {
    await staffMember(db, 'hedy');
    const api = adminApi(db);
    const cookie = await signedIn(api, 'hedy');

    api.advance(TWELVE_HOURS_MS - 1000);
    expect((await api.send('GET', '/admin/session', { cookie })).status).toBe(200);
    api.advance(1000);
    expect((await api.send('GET', '/admin/session', { cookie })).status).toBe(401);
  });

  it('ADR 0141: a sign-in deletes the sessions that have ended, whoever held them, and keeps the open ones', async () => {
    await staffMember(db, 'early');
    await staffMember(db, 'later');
    const api = adminApi(db);
    await signedIn(api, 'early');
    api.advance(TWELVE_HOURS_MS - 1);
    const open = await signedIn(api, 'later');
    await api.settled();
    api.advance(1);

    await signedIn(api, 'later');
    await api.settled();

    const { rows } = await db.staffPool.query(
      `SELECT handle FROM staff_sessions WHERE handle IN ('early', 'later')`,
    );
    expect(rows).toEqual([{ handle: 'later' }, { handle: 'later' }]);
    expect((await api.send('GET', '/admin/session', { cookie: open })).status).toBe(200);
  });

  it('a write from another origin, or with none, is refused before anything is read', async () => {
    await staffMember(db, 'ida');
    const api = adminApi(db);
    const body = { handle: 'ida', password: PASSWORD };

    const elsewhere = await api.send('POST', '/admin/session', {
      body,
      origin: 'https://evil.example',
    });
    const none = await api.send('POST', '/admin/session', { body, origin: null });

    expect([elsewhere.status, none.status]).toEqual([403, 403]);
    expect(elsewhere.headers.get('set-cookie')).toBeNull();
    const cookie = await signedIn(api, 'ida');
    const signOut = await api.send('DELETE', '/admin/session', { cookie, origin: null });
    expect(signOut.status).toBe(403);
    expect((await api.send('GET', '/admin/session', { cookie, origin: null })).status).toBe(200);
  });

  it('a staff cookie is nobody on a player’s path, and a player’s token is nobody under /admin', async () => {
    await staffMember(db, 'joan');
    const api = adminApi(db);
    const cookie = await signedIn(api, 'joan');
    const guest = await api.send('POST', '/auth/guest', {
      body: { deviceId: 'device-0001', deviceSecret: 'a'.repeat(43) },
    });
    const { session } = (await guest.json()) as { session: { token: string } };

    expect((await api.send('GET', '/me', { cookie })).status).toBe(401);
    expect((await api.send('GET', '/admin/session', { bearer: session.token })).status).toBe(401);
    expect((await api.send('GET', '/admin/review-queue', { bearer: session.token })).status).toBe(
      401,
    );
  });

  it('sign-out clears the cookie, deletes the session and is recorded', async () => {
    await staffMember(db, 'kay');
    const api = adminApi(db);
    const cookie = await signedIn(api, 'kay');

    const response = await api.send('DELETE', '/admin/session', { cookie });

    expect(response.status).toBe(204);
    expect(response.headers.get('set-cookie')).toMatch(/^staff_session=; .*Max-Age=0/);
    expect((await api.send('GET', '/admin/session', { cookie })).status).toBe(401);
    const { rows } = await db.staffPool.query(`SELECT 1 FROM staff_sessions WHERE handle = 'kay'`);
    expect(rows).toEqual([]);
    expect(await auditRows(db)).toContainEqual(
      expect.objectContaining({ actor: 'kay', action: 'sign_out' }),
    );
  });

  it('a disabled member cannot sign in, and their open session ends', async () => {
    await staffMember(db, 'lise');
    const api = adminApi(db);
    const cookie = await signedIn(api, 'lise');

    expect(await runStaff(['disable', 'lise'], staffEnv(), () => undefined, noPassword)).toBe(0);

    expect((await api.send('GET', '/admin/session', { cookie })).status).toBe(401);
    const again = await api.send('POST', '/admin/session', {
      body: { handle: 'lise', password: PASSWORD },
    });
    expect(again.status).toBe(401);
  });

  it('ten refused passwords in ten minutes lock a handle, even for the right password', async () => {
    await staffMember(db, 'mary');
    const api = adminApi(db);
    const attempt = (password: string) =>
      api.send('POST', '/admin/session', { body: { handle: 'mary', password } });

    expect((await attempt(PASSWORD)).status).toBe(200);
    for (let i = 0; i < 10; i += 1) expect((await attempt('wrong')).status).toBe(401);
    const locked = await attempt(PASSWORD);

    expect(locked.status).toBe(429);
    expect(locked.headers.get('retry-after')).toBe('600');
    expect(locked.headers.get('set-cookie')).toBeNull();
    api.advance(10 * 60_000);
    expect((await attempt(PASSWORD)).status).toBe(200);
  });

  it('fourteen wrong passwords at once for one handle: ten are checked, four are locked out', async () => {
    await staffMember(db, 'peggy');
    const api = adminApi(db);

    const responses = await inParallel(14, () =>
      api.send('POST', '/admin/session', { body: { handle: 'peggy', password: 'wrong' } }),
    );

    const statuses = responses.map((response) => response.status);
    expect(statuses.filter((status) => status === 401)).toHaveLength(10);
    expect(statuses.filter((status) => status === 429)).toHaveLength(4);
    const rows = (await auditRows(db)).filter((row) => row.actor === 'peggy');
    expect(rows.filter((row) => row.action === 'sign_in_attempt')).toHaveLength(10);
    // A locked-out try is recorded too, and never counted as an attempt.
    expect(rows.filter((row) => row.action === 'sign_in_refused')).toHaveLength(14);
  });

  it('`staff password` lifts the lock: attempts before it no longer count', async () => {
    await staffMember(db, 'queenie');
    const api = adminApi(db);
    const attempt = (password: string) =>
      api.send('POST', '/admin/session', { body: { handle: 'queenie', password } });
    for (let i = 0; i < 10; i += 1) await attempt('wrong');
    expect((await attempt(PASSWORD)).status).toBe(429);

    await changeStaff(createDb(db.staffPool), 'queenie', { password: 'a new and longer password' });
    // The reset is stamped by the database's real clock, which is past the tests' fixed one: the
    // API's clock moves a minute beyond it, so the next attempt falls after the reset.
    api.advance(Date.now() - NOW + 60_000);

    expect((await attempt('a new and longer password')).status).toBe(200);
  });

  it('the thirty-first sign-in from one address in ten minutes is refused, whatever the handle', async () => {
    const api = adminApi(db);
    const attempt = (i: number) =>
      api.send('POST', '/admin/session', {
        body: { handle: `nobody-${String(i)}`, password: 'wrong' },
      });

    for (let i = 0; i < 30; i += 1) expect((await attempt(i)).status).toBe(401);

    expect((await attempt(30)).status).toBe(429);
  });

  it('sign-in waits for the admin role to be checked', async () => {
    await staffMember(db, 'rosa');
    const api = adminApi(db, ORIGIN, false);

    const response = await api.send('POST', '/admin/session', {
      body: { handle: 'rosa', password: PASSWORD },
    });

    expect(response.status).toBe(503);
    expect(response.headers.get('set-cookie')).toBeNull();
  });

  it('no password, token or hash reaches the audit log or a log line', async () => {
    const api = adminApi(db);
    await staffMember(db, 'nina');
    const cookie = await signedIn(api, 'nina');
    await api.send('POST', '/admin/session', { body: { handle: 'nina', password: 'a wrong one' } });
    const token = cookie.slice('staff_session='.length);

    const written = JSON.stringify([await auditRows(db), api.logger.logged]);

    for (const secret of [PASSWORD, 'a wrong one', token]) expect(written).not.toContain(secret);
  });
});

describe('the staff command', () => {
  it('adds a member who can then sign in, and records it as the cli', async () => {
    const lines: string[] = [];
    const code = await runStaff(
      ['add', 'olga', '--role', 'admin'],
      staffEnv(),
      (line) => lines.push(line),
      () => Promise.resolve(PASSWORD),
    );

    expect(code).toBe(0);
    expect(lines.join('\n')).not.toContain(PASSWORD);
    const api = adminApi(db);
    expect(await signedIn(api, 'olga')).toMatch(/^staff_session=/);
    expect(await auditRows(db)).toContainEqual(
      expect.objectContaining({
        actor: 'cli',
        action: 'staff_add',
        detail: { handle: 'olga', role: 'admin' },
      }),
    );
  });

  it('refuses a short password, a second member of the same handle and a role it does not know', async () => {
    const run = (argv: string[], password = PASSWORD) =>
      runStaff(
        argv,
        staffEnv(),
        () => undefined,
        () => Promise.resolve(password),
      );

    expect(await run(['add', 'pat', '--role', 'reviewer'], 'too short')).toBe(1);
    expect(await run(['add', 'pat', '--role', 'owner'])).toBe(1);
    expect(await run(['add', 'pat', '--role', 'reviewer'])).toBe(0);
    expect(await run(['add', 'pat', '--role', 'reviewer'])).toBe(1);
  });

  it('a new password replaces the old one and ends open sessions', async () => {
    await staffMember(db, 'quinn');
    const api = adminApi(db);
    const cookie = await signedIn(api, 'quinn');

    const code = await runStaff(
      ['password', 'quinn'],
      staffEnv(),
      () => undefined,
      () => Promise.resolve('a brand new passphrase'),
    );

    expect(code).toBe(0);
    expect((await api.send('GET', '/admin/session', { cookie })).status).toBe(401);
    const old = await api.send('POST', '/admin/session', {
      body: { handle: 'quinn', password: PASSWORD },
    });
    const fresh = await api.send('POST', '/admin/session', {
      body: { handle: 'quinn', password: 'a brand new passphrase' },
    });
    expect([old.status, fresh.status]).toEqual([401, 200]);
  });
});

describe('the two database roles (ADR 0111)', () => {
  it('DLY-08: the application’s role cannot publish, retire, or read staff', async () => {
    const refused = (sql: string) => codeOf(db.pool.query(sql));

    expect(
      await refused(
        `INSERT INTO content_publications (kind, id, version, published, reviewer) VALUES ('question', 'x', 1, '{}', 'ada')`,
      ),
    ).toBe(INSUFFICIENT_PRIVILEGE);
    expect(await refused(`UPDATE content_items SET retired_at = now()`)).toBe(
      INSUFFICIENT_PRIVILEGE,
    );
    for (const table of ['staff', 'staff_sessions', 'admin_audit_log', 'content_rejections']) {
      expect(await refused(`SELECT 1 FROM ${table}`), table).toBe(INSUFFICIENT_PRIVILEGE);
    }
  });

  it('the admin role holds exactly these grants, so the audit log and decisions are append-only', async () => {
    const { rows } = await db.staffPool.query<{ grant: string }>(
      `SELECT table_name || ': ' || string_agg(privilege_type, ', ' ORDER BY privilege_type) AS grant
         FROM (SELECT table_name, privilege_type FROM information_schema.role_table_grants
                WHERE grantee = 'app_admin_runtime'
               UNION ALL
               SELECT table_name, privilege_type || ' (' || column_name || ')'
                 FROM information_schema.role_column_grants
                WHERE grantee = 'app_admin_runtime'
                  AND (table_name, privilege_type) NOT IN (
                    SELECT table_name, privilege_type FROM information_schema.role_table_grants
                     WHERE grantee = 'app_admin_runtime')) g
        GROUP BY table_name ORDER BY table_name`,
    );

    expect(rows.map((row) => row.grant)).toEqual([
      'admin_audit_log: INSERT, SELECT',
      'content_items: SELECT, UPDATE (retired_at)',
      'content_publications: INSERT, SELECT',
      'content_rejections: INSERT, SELECT',
      'content_versions: INSERT, SELECT',
      'media_assets: INSERT, SELECT',
      'staff: INSERT, SELECT, UPDATE (disabled_at), UPDATE (password_hash)',
      'staff_sessions: DELETE, INSERT, SELECT',
    ]);
    expect(await codeOf(db.staffPool.query(`DELETE FROM admin_audit_log`))).toBe(
      INSUFFICIENT_PRIVILEGE,
    );
    expect(await codeOf(db.staffPool.query(`UPDATE admin_audit_log SET actor = 'x'`))).toBe(
      INSUFFICIENT_PRIVILEGE,
    );
  });

  it('the start-up role check passes the admin role: it cannot change the schema', async () => {
    expect(await checkApplicationRole(db.staffPool, 2_000)).toBe('ok');
  });

  it('a publication cannot name someone who is not staff', async () => {
    await db.pool.query(`INSERT INTO content_items (kind, id) VALUES ('question', 'keyed')`);
    await db.pool.query(
      `INSERT INTO content_versions (kind, id, version, file, file_hash) VALUES ('question', 'keyed', 1, '{}', 'h')`,
    );

    const code = await codeOf(
      db.staffPool.query(
        `INSERT INTO content_publications (kind, id, version, published, reviewer) VALUES ('question', 'keyed', 1, '{}', 'not-staff')`,
      ),
    );

    expect(code).toBe('23503');
  });
});

function staffEnv(): NodeJS.ProcessEnv {
  return { ADMIN_DATABASE_URL: db.staffUrl };
}

const noPassword = (): Promise<string> => Promise.reject(new Error('no password is asked for'));
