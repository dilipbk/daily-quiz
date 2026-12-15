import type { endpoints } from '@repo/contracts';
import type { Db } from '../db/client.ts';
import { playerIdOf } from '../http/access.ts';
import type { Handlers } from '../http/route.ts';
import { createSession } from './service.ts';

export type SessionsHandlers = Pick<Handlers<typeof endpoints>, 'createSession'>;

export function sessionsHandlers(db: Db): SessionsHandlers {
  return {
    createSession: async ({ principal, body, nowMs }) => ({
      body: await createSession(db, playerIdOf(principal), body, nowMs),
    }),
  };
}
