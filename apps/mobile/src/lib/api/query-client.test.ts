import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

import { ApiError } from './api-error';
import { queryClient } from './query-client';

/** Runs a query that always fails with `error`, and says when each attempt was made. */
async function attemptsAfter(error: Error) {
  const start = Date.now();
  const attempts: number[] = [];
  const settled = queryClient
    .query({
      queryKey: ['test'],
      // `query` turns retries off by default; a mounted query takes the client's policy.
      retry: queryClient.getDefaultOptions().queries?.retry,
      queryFn: () => {
        attempts.push(Date.now() - start);
        return Promise.reject(error);
      },
    })
    .catch(() => undefined);
  await jest.advanceTimersByTimeAsync(120_000);
  await settled;
  return attempts;
}

const refusal = (status: number, retryAfterSeconds?: number) =>
  new ApiError('refused', 'refused', { status, retryAfterSeconds });

beforeEach(() => {
  jest.useFakeTimers();
  jest.spyOn(Math, 'random').mockReturnValue(0.5);
});
afterEach(() => {
  queryClient.clear();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('the retry policy (SEC-06, ADR 0122)', () => {
  it.each([
    ['network_error', new ApiError('network_error', '')],
    ['timeout', new ApiError('timeout', '')],
    ['429', refusal(429)],
    ['502', refusal(502)],
    ['503', refusal(503)],
    ['504', refusal(504)],
  ])('SEC-06: %s is tried three times, half way into a growing wait', async (_, error) => {
    await expect(attemptsAfter(error)).resolves.toEqual([0, 500, 1500]);
  });

  it.each([
    ['400', refusal(400)],
    ['401', refusal(401)],
    ['404', refusal(404)],
    ['500', refusal(500)],
    ['a response that fails its schema', new ApiError('invalid_response', '', { status: 200 })],
    ['aborted', new ApiError('aborted', '')],
    ['a bug', new TypeError('undefined is not a function')],
  ])('SEC-06: %s is not retried', async (_, error) => {
    await expect(attemptsAfter(error)).resolves.toEqual([0]);
  });

  it('SEC-06: Retry-After sets the delay', async () => {
    await expect(attemptsAfter(refusal(429, 30))).resolves.toEqual([0, 30_000, 60_000]);
    queryClient.clear();
    await expect(attemptsAfter(refusal(503, 60))).resolves.toEqual([0, 60_000, 120_000]);
  });

  it('SEC-06: a Retry-After over 60 s is not waited for', async () => {
    await expect(attemptsAfter(refusal(429, 61))).resolves.toEqual([0]);
  });

  it('a mutation never retries', async () => {
    const mutationFn = jest.fn(() => Promise.reject(refusal(503)));
    const mutation = queryClient.getMutationCache().build(queryClient, { mutationFn });
    await expect(mutation.execute(undefined)).rejects.toThrow();
    await jest.advanceTimersByTimeAsync(120_000);
    expect(mutationFn).toHaveBeenCalledTimes(1);
  });
});
