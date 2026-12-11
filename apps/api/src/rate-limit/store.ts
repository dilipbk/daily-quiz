// Where the limiter counts (ADR 0086): fixed windows aligned to the clock, so that a hit is one
// statement in Postgres later (`INSERT … ON CONFLICT (key, window_start) DO UPDATE …`) and two
// machines agree on a window without talking. The API counts in Postgres (ADR 0094,
// `postgres-store.ts`); the memory store below counts in this process when that store fails.

export interface WindowCount {
  /** The hits on the key in this window, this one included. */
  readonly count: number;
  /** When the window ends, in epoch ms. */
  readonly resetAtMs: number;
  /** Set when the key found the store full and was counted in its overflow counter instead. */
  readonly overflow?: true;
}

export interface RateLimitStore {
  /**
   * Counts a hit on `key` in the window of `nowMs`. `overflowKey` names the counter that a new key
   * shares when the store has no room for one of its own: the memory store's cap. The limiter
   * names one per kind of caller and bucket, so that kinds never share one (ADR 0086). A store
   * with no cap never needs it.
   */
  hit(key: string, windowMs: number, nowMs: number, overflowKey: string): Promise<WindowCount>;
}

/** The memory store's cap on keys (ADR 0086). */
export const MAX_KEYS = 100_000;

export interface MemoryStore extends RateLimitStore {
  /** How many keys it holds. */
  readonly size: number;
}

interface Counter {
  readonly windowStart: number;
  count: number;
}

/**
 * Counters in a `Map`, at most `maxKeys` of them. An expired window is dropped on the next hit,
 * and a live counter is never evicted to make room. A new key that finds none is counted in its
 * overflow counter, outside the cap, which it shares with every other such key of its overflow
 * key: a flood of new callers that fills the store is still limited, as one caller (ADR 0086).
 */
export function createMemoryStore({
  maxKeys = MAX_KEYS,
}: { readonly maxKeys?: number } = {}): MemoryStore {
  // One map per window length. A key enters its map when its window starts, so while the clock
  // doesn't go back each map is in order of window end, and its expired counters are at its
  // front. If the clock steps back, a key's window starts afresh, and a counter that expires
  // behind a live one is dropped once the ones before it are.
  const lanes = new Map<number, Map<string, Counter>>();
  let size = 0;
  // The overflow counters, by window length and overflow key. Apart from the keys, so that no key
  // can collide with one, and as many as the limiter has kinds of caller and buckets.
  const overflows = new Map<string, Counter>();

  const dropExpired = (nowMs: number): void => {
    for (const [windowMs, lane] of lanes) {
      for (const [key, counter] of lane) {
        if (counter.windowStart + windowMs > nowMs) break;
        lane.delete(key);
        size -= 1;
      }
      if (lane.size === 0) lanes.delete(windowMs);
    }
  };

  return {
    get size() {
      return size;
    },
    hit(key, windowMs, nowMs, overflowKey) {
      // A clock that isn't a number would make every hit a window of its own, and never limit.
      if (!Number.isSafeInteger(windowMs) || windowMs <= 0 || !Number.isFinite(nowMs)) {
        return Promise.reject(new RangeError('A window needs a positive length and a clock.'));
      }
      dropExpired(nowMs);
      const windowStart = Math.floor(nowMs / windowMs) * windowMs;
      const resetAtMs = windowStart + windowMs;
      const lane = lanes.get(windowMs) ?? new Map<string, Counter>();
      const counter = lane.get(key);
      if (counter?.windowStart === windowStart) {
        counter.count += 1;
        return Promise.resolve({ count: counter.count, resetAtMs });
      }
      if (counter === undefined) {
        if (size >= maxKeys) {
          const id = `${String(windowMs)}:${overflowKey}`;
          const shared = overflows.get(id);
          if (shared?.windowStart === windowStart) {
            shared.count += 1;
            return Promise.resolve({ count: shared.count, resetAtMs, overflow: true });
          }
          overflows.set(id, { windowStart, count: 1 });
          return Promise.resolve({ count: 1, resetAtMs, overflow: true });
        }
        size += 1;
      } else {
        // The clock stepped back into an earlier window: that window starts afresh.
        lane.delete(key);
      }
      lane.set(key, { windowStart, count: 1 });
      lanes.set(windowMs, lane);
      return Promise.resolve({ count: 1, resetAtMs });
    },
  };
}
