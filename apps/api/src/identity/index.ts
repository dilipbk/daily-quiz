// The identity module's public surface (ADR 0091): guests, sessions, devices and profiles.
import { identityHandlers, type IdentityHandlers } from './handlers.ts';
import type { IdentityService } from './service.ts';

export { createAuth, type Auth } from './auth.ts';
export { createIdentityService, type IdentityDeps, type IdentityService } from './service.ts';

export interface IdentityModule {
  readonly handlers: IdentityHandlers;
}

export function createIdentityModule(deps: { readonly service: IdentityService }): IdentityModule {
  return { handlers: identityHandlers(deps.service) };
}
