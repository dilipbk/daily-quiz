import type { endpoints } from '@repo/contracts';
import type { Db } from '../db/client.ts';
import { playerIdOf } from '../http/access.ts';
import type { Handlers } from '../http/route.ts';
import { progressOf } from './service.ts';

export type ProgressHandlers = Pick<Handlers<typeof endpoints>, 'getProgress'>;

export function progressHandlers(db: Db): ProgressHandlers {
  return {
    getProgress: async ({ principal, query, nowMs }) => ({
      body: await progressOf(db, playerIdOf(principal), { nowMs, ...query }),
    }),
  };
}
