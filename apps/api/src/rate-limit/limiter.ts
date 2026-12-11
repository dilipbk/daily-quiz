// The rate limit on every route (ADR 0086): a player is counted by player id, anyone else by
// client address. A hit the store fails to count is counted in this process's memory instead, so
// a store in trouble, or a flood that exhausts its pool, degrades the limit to one per machine and
// never switches it off; the memory store cannot fail, so the API stays up.
import type { AppDeps } from '../app.ts';
import type { Principal } from '../http/access.ts';
import { dbErrorFields } from '../db/errors.ts';
import { addressKeyOf } from '../http/client-address.ts';
import { ApiError, NonErrorThrown } from '../http/problem.ts';
import type { Logger } from '../observability/log.ts';
import type { ErrorReporter } from '../observability/reporter.ts';
import { limitFor } from './policy.ts';
import type { Caller } from './policy.ts';
import { createMemoryStore } from './store.ts';
import type { RateLimitStore, WindowCount } from './store.ts';

export interface LimiterDeps {
  readonly store: RateLimitStore;
  /** Counts a hit the store failed to count: this process's memory, one per store. */
  readonly fallback: RateLimitStore;
  readonly now: () => number;
  readonly logger: Logger;
  readonly reporter: ErrorReporter;
}

/**
 * The fallback of each store, made once, so every route of an app, which each call `limiterOf`,
 * counts in the same one.
 */
const fallbacks = new WeakMap<RateLimitStore, RateLimitStore>();

function fallbackFor(store: RateLimitStore): RateLimitStore {
  let fallback = fallbacks.get(store);
  if (fallback === undefined) {
    fallback = createMemoryStore();
    fallbacks.set(store, fallback);
  }
  return fallback;
}

/** The limiter's share of the app's dependencies. */
export function limiterOf(deps: AppDeps): LimiterDeps {
  return {
    store: deps.rateLimitStore,
    fallback: fallbackFor(deps.rateLimitStore),
    now: deps.now,
    logger: deps.logger,
    reporter: deps.reporter,
  };
}

/**
 * The caller a request is counted as. A player's and an admin's ids are kept apart, and an
 * address is counted by `addressKeyOf`: an IPv6 caller by its /64.
 */
export function callerOf(principal: Principal | null, address: string): Caller {
  if (principal?.kind === 'player') {
    return { kind: 'principal', id: `player:${principal.playerId}` };
  }
  if (principal?.kind === 'admin') {
    return { kind: 'principal', id: `admin:${principal.adminId}` };
  }
  return { kind: 'address', id: addressKeyOf(address) };
}

/** `problemSchema`'s bound on `retryAfterSeconds`. */
const MAX_RETRY_AFTER_SECONDS = 86_400;

/** Counts the request, and throws `rate_limited` when its caller is over the limit. */
export async function checkRateLimit(
  deps: LimiterDeps,
  endpointId: string,
  caller: Caller,
): Promise<void> {
  const limit = limitFor(endpointId, caller.kind);
  const nowMs = deps.now();
  const key = `${limit.bucket}:${caller.kind}:${caller.id}`;
  // At the memory store's cap, new callers of one kind in one bucket share a counter, which that
  // kind's limit holds as a whole: a player never shares one with nobody (ADR 0086).
  const overflowKey = `overflow:${caller.kind}:${limit.bucket}`;
  let window: WindowCount;
  try {
    window = await deps.store.hit(key, limit.windowMs, nowMs, overflowKey);
  } catch (error) {
    storeFailed(deps, endpointId, nowMs, error);
    try {
      window = await deps.fallback.hit(key, limit.windowMs, nowMs, overflowKey);
    } catch {
      // Only a clock that is not a number fails the memory store too: nothing can be counted.
      return;
    }
  }
  if (window.overflow === true) {
    // Not a fault: logged, not reported.
    const overflowed = due(overflowWarnings, deps.store, nowMs);
    if (overflowed !== undefined) {
      deps.logger.warn('rate limit store full: new callers share one counter', {
        endpoint: endpointId,
        overflowed,
      });
    }
  }
  if (window.count <= limit.max) return;
  // Whole seconds to the window's end, never less than 1: a client told to wait no time at all
  // would retry at once.
  const seconds = Math.ceil((window.resetAtMs - nowMs) / 1000);
  throw new ApiError('rate_limited', {
    retryAfterSeconds: Math.min(Math.max(seconds, 1), MAX_RETRY_AFTER_SECONDS),
  });
}

/**
 * Logs and reports a store's failure, at most once a minute per store with the count since
 * (ADR 0086). Neither the log nor the report names the key, and the log leaves out the error's
 * message, which can quote one; a database error's SQLSTATE is safe to log.
 */
function storeFailed(deps: LimiterDeps, endpointId: string, nowMs: number, error: unknown): void {
  const failures = due(failureReports, deps.store, nowMs);
  if (failures === undefined) return;
  deps.logger.error('rate limit store failed', {
    endpoint: endpointId,
    error: error instanceof Error ? error.name : typeof error,
    sqlstate: dbErrorFields(error)?.sqlstate,
    failures,
  });
  try {
    // A thrown value that isn't an Error is left behind, as in the problem handler.
    deps.reporter.report(error instanceof Error ? error : new NonErrorThrown(), {
      endpoint: endpointId,
    });
  } catch {
    // A reporter's fault must not turn a store's failure into a 500; the line above names it.
  }
}

/** When something was last told, and how many times it has happened since. */
interface Throttle {
  lastAtMs: number;
  since: number;
}

/** Per store: its failures, and its overflows. */
const failureReports = new WeakMap<RateLimitStore, Throttle>();
const overflowWarnings = new WeakMap<RateLimitStore, Throttle>();

const THROTTLE_MS = 60_000;

/**
 * At most once a minute (ADR 0086): the count of times since it was last told, this one
 * included, or `undefined` while it is held back, so that a store in trouble doesn't flood the
 * log or the reporter.
 */
function due(
  throttles: WeakMap<RateLimitStore, Throttle>,
  store: RateLimitStore,
  nowMs: number,
): number | undefined {
  const state = throttles.get(store);
  // A clock that stepped back doesn't hold it back until the clock catches up.
  if (state !== undefined && nowMs >= state.lastAtMs && nowMs - state.lastAtMs < THROTTLE_MS) {
    state.since += 1;
    return undefined;
  }
  throttles.set(store, { lastAtMs: nowMs, since: 0 });
  return (state?.since ?? 0) + 1;
}
