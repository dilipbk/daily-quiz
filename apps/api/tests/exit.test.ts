import { afterEach, describe, expect, it, vi } from 'vitest';
import { POOLS_END_MS, closeBeforeExit } from '../src/exit.ts';
import { REPORTER_CLOSE_MS } from '../src/observability/reporter.ts';
import { SHUTDOWN_DEADLINE_MS } from '../src/server.ts';

// What the API does between the server's stop and the exit (ADR 0087): close the pools and let
// the reporter send what it holds, inside Fly's kill_timeout, after which the process is killed.
const FLY_KILL_TIMEOUT_MS = 5_000;

afterEach(() => {
  vi.useRealTimers();
});

/** A close that takes exactly the time it is given, as Sentry's does with nothing sent. */
const slowReporter = {
  close: (timeoutMs: number) =>
    new Promise<void>((resolve) => {
      setTimeout(resolve, timeoutMs);
    }),
};

describe('closeBeforeExit', () => {
  it('with pools that never close and a reporter that takes its budget, the stop fits the kill timeout', async () => {
    vi.useFakeTimers();
    const neverEnds = { end: () => new Promise<void>(() => undefined) };
    let closed = false;
    void closeBeforeExit(neverEnds, slowReporter).then(() => {
      closed = true;
    });

    await vi.advanceTimersByTimeAsync(499);
    expect(closed).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(closed).toBe(true);
    // The whole stop: the server's deadline, then the longer of the two closes, 4.5 s in all.
    expect(SHUTDOWN_DEADLINE_MS + Math.max(POOLS_END_MS, REPORTER_CLOSE_MS)).toBe(4_500);
    expect(4_500).toBeLessThan(FLY_KILL_TIMEOUT_MS);
  });

  it('a pool or reporter that fails still lets the process exit', async () => {
    await expect(
      closeBeforeExit(
        { end: () => Promise.reject(new Error('end failed')) },
        { close: () => Promise.reject(new Error('close failed')) },
      ),
    ).resolves.toBeUndefined();
  });
});
