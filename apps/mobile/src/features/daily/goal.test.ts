import { afterEach, expect, it, jest } from '@jest/globals';

import { api } from '../../lib/api';
import { storage } from '../../lib/storage';
import { pickGoal, sendPendingGoal } from './goal';

const call = jest.spyOn(api, 'call');
afterEach(() => {
  storage.remove('pendingDailyGoal');
  call.mockReset();
});

it('keeps a goal the server did not take, to send again', async () => {
  call.mockRejectedValue(new TypeError('Network request failed'));
  pickGoal('serious');
  await sendPendingGoal();
  expect(storage.getString('pendingDailyGoal')).toBe('serious');
});

it('forgets a goal once the server has it', async () => {
  call.mockResolvedValue({});
  storage.set('pendingDailyGoal', 'casual');
  await sendPendingGoal();
  expect(call).toHaveBeenCalledWith(expect.anything(), { body: { dailyGoal: 'casual' } });
  expect(storage.getString('pendingDailyGoal')).toBeUndefined();
});

it('keeps a newer pick made while an older one was sending', async () => {
  let land: (value: unknown) => void = () => undefined;
  call.mockReturnValue(new Promise((resolve) => (land = resolve)));
  storage.set('pendingDailyGoal', 'casual');
  const sending = sendPendingGoal();
  storage.set('pendingDailyGoal', 'serious');
  land({});
  await sending;
  expect(storage.getString('pendingDailyGoal')).toBe('serious');
});
