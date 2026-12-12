// The handlers by registry name (ADR 0085): each module is built with its dependencies, and their
// handlers are merged into one map (ADR 0091, decision 7). An endpoint left out answers 404 once
// its checks pass.
import type { endpoints } from '@repo/contracts';
import { createConfigModule, type ConfigService } from './config/index.ts';
import type { Handlers } from './http/route.ts';
import { createIdentityModule, type IdentityService } from './identity/index.ts';

/** What the modules are built with, one service per area that has a handler. */
export interface Services {
  readonly config: ConfigService;
  /** Left out, the identity endpoints answer 404: an app built without a database. */
  readonly identity?: IdentityService;
}

export function handlersOf({ config, identity }: Services): Handlers<typeof endpoints> {
  return {
    ...createConfigModule({ service: config }).handlers,
    ...(identity && createIdentityModule({ service: identity }).handlers),
  };
}
