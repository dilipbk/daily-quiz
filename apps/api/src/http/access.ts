// Who is calling, and whether they may (ADR 0085). Each endpoint's access level is the registry's
// (roadmap §7); who is calling comes from one seam, `resolvePrincipal`. The identity module
// reads a session; the default answers nobody, and every endpoint that isn't public refuses.
import { accessLevels } from '@repo/contracts';
import type { Access } from '@repo/contracts';
import { ApiError } from './problem.ts';

/** A caller the API knows: a player, or a member of staff. */
export type Principal =
  { readonly kind: 'player'; readonly playerId: string } | ({ readonly kind: 'admin' } & Staff);

/** A signed-in member of staff (ADR 0111). */
export interface Staff {
  readonly handle: string;
  readonly role: 'reviewer' | 'admin';
  readonly expiresAtMs: number;
  /** Names the session's row, for sign-out. Not the token. */
  readonly sessionKey: string;
}

/**
 * Who sent a request, or `null` for nobody. It is shown the request `withoutBody`: the body is
 * read later, once its caller is counted and allowed. If it throws, the request is counted by its
 * address, then fails with a 500.
 */
export type ResolvePrincipal = (request: Request) => Promise<Principal | null>;

/**
 * A copy of the request with its URL, method and headers and no body, for `ResolvePrincipal`: a
 * resolver can't read, or start reading, a body before the rate limit and the access check. `url`
 * is the request's target as the pipeline parsed it.
 */
export function withoutBody(request: Request, url: URL): Request {
  // A target in absolute form can carry a user name and password, and `Request` refuses a URL
  // that does. The pipeline refuses such a target once it is counted (RFC 9110 §4.2.4), so it
  // keeps its own `url` whole.
  const shown = new URL(url);
  shown.username = '';
  shown.password = '';
  return new Request(shown, { method: request.method, headers: request.headers });
}

/** The resolver of an app built without identity: whatever a request carries, it is nobody's. */
export const nobody: ResolvePrincipal = () => Promise.resolve(null);

/** Whether this code knows the access level. An endpoint that declares another is never mounted. */
export function isKnownAccess(access: string): access is Access {
  return (accessLevels as readonly string[]).includes(access);
}

/** Why `principal` may not call an endpoint of this access level, or `null` when it may. */
export function refusalFor(
  access: Access,
  principal: Principal | null,
): 'unauthenticated' | 'forbidden' | null {
  switch (access) {
    case 'public':
      return null;
    case 'player':
      // An admin is not a player: signing in as one is what it would take.
      return principal?.kind === 'player' ? null : 'unauthenticated';
    case 'admin':
      if (principal === null) return 'unauthenticated';
      return principal.kind === 'admin' ? null : 'forbidden';
    default:
      // A level this code doesn't know refuses everyone: access fails closed.
      return principal === null ? 'unauthenticated' : 'forbidden';
  }
}

/** The player a `player` endpoint's handler was called by. */
export function playerIdOf(principal: Principal | null): string {
  if (principal?.kind !== 'player') throw new ApiError('unauthenticated');
  return principal.playerId;
}

/** The member of staff an `admin` endpoint's handler was called by. */
export function staffOf(principal: Principal | null): Staff {
  if (principal?.kind !== 'admin') throw new ApiError('unauthenticated');
  return principal;
}

/** The same, for what only the `admin` role may do: a reviewer is refused. */
export function adminRoleOf(principal: Principal | null): Staff {
  const staff = staffOf(principal);
  if (staff.role !== 'admin') throw new ApiError('forbidden');
  return staff;
}
