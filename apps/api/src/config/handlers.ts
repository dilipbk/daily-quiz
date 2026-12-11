import type { endpoints } from '@repo/contracts';
import type { Handlers } from '../http/route.ts';
import type { ConfigService } from './service.ts';

// The config module's route handlers (ADR 0091): each turns its input into one service call.

export type ConfigHandlers = Pick<Handlers<typeof endpoints>, 'getConfig'>;

export function configHandlers(config: ConfigService): ConfigHandlers {
  return {
    getConfig: ({ nowMs }) => ({ body: config.body(nowMs), tag: config.version }),
  };
}
