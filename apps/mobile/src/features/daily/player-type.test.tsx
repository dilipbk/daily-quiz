import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { endpoints, type Today } from '@repo/contracts';
import {
  completionFixture,
  completionResultFixture,
  todayFixtures,
} from '@repo/contracts/fixtures';
import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { api } from '../../lib/api';
import { clearPlayerData, queryClient } from '../../lib/api/query-client';
import { keepRecord, readRecords, settle } from '../sync/outbox';
import { syncOutbox } from '../sync/send';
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

  describe('once a synced day has left the outbox (STK-01)', () => {
    const monday = '2026-11-23';
    const wednesday = '2026-11-25';
    const result = { ...completionResultFixture, creditedDate: monday };
    const onWednesday = async () => {
      jest.spyOn(Date, 'now').mockReturnValue(Date.parse(`${wednesday}T18:00:00Z`));
      await act(() => syncOutbox());
      expect(readRecords()).toEqual([]);
    };

    it('still counts it when no new answer has come since', async () => {
      answer(todayFixtures.firstDay);
      jest
        .spyOn(api, 'call')
        .mockImplementation((to: { id: string }) =>
          to.id === endpoints.completeSession.id
            ? Promise.resolve(result)
            : Promise.reject(new Error('Offline.')),
        );
      finishDaily(monday);
      await act(() => syncOutbox());
      expect(queryClient.getQueryState(['today'])?.isInvalidated).toBe(true);
      expect(queryClient.getQueryData(['today'])).toMatchObject({
        playedDates: [monday],
        daysPlayed: 1,
        globalDailyFinished: true,
      });
      await onWednesday();
      expect(await typeOn(wednesday)).toBe('occasional');
    });

    it('still counts it when the app was closed before the kept answer was written', async () => {
      finishDaily(monday);
      settle(`session-${monday}`, { result }, `key-${monday}`);
      answer(todayFixtures.firstDay);
      await onWednesday();
      expect(await typeOn(wednesday)).toBe('occasional');
    });
  });

  describe('a day the server already counts', () => {
    // Six days played, one of them yesterday: a seventh would end "building".
    const six = { ...todayFixtures.building, playedDates: ['2026-11-20'], daysPlayed: 6 };
    const sync = (creditedDate: string) => {
      finishDaily('2026-11-21');
      const result = { ...completionResultFixture, creditedDate };
      settle('session-2026-11-21', { result }, 'key-2026-11-21');
      answer(six);
    };

    it('is not counted again when it is more than 30 days old (ADR 0139)', async () => {
      sync('2026-10-10');
      expect(await typeOn('2026-11-21')).toBe('building');
      await act(() => syncOutbox());
      expect(queryClient.getQueryData(['today'])).toEqual(six);
    });

    it('is the date the server credited, not the device’s', async () => {
      sync('2026-11-20');
      expect(await typeOn('2026-11-21')).toBe('building');
    });
  });

  it('counts no day for a completion the server refused', async () => {
    answer(todayFixtures.firstDay);
    finishDaily('2026-11-21');
    settle('session-2026-11-21', { refusal: 'not_found' }, 'key-2026-11-21');
    expect(await typeOn('2026-11-22')).toBe('first_day');
  });

  it('goes with the player it was worked out for', async () => {
    answer(todayFixtures.returning);
    expect(await typeOn('2026-11-21')).toBe('returning');
    clearPlayerData();
    answer(todayFixtures.firstDay);
    expect(await typeOn('2026-11-21')).toBe('first_day');
  });
});
