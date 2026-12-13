import { adminEdit, adminReviewQueue, adminSignOut, adminWhoAmI } from '@repo/contracts/admin';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, call } from './api.ts';

const answer = (status: number, body?: unknown) =>
  vi.fn<typeof fetch>(() =>
    Promise.resolve(
      new Response(body === undefined ? null : JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
      }),
    ),
  );

const session = { handle: 'ada', role: 'admin', expiresAt: '2026-12-13T20:00:00.000Z' };

afterEach(() => vi.unstubAllGlobals());

describe('call', () => {
  it('asks the endpoint on the same origin with the cookie, and answers the parsed body', async () => {
    const fetched = answer(200, { ...session, extra: 'dropped' });
    vi.stubGlobal('fetch', fetched);

    expect(await call(adminWhoAmI)).toEqual(session);
    expect(fetched).toHaveBeenCalledWith(
      '/admin/session',
      expect.objectContaining({ method: 'GET', credentials: 'same-origin' }),
    );
  });

  it('fills the path, and sends the query and the body', async () => {
    const fetched = answer(200, { version: 3, added: true });
    vi.stubGlobal('fetch', fetched);

    await call(adminEdit, {
      params: { kind: 'question', id: 'capital-canberra' },
      body: { file: { id: 'capital-canberra' }, baseVersion: 2 },
    });
    expect(fetched).toHaveBeenCalledWith(
      '/admin/content/question/capital-canberra/versions',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ file: { id: 'capital-canberra' }, baseVersion: 2 }),
      }),
    );

    fetched.mockResolvedValueOnce(Response.json({ items: [], nextCursor: null, waiting: 0 }));
    await call(adminReviewQueue, { query: { limit: 2, cursor: undefined, kind: 'quiz' } });
    expect(fetched).toHaveBeenLastCalledWith(
      '/admin/review-queue?limit=2&kind=quiz',
      expect.anything(),
    );
  });

  it('answers nothing for a 204', async () => {
    vi.stubGlobal('fetch', answer(204));
    await expect(call(adminSignOut)).resolves.toBeUndefined();
  });

  it('refuses a body the endpoint’s schema does not accept', async () => {
    vi.stubGlobal('fetch', answer(200, { handle: 'ada', role: 'owner', expiresAt: 'soon' }));
    await expect(call(adminWhoAmI)).rejects.toThrow();
  });

  it('throws the problem’s status, code and detail', async () => {
    vi.stubGlobal(
      'fetch',
      answer(409, {
        type: '/problems/content_conflict',
        title: 'Conflict',
        status: 409,
        code: 'content_conflict',
        detail: 'Version 2 is no longer its newest.',
      }),
    );
    const error = await call(adminWhoAmI).catch((thrown: unknown) => thrown);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 409,
      code: 'content_conflict',
      message: 'Version 2 is no longer its newest.',
    });
  });

  it('SEC-01: never reads or writes script-readable storage', async () => {
    const used = vi.spyOn(Storage.prototype, 'setItem');
    vi.stubGlobal('fetch', answer(200, session));
    await call(adminWhoAmI);
    expect(used).not.toHaveBeenCalled();
    expect(document.cookie).toBe('');
  });
});
