import { afterEach, beforeEach, expect, it, jest } from '@jest/globals';
import type { Progress } from '@repo/contracts';
import { onlineManager } from '@tanstack/react-query';

import { api } from '../../lib/api';
import { ApiError } from '../../lib/api/api-error';
import { clearPlayerData, goalStore, queryClient } from '../../lib/api/query-client';
import { showToast } from '../shell';
import { pickGoal, sendPendingGoal } from './goal';

const call = jest.spyOn(api, 'call');
jest.mock('../shell', () => ({ showToast: jest.fn() }));
const toast = jest.mocked(showToast);
const answered = (status: number) => new ApiError('refused', 'Refused', { status });
const regular = { tier: 'regular', target: 50 } as const;

beforeEach(() => {
  queryClient.setQueryData(['progress'], { dailyGoal: regular });
});
afterEach(() => {
  goalStore.remove('pendingDailyGoal');
  queryClient.clear();
  call.mockReset();
  toast.mockClear();
  jest.useRealTimers();
});

it('keeps a goal the server did not take, to send again', async () => {
  call.mockRejectedValue(new TypeError('Network request failed'));
  pickGoal('serious');
  await sendPendingGoal();
  expect(goalStore.getString('pendingDailyGoal')).toBe('serious');
});

it('forgets a goal once the server has it', async () => {
  call.mockResolvedValue({});
  goalStore.set('pendingDailyGoal', 'casual');
  await sendPendingGoal();
  expect(call).toHaveBeenCalledWith(expect.anything(), { body: { dailyGoal: 'casual' } });
  expect(goalStore.getString('pendingDailyGoal')).toBeUndefined();
});

it('keeps a newer pick made while an older one was sending', async () => {
  let land: (value: unknown) => void = () => undefined;
  call.mockReturnValue(new Promise((resolve) => (land = resolve)));
  goalStore.set('pendingDailyGoal', 'casual');
  const sending = sendPendingGoal();
  goalStore.set('pendingDailyGoal', 'serious');
  land({});
  await sending;
  expect(goalStore.getString('pendingDailyGoal')).toBe('serious');
});

it('holds the confirmed goal in the cache before the pick goes, so the ring never steps back', async () => {
  let land: (value: unknown) => void = () => undefined;
  call.mockReturnValueOnce(new Promise((resolve) => (land = resolve)));
  goalStore.set('pendingDailyGoal', 'serious');
  const sending = sendPendingGoal();
  land({});
  await Promise.resolve();
  await Promise.resolve();
  // The refetch has not answered: the goal shown comes from the cache alone.
  expect(goalStore.getString('pendingDailyGoal')).toBeUndefined();
  expect(queryClient.getQueryData<Progress>(['progress'])?.dailyGoal).toEqual({
    tier: 'serious',
    target: 100,
  });
  await sending;
});

it('drops a goal the server refuses, says so and shows the server’s goal again', async () => {
  call.mockRejectedValue(answered(400));
  const refetch = jest.spyOn(queryClient, 'invalidateQueries');
  goalStore.set('pendingDailyGoal', 'serious');
  await sendPendingGoal();
  expect(goalStore.getString('pendingDailyGoal')).toBeUndefined();
  expect(toast).toHaveBeenCalledWith(
    expect.objectContaining({ kind: 'error', message: 'We couldn’t change your goal. Try again.' }),
  );
  expect(refetch).toHaveBeenCalledWith({ queryKey: ['progress'] });
  refetch.mockRestore();
});

it.each([408, 429])('keeps a goal answered %i, to send again', async (status) => {
  call.mockRejectedValue(answered(status));
  goalStore.set('pendingDailyGoal', 'serious');
  await sendPendingGoal();
  expect(goalStore.getString('pendingDailyGoal')).toBe('serious');
  expect(toast).not.toHaveBeenCalled();
});

it('tries a goal again after a server error while online', async () => {
  jest.useFakeTimers();
  onlineManager.setOnline(true);
  call.mockRejectedValueOnce(answered(503)).mockResolvedValueOnce({});
  goalStore.set('pendingDailyGoal', 'serious');
  await sendPendingGoal();
  expect(goalStore.getString('pendingDailyGoal')).toBe('serious');
  await jest.advanceTimersByTimeAsync(30_000);
  expect(call).toHaveBeenCalledTimes(2);
  expect(goalStore.getString('pendingDailyGoal')).toBeUndefined();
});

it('never gives one player’s pick to the next', async () => {
  call.mockRejectedValue(new TypeError('Network request failed'));
  pickGoal('serious');
  await sendPendingGoal();
  clearPlayerData();
  call.mockReset();
  await sendPendingGoal();
  expect(goalStore.getString('pendingDailyGoal')).toBeUndefined();
  expect(call).not.toHaveBeenCalled();
});
