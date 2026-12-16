import type { endpoints } from '@repo/contracts';
import type { Db } from '../db/client.ts';
import { playerIdOf } from '../http/access.ts';
import { ApiError } from '../http/problem.ts';
import type { Handlers } from '../http/route.ts';
import type { Logger } from '../observability/log.ts';
import { completeSession, createSession } from './service.ts';

export type SessionsHandlers = Pick<
  Handlers<typeof endpoints>,
  'createSession' | 'completeSession'
>;

export function sessionsHandlers(db: Db, logger: Logger): SessionsHandlers {
  return {
    createSession: async ({ principal, body, nowMs }) => ({
      body: await createSession(db, playerIdOf(principal), body, nowMs),
    }),
    completeSession: async ({ principal, params, body, idempotencyKey, nowMs }) => {
      if (idempotencyKey === undefined) throw new ApiError('idempotency_key_required');
      return {
        body: await completeSession(db, logger, {
          playerId: playerIdOf(principal),
          sessionId: params.sessionId,
          idempotencyKey,
          completion: body,
          nowMs,
        }),
      };
    },
  };
}
