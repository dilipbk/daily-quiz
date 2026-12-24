import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import {
  completionFixture,
  completionResultFixture,
  firstDailyProgressFixture,
  gameRulesFixture,
} from '@repo/contracts/fixtures';
import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { api } from '../../lib/api';
import { clearPlayerData, queryClient } from '../../lib/api/query-client';
import { storage } from '../../lib/storage';
import { keepRecord, settle, type NewRecord } from './outbox';
import { progressQuery, useOptimisticProgress } from './progress';

jest.mock('expo-secure-store', () => ({
  getItemAsync: () => Promise.resolve(null),
  setItemAsync: () => Promise.resolve(),
  deleteItemAsync: () => Promise.resolve(),
}));

// The server's progress: a 1-day streak credited on 21 November, 22 XP, all of it that day.
const server = firstDailyProgressFixture;

const pending = (creditedDate: string, xp: number): NewRecord => ({
  sessionId: `session-${creditedDate}-${String(xp)}`,
  playerId: 'player-1',
  idempotencyKey: `key-${creditedDate}-${String(xp)}`,
  completion: completionFixture,
  date: creditedDate,
  creditedDate,
  domain: 'geography',
  marks: [true],
  elapsedMs: 1000,
  xp,
});

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);
const optimistic = async (date = '2026-11-21') =>
  (await renderHook(() => useOptimisticProgress(date), { wrapper })).result.current;

beforeEach(() => {
  jest.spyOn(api, 'call').mockImplementation(() => new Promise(() => undefined));
  queryClient.setQueryData(progressQuery().queryKey, server);
});

afterEach(() => {
  jest.restoreAllMocks();
  clearPlayerData();
  queryClient.clear();
  storage.remove('gameRules');
});

describe("the app's own streak and XP before the server's (STK-02, XP-04)", () => {
  it("is the server's when nothing waits", async () => {
    expect(await optimistic()).toEqual(server);
  });

  it('adds a day for each day waiting to be sent', async () => {
    keepRecord(pending('2026-11-22', 20));
    keepRecord(pending('2026-11-23', 20));
    expect((await optimistic())?.streak).toMatchObject({
      current: 3,
      best: 3,
      lastCreditedDate: '2026-11-23',
    });
  });

  it('adds one day for a Daily 5 and a Global Daily of the same date (D5-02)', async () => {
    keepRecord({ ...pending('2026-11-22', 20), source: 'daily_5' });
    const { streak } = (await optimistic()) ?? server;
    expect(streak).toMatchObject({ current: 2, lastCreditedDate: '2026-11-22' });
    keepRecord(pending('2026-11-22', 30));
    const both = await optimistic();
    expect(both?.streak).toEqual(streak);
    expect(both?.xp.total).toBe(server.xp.total + 50);
  });

  it('adds at most 100 XP to a local day while its sessions wait (XP-04)', async () => {
    keepRecord(pending('2026-11-21', 80));
    keepRecord(pending('2026-11-21', 81));
    keepRecord(pending('2026-11-22', 60));
    const { xp } = (await optimistic()) ?? server;
    // 22 validated, then 100 for the 21st and 60 for the 22nd.
    expect(xp.total).toBe(182);
    // `asOfDate` is the 21st: only its capped XP fills today's ring.
    expect(xp.today).toBe(122);
  });

  it("shows only the device's date once it is past the server's (XP-03)", async () => {
    expect((await optimistic('2026-11-22'))?.xp).toEqual({ total: 22, today: 0 });
    keepRecord(pending('2026-11-22', 30));
    expect((await optimistic('2026-11-22'))?.xp).toEqual({ total: 52, today: 30 });
  });

  it('takes the cap the server last sent in its rules', async () => {
    keepRecord(pending('2026-11-21', 80));
    const capped = { ...gameRulesFixture.xp, offlineDailyCap: 50 };
    storage.set('gameRules', JSON.stringify({ ...gameRulesFixture, xp: capped }));
    expect((await optimistic())?.xp.total).toBe(72);
    // Rules that don't parse leave the built-in cap of 100.
    storage.set('gameRules', '{"xp":{}}');
    expect((await optimistic())?.xp.total).toBe(102);
  });

  it('adds nothing for a session the server has answered, or refused', async () => {
    keepRecord(pending('2026-11-22', 20));
    keepRecord(pending('2026-11-23', 20));
    await act(() => {
      settle('session-2026-11-22-20', { result: completionResultFixture }, 'key-2026-11-22-20');
      settle('session-2026-11-23-20', { refusal: 'not_found' }, 'key-2026-11-23-20');
    });
    expect(await optimistic()).toEqual(server);
  });
});
