import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from './api.ts';
import { authProvider } from './auth-provider.ts';

const signedIn = (role: 'admin' | 'reviewer') =>
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(() =>
      Promise.resolve(
        Response.json({ handle: 'ada', role, expiresAt: '2026-12-13T20:00:00.000Z' }),
      ),
    ),
  );
const signedOut = () =>
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(() =>
      Promise.resolve(
        Response.json(
          {
            type: '/problems/unauthenticated',
            title: 'Sign-in is required.',
            status: 401,
            code: 'unauthenticated',
          },
          { status: 401 },
        ),
      ),
    ),
  );

afterEach(() => vi.unstubAllGlobals());

describe('authProvider', () => {
  it('signs in with the handle and the password', async () => {
    signedIn('reviewer');
    await authProvider.login({ username: 'ada', password: 'correct horse battery' });
    expect(fetch).toHaveBeenCalledWith(
      '/admin/session',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ handle: 'ada', password: 'correct horse battery' }),
      }),
    );
  });

  it('names the signed-in staff member, and refuses a page with no session', async () => {
    signedIn('reviewer');
    await expect(authProvider.checkAuth({})).resolves.toBeUndefined();
    expect(await authProvider.getIdentity?.()).toMatchObject({ id: 'ada', fullName: 'ada' });
    signedOut();
    await expect(authProvider.checkAuth({})).rejects.toBeDefined();
  });

  it('ADM-01: shows the audit log to the admin staff role only', async () => {
    signedIn('reviewer');
    expect(await authProvider.canAccess?.({ resource: 'audit-log', action: 'list' })).toBe(false);
    expect(await authProvider.canAccess?.({ resource: 'review-queue', action: 'list' })).toBe(true);
    signedIn('admin');
    expect(await authProvider.canAccess?.({ resource: 'audit-log', action: 'list' })).toBe(true);
  });

  it('signs out on a 401 and on nothing else', async () => {
    await expect(
      authProvider.checkError(new ApiError(401, 'unauthenticated', '')),
    ).rejects.toBeInstanceOf(ApiError);
    await expect(
      authProvider.checkError(new ApiError(403, 'forbidden', '')),
    ).resolves.toBeUndefined();
    await expect(
      authProvider.checkError(new ApiError(409, 'content_conflict', '')),
    ).resolves.toBeUndefined();
  });

  it('ADM-01: reports a sign-out the server did not make, so the page never looks signed out', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>(() =>
        Promise.resolve(
          Response.json(
            { type: '/problems/internal', title: 'Down', status: 503 },
            { status: 503 },
          ),
        ),
      ),
    );
    await expect(authProvider.logout({})).rejects.toMatchObject({ status: 503 });
  });

  it('signs out even when the session has already ended', async () => {
    signedOut();
    await expect(authProvider.logout({})).resolves.toBeUndefined();
    expect(fetch).toHaveBeenCalledWith(
      '/admin/session',
      expect.objectContaining({ method: 'DELETE' }),
    );
  });
});
