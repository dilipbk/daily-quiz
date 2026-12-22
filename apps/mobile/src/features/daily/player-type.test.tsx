import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { Today } from '@repo/contracts';
import { completionFixture, todayFixtures } from '@repo/contracts/fixtures';
import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { api } from '../../lib/api';
import { clearPlayerData, queryClient } from '../../lib/api/query-client';
import { keepRecord } from '../sync/outbox';
import { usePlayerType } from './player-type';

jest.mock('expo-secure-store', () => ({}));

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);
const typeOn = async (date: string) =>
  (await renderHook(() => usePlayerType(date), { wrapper })).result.current;
const answer = (today: Today) => {
  queryClient.setQueryData(['today'], today);
};
/** A Global Daily finished on this device, not sent yet. */
const finishDaily = (date: string, source: 'global_daily' | 'daily_5' = 'global_daily') =>
  keepRecord({
    source,
    sessionId: `session-${date}`,
    idempotencyKey: `key-${date}`,
    completion: completionFixture,
    date,
    creditedDate: date,
    domain: 'science',
    marks: [true],
    elapsedMs: 41_000,
    xp: 12,
  });

beforeEach(() => {
  jest.spyOn(api, 'call').mockImplementation(() => new Promise(() => undefined));
});
afterEach(() => {
  jest.restoreAllMocks();
  clearPlayerData();
  queryClient.clear();
});

describe('the player type on this device (ADR 0136)', () => {
  it('is none with no data, and the type of the answer once there is one', async () => {
    const { result } = await renderHook(() => usePlayerType('2026-11-21'), { wrapper });
    expect(result.current).toBeUndefined();
    await act(() => {
      answer(todayFixtures.occasional);
    });
    await waitFor(() => {
      expect(result.current).toBe('occasional');
    });
  });

  it('holds for its date, whatever is played or answered, and changes on the next', async () => {
    answer(todayFixtures.firstDay);
    const { result } = await renderHook(() => usePlayerType('2026-11-21'), { wrapper });
    expect(result.current).toBe('first_day');
    await act(() => {
      finishDaily('2026-11-21');
      answer({ ...todayFixtures.building, playedDates: ['2026-11-21'], daysPlayed: 1 });
    });
    expect(result.current).toBe('first_day');
    // After a restart too.
    expect(await typeOn('2026-11-21')).toBe('first_day');
    expect(await typeOn('2026-11-22')).toBe('building');
  });

  it('counts a day finished offline, which the kept answer does not know', async () => {
    answer(todayFixtures.firstDay);
    finishDaily('2026-11-21');
    expect(await typeOn('2026-11-22')).toBe('building');
  });

  it('counts a day for a Daily 5, but no finished Global Daily (D5-02)', async () => {
    answer(todayFixtures.firstDay);
    finishDaily('2026-11-21', 'daily_5');
    expect(await typeOn('2026-11-22')).toBe('first_day');
    answer({ ...todayFixtures.occasional, playedDates: [] });
    expect(await typeOn('2026-11-23')).toBe('occasional');
  });

  it('goes with the player it was worked out for', async () => {
    answer(todayFixtures.returning);
    expect(await typeOn('2026-11-21')).toBe('returning');
    clearPlayerData();
    answer(todayFixtures.firstDay);
    expect(await typeOn('2026-11-21')).toBe('first_day');
  });
});
