import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

import { reportError } from '../reporter';
import { storage } from '../storage';
import { getFlag, refreshFlags, resolveFlag } from './flags';

jest.mock('../reporter', () => ({ reportError: jest.fn() }));

const api = 'https://api.example.com';
const core = {
  version: 'v2',
  serverTime: '2026-12-15T09:00:00.000Z',
  minAppVersion: { ios: '0.0.0', android: '0.0.0' },
  updateUrl: {},
};
const answer = (flags: unknown, extra: object = {}) =>
  new Response(JSON.stringify({ ...core, flags, ...extra }), { headers: { ETag: '"v2"' } });

const fetchMock = jest.spyOn(globalThis, 'fetch');

beforeEach(() => {
  storage.clearAll();
});
afterEach(() => {
  fetchMock.mockReset();
});

describe('flags from GET /config (§18.6, ADR 0047)', () => {
  it('merges defaults, then remote, then overrides', () => {
    expect(resolveFlag('explore')).toBe(false);
    expect(resolveFlag('explore', '{"explore":true}')).toBe(true);
    expect(resolveFlag('explore', '{"explore":true}', '{"explore":false}')).toBe(false);
    expect(resolveFlag('explore', 'not json')).toBe(false);
  });

  it('stores the flags of a 200 and sends their ETag next time', async () => {
    fetchMock.mockResolvedValueOnce(answer({ explore: true }));
    await refreshFlags(api);
    expect(getFlag('explore')).toBe(true);

    fetchMock.mockResolvedValueOnce(new Response(null, { status: 304 }));
    await refreshFlags(api);
    expect(fetchMock).toHaveBeenLastCalledWith(
      `${api}/config`,
      expect.objectContaining({ headers: { 'If-None-Match': '"v2"' } }),
    );
    expect(getFlag('explore')).toBe(true);
  });

  it('drops a stale ETag when the server stops sending one', async () => {
    storage.set('configEtag', '"v1"');
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ ...core, flags: { explore: true } })),
    );
    await refreshFlags(api);

    fetchMock.mockResolvedValueOnce(answer({ explore: false }));
    await refreshFlags(api);
    expect(fetchMock).toHaveBeenLastCalledWith(
      `${api}/config`,
      expect.objectContaining({ headers: {} }),
    );
  });

  it('turns a feature off when the remote flag goes off', async () => {
    storage.set('flags', '{"explore":true}');
    fetchMock.mockResolvedValueOnce(answer({ explore: false }));
    await refreshFlags(api);
    expect(getFlag('explore')).toBe(false);
  });

  it('keeps the last good flags on a network error or a server error', async () => {
    storage.set('flags', '{"explore":true}');
    fetchMock.mockRejectedValueOnce(new TypeError('Network request failed'));
    await refreshFlags(api);
    fetchMock.mockResolvedValueOnce(new Response('', { status: 503 }));
    await refreshFlags(api);
    expect(getFlag('explore')).toBe(true);
    expect(reportError).not.toHaveBeenCalled();
  });

  it("still reads the flags when the tunables aren't ones this build knows", async () => {
    fetchMock.mockResolvedValueOnce(answer({ explore: true }, { tunables: { fromTheFuture: 1 } }));
    await refreshFlags(api);
    expect(getFlag('explore')).toBe(true);
  });

  it('keeps the last good flags and reports when the core does not parse', async () => {
    storage.set('flags', '{"explore":true}');
    fetchMock.mockResolvedValueOnce(answer('nonsense'));
    await refreshFlags(api);
    expect(getFlag('explore')).toBe(true);
    expect(reportError).toHaveBeenCalledTimes(1);
  });

  it('makes one request for two refreshes at once', async () => {
    fetchMock.mockResolvedValueOnce(answer({ explore: true }));
    await Promise.all([refreshFlags(api), refreshFlags(api)]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
