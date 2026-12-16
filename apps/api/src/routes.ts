// The handlers by registry name (ADR 0085): each module is built with its dependencies, and their
// handlers are merged into one map (ADR 0091, decision 7). An endpoint left out answers 404 once
// its checks pass.
import type { endpoints } from '@repo/contracts';
import { createConfigModule, type ConfigService } from './config/index.ts';
import { catalogueHandlers, dailyHandlers } from './content/index.ts';
import type { Db } from './db/client.ts';
import type { Handlers } from './http/route.ts';
import { createIdentityModule, type IdentityService } from './identity/index.ts';
import type { Logger } from './observability/log.ts';
import { progressHandlers } from './progress/index.ts';
import { sessionsHandlers } from './sessions/index.ts';

/** What the modules are built with, one service per area that has a handler. */
export interface Services {
  readonly config: ConfigService;
  /** Left out, the identity endpoints answer 404: an app built without a database. */
  readonly identity?: IdentityService;
  /** The application's database; left out, the catalogue, dailies, sessions and progress answer 404. */
  readonly db?: Db;
  readonly logger: Logger;
}

export function handlersOf({ config, identity, db, logger }: Services): Handlers<typeof endpoints> {
  return {
    ...createConfigModule({ service: config }).handlers,
    ...(identity && createIdentityModule({ service: identity }).handlers),
    ...(db && {
      ...catalogueHandlers(db),
      ...dailyHandlers(db),
      ...progressHandlers(db),
      ...sessionsHandlers(db, logger),
    }),
  };
}
