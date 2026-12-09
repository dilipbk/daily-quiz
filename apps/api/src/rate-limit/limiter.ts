// The rate limit on every route (ADR 0086): a player is counted by player id, anyone else by
// client address. A store that fails lets the request through: the edge still limits by address
// (ADR 0060), and a limiter fault must not take the API down.
import type { Principal } from '../http/access.ts';
import { ApiError } from '../http/problem.ts';
import type { Logger } from '../observability/log.ts';
import type { ErrorReporter } from '../observability/reporter.ts';
import { limitFor } from './policy.ts';
import type { Caller } from './policy.ts';
import type { RateLimitStore, WindowCount } from './store.ts';

export interface LimiterDeps {
  readonly store: RateLimitStore;
  readonly now: () => number;
  readonly logger: Logger;
  readonly reporter: ErrorReporter;
}

/** The caller a request is counted as. A player's and an admin's ids are kept apart. */
export function callerOf(principal: Principal | null, address: string): Caller {
  if (principal?.kind === 'player') {
    return { kind: 'principal', id: `player:${principal.playerId}` };
  }
  if (principal?.kind === 'admin') {
    return { kind: 'principal', id: `admin:${principal.adminId}` };
  }
  return { kind: 'address', id: address };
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
  let window: WindowCount;
  try {
    window = await deps.store.hit(
      `${limit.bucket}:${caller.kind}:${caller.id}`,
      limit.windowMs,
      nowMs,
    );
  } catch (error) {
    noteFailure(deps, endpointId, error, nowMs);
    return;
  }
  if (window.count <= limit.max) return;
  // Whole seconds to the window's end, never less than 1: a client told to wait no time at all
  // would retry at once.
  const seconds = Math.ceil((window.resetAtMs - nowMs) / 1000);
  throw new ApiError('rate_limited', {
    retryAfterSeconds: Math.min(Math.max(seconds, 1), MAX_RETRY_AFTER_SECONDS),
  });
}

const REPORT_INTERVAL_MS = 60_000;

/** Per store: when its failures were last reported, and how many have happened since. */
const failures = new WeakMap<RateLimitStore, { lastReportAtMs: number; since: number }>();

/**
 * Logs and reports a store failure at most once a minute (ADR 0086), with the count of failures
 * since the last report, this one included, so that a store that is down doesn't flood either.
 * Neither names the key or the error's message, which can quote one.
 */
function noteFailure(deps: LimiterDeps, endpointId: string, error: unknown, nowMs: number): void {
  const state = failures.get(deps.store);
  // A clock that stepped back doesn't hold reports back until it catches up.
  if (
    state !== undefined &&
    nowMs >= state.lastReportAtMs &&
    nowMs - state.lastReportAtMs < REPORT_INTERVAL_MS
  ) {
    state.since += 1;
    return;
  }
  const count = (state?.since ?? 0) + 1;
  failures.set(deps.store, { lastReportAtMs: nowMs, since: 0 });
  deps.logger.error('rate limit store failed', {
    endpoint: endpointId,
    error: error instanceof Error ? error.name : typeof error,
    failures: count,
  });
  deps.reporter.report(error, { endpoint: endpointId });
}
