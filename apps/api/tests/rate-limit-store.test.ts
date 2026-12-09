import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { MAX_KEYS, createMemoryStore } from '../src/rate-limit/store.ts';
import { NOW } from './support.ts';

const MINUTE = 60_000;
/** The counter that a new key shares when the store is full. */
const OVERFLOW = 'overflow:address:default';

// The limiter's counters: fixed windows aligned to the clock, in memory until BE-02 (ADR 0086).
describe('the memory store', () => {
  it('counts hits in one window and starts again in the next', async () => {
    const store = createMemoryStore();

    expect((await store.hit('k', MINUTE, NOW, OVERFLOW)).count).toBe(1);
    expect((await store.hit('k', MINUTE, NOW + 30_000, OVERFLOW)).count).toBe(2);
    expect((await store.hit('k', MINUTE, NOW + MINUTE - 1, OVERFLOW)).count).toBe(3);
    expect((await store.hit('k', MINUTE, NOW + MINUTE, OVERFLOW)).count).toBe(1);
    expect((await store.hit('k', MINUTE, NOW + MINUTE + 1, OVERFLOW)).count).toBe(2);
  });

  it('resetAtMs is the end of the aligned window', async () => {
    const store = createMemoryStore();

    // NOW is on a minute boundary, so the window of NOW + 20 s ends at NOW + 60 s.
    expect(await store.hit('k', MINUTE, NOW + 20_000, OVERFLOW)).toEqual({
      count: 1,
      resetAtMs: NOW + MINUTE,
    });
    expect(await store.hit('k', MINUTE, NOW + MINUTE - 1, OVERFLOW)).toEqual({
      count: 2,
      resetAtMs: NOW + MINUTE,
    });
    expect(await store.hit('k', MINUTE, NOW + MINUTE, OVERFLOW)).toEqual({
      count: 1,
      resetAtMs: NOW + 2 * MINUTE,
    });
    // A window of another length is aligned to its own length.
    expect(await store.hit('k', 1_000, NOW + 20_500, OVERFLOW)).toEqual({
      count: 1,
      resetAtMs: NOW + 21_000,
    });
  });

  it('keys are independent', async () => {
    const store = createMemoryStore();

    await store.hit('a', MINUTE, NOW, OVERFLOW);
    await store.hit('a', MINUTE, NOW, OVERFLOW);

    expect((await store.hit('b', MINUTE, NOW, OVERFLOW)).count).toBe(1);
    expect((await store.hit('a', MINUTE, NOW, OVERFLOW)).count).toBe(3);
    expect(store.size).toBe(2);
  });

  it('expired windows are dropped', async () => {
    const store = createMemoryStore();
    for (const key of ['a', 'b', 'c']) await store.hit(key, MINUTE, NOW, OVERFLOW);
    await store.hit('long', 10 * MINUTE, NOW, OVERFLOW);
    expect(store.size).toBe(4);

    // One minute on, the three one-minute windows have ended and the ten-minute one has not.
    await store.hit('d', MINUTE, NOW + MINUTE, OVERFLOW);

    expect(store.size).toBe(2);
    expect((await store.hit('long', 10 * MINUTE, NOW + MINUTE, OVERFLOW)).count).toBe(2);
  });

  it('at the cap, expired windows go first', async () => {
    const store = createMemoryStore({ maxKeys: 3 });
    await store.hit('old', MINUTE, NOW, OVERFLOW);
    await store.hit('live-1', MINUTE, NOW + MINUTE, OVERFLOW);
    await store.hit('live-2', MINUTE, NOW + MINUTE, OVERFLOW);

    // Full, but `old`'s window has ended: it makes room, and no live counter is touched.
    expect((await store.hit('new', MINUTE, NOW + MINUTE, OVERFLOW)).count).toBe(1);
    expect(store.size).toBe(3);
    expect((await store.hit('live-1', MINUTE, NOW + MINUTE, OVERFLOW)).count).toBe(2);
    expect((await store.hit('live-2', MINUTE, NOW + MINUTE, OVERFLOW)).count).toBe(2);
  });

  it('at the cap with every window live, a new key is counted in the overflow, and no live counter changes or disappears', async () => {
    const store = createMemoryStore({ maxKeys: 3 });
    for (const key of ['a', 'b', 'c']) await store.hit(key, MINUTE, NOW, OVERFLOW);

    // Each new key is a hit on the one shared overflow counter of its window length.
    expect(await store.hit('d', MINUTE, NOW + 1_000, OVERFLOW)).toEqual({
      count: 1,
      resetAtMs: NOW + MINUTE,
      overflow: true,
    });
    expect(await store.hit('e', MINUTE, NOW + 2_000, OVERFLOW)).toEqual({
      count: 2,
      resetAtMs: NOW + MINUTE,
      overflow: true,
    });
    expect((await store.hit('d', MINUTE, NOW + 59_999, OVERFLOW)).count).toBe(3);

    // The overflow holds no key: the store stays at its cap, and each live key keeps its own count.
    expect(store.size).toBe(3);
    for (const key of ['a', 'b', 'c']) {
      expect(await store.hit(key, MINUTE, NOW + 59_999, OVERFLOW), key).toEqual({
        count: 2,
        resetAtMs: NOW + MINUTE,
      });
    }
  });

  it('at the cap, each overflow key is a counter of its own: kinds and buckets never share one', async () => {
    const store = createMemoryStore({ maxKeys: 1 });
    await store.hit('a', MINUTE, NOW, OVERFLOW);

    const principals = 'overflow:principal:default';
    const guests = 'overflow:address:guest';
    expect((await store.hit('b', MINUTE, NOW, OVERFLOW)).count).toBe(1);
    expect((await store.hit('c', MINUTE, NOW, OVERFLOW)).count).toBe(2);
    expect(await store.hit('d', MINUTE, NOW, principals)).toEqual({
      count: 1,
      resetAtMs: NOW + MINUTE,
      overflow: true,
    });
    expect((await store.hit('e', MINUTE, NOW, guests)).count).toBe(1);
    expect((await store.hit('f', MINUTE, NOW, OVERFLOW)).count).toBe(3);
    expect((await store.hit('g', MINUTE, NOW, principals)).count).toBe(2);
    // Overflow counters hold no key: the store stays at its cap.
    expect(store.size).toBe(1);
  });

  it('a counter with a longer window is live too, and is never evicted to make room', async () => {
    const store = createMemoryStore({ maxKeys: 1 });
    await store.hit('long', 10 * MINUTE, NOW, OVERFLOW);

    expect(await store.hit('short', MINUTE, NOW + 5 * MINUTE, OVERFLOW)).toEqual({
      count: 1,
      resetAtMs: NOW + 6 * MINUTE,
      overflow: true,
    });
    expect((await store.hit('long', 10 * MINUTE, NOW + 5 * MINUTE, OVERFLOW)).count).toBe(2);
  });

  it('once windows expire, new keys get their own counters again, and the overflow starts afresh', async () => {
    const store = createMemoryStore({ maxKeys: 2 });
    await store.hit('a', MINUTE, NOW, OVERFLOW);
    await store.hit('b', MINUTE, NOW, OVERFLOW);
    await store.hit('c', MINUTE, NOW, OVERFLOW);
    await store.hit('d', MINUTE, NOW, OVERFLOW);

    expect(await store.hit('c', MINUTE, NOW + MINUTE, OVERFLOW)).toEqual({
      count: 1,
      resetAtMs: NOW + 2 * MINUTE,
    });
    expect(await store.hit('d', MINUTE, NOW + MINUTE, OVERFLOW)).toEqual({
      count: 1,
      resetAtMs: NOW + 2 * MINUTE,
    });
    expect(await store.hit('e', MINUTE, NOW + MINUTE, OVERFLOW)).toEqual({
      count: 1,
      resetAtMs: NOW + 2 * MINUTE,
      overflow: true,
    });
  });

  it('100,001 distinct addresses leave the store at its cap of 100,000 keys', async () => {
    expect(MAX_KEYS).toBe(100_000);
    const store = createMemoryStore();
    for (let index = 0; index < MAX_KEYS; index += 1) {
      await store.hit(
        `address:198.51.${String(index >> 8)}.${String(index & 255)}`,
        MINUTE,
        NOW,
        OVERFLOW,
      );
    }

    expect(await store.hit('address:203.0.113.1', MINUTE, NOW, OVERFLOW)).toEqual({
      count: 1,
      resetAtMs: NOW + MINUTE,
      overflow: true,
    });
    expect(store.size).toBe(MAX_KEYS);
    // A known key still counts, and once the window ends there is room again.
    expect((await store.hit('address:198.51.0.0', MINUTE, NOW, OVERFLOW)).count).toBe(2);
    expect(await store.hit('address:203.0.113.1', MINUTE, NOW + MINUTE, OVERFLOW)).toEqual({
      count: 1,
      resetAtMs: NOW + 2 * MINUTE,
    });
    expect(store.size).toBe(1);
  });

  it('a clock that is not a number is refused, not counted as a window of its own', async () => {
    const store = createMemoryStore();

    await expect(store.hit('k', MINUTE, Number.NaN, OVERFLOW)).rejects.toBeInstanceOf(RangeError);
    await expect(store.hit('k', 0, NOW, OVERFLOW)).rejects.toBeInstanceOf(RangeError);
    expect(store.size).toBe(0);
  });

  // A model of the windows: hits per key, per window length, per aligned window start.
  const hits = fc.array(
    fc.record({
      key: fc.constantFrom('a', 'b', 'c', 'd'),
      overflowKey: fc.constantFrom(OVERFLOW, 'overflow:principal:default'),
      windowMs: fc.constantFrom(1_000, MINUTE),
      // Often several hits in one window, sometimes a window or more apart.
      stepMs: fc.oneof(fc.constant(0), fc.nat(5_000), fc.nat(90_000)),
    }),
    { maxLength: 200 },
  );

  it('property: with a clock that never goes back, count is the hits on that key in that window', async () => {
    await fc.assert(
      fc.asyncProperty(hits, async (sequence) => {
        const store = createMemoryStore();
        const seen = new Map<string, number>();
        let nowMs = NOW;
        for (const { key, windowMs, stepMs, overflowKey } of sequence) {
          nowMs += stepMs;
          const start = Math.floor(nowMs / windowMs) * windowMs;
          const id = `${key}|${String(windowMs)}|${String(start)}`;
          const expected = (seen.get(id) ?? 0) + 1;
          seen.set(id, expected);

          expect(await store.hit(key, windowMs, nowMs, overflowKey)).toEqual({
            count: expected,
            resetAtMs: start + windowMs,
          });
        }
      }),
    );
  });

  it('property: at a small cap, a new key goes to the overflow exactly when every counter is live', async () => {
    await fc.assert(
      fc.asyncProperty(hits, fc.integer({ min: 1, max: 4 }), async (sequence, maxKeys) => {
        const store = createMemoryStore({ maxKeys });
        // The live counters: by key and window length, their window's start and their count.
        const live = new Map<string, { start: number; count: number }>();
        // Each overflow counter's count, by overflow key, window length and window start.
        const overflow = new Map<string, number>();
        let nowMs = NOW;
        for (const { key, windowMs, stepMs, overflowKey } of sequence) {
          nowMs += stepMs;
          for (const [id, counter] of live) {
            const length = Number(id.split('|')[1]);
            if (counter.start + length <= nowMs) live.delete(id);
          }
          const start = Math.floor(nowMs / windowMs) * windowMs;
          const id = `${key}|${String(windowMs)}`;
          const counter = live.get(id);

          const resetAtMs = start + windowMs;
          if (counter === undefined && live.size >= maxKeys) {
            const window = `${overflowKey}|${String(windowMs)}|${String(start)}`;
            const count = (overflow.get(window) ?? 0) + 1;
            overflow.set(window, count);
            expect(await store.hit(key, windowMs, nowMs, overflowKey)).toEqual({
              count,
              resetAtMs,
              overflow: true,
            });
          } else {
            const count = (counter?.count ?? 0) + 1;
            live.set(id, { start, count });
            expect(await store.hit(key, windowMs, nowMs, overflowKey)).toEqual({
              count,
              resetAtMs,
            });
          }
          expect(store.size).toBe(live.size);
        }
      }),
    );
  });
});
