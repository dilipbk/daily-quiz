// The handlers by registry name (ADR 0085). Each area's folder supplies the service its handlers
// read; an endpoint left out answers 404 once its checks pass.
import type { endpoints } from '@repo/contracts';
import type { ConfigService } from './config/service.ts';
import type { Handlers } from './http/route.ts';

/** What the handlers read, one service per area that has a handler. */
export interface Services {
  readonly config: ConfigService;
}

export function handlersOf({ config }: Services): Handlers<typeof endpoints> {
  return {
    getConfig: ({ nowMs }) => ({ body: config.body(nowMs), tag: config.version }),
  };
}
