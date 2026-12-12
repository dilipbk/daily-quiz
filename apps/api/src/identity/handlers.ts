import type { endpoints } from '@repo/contracts';
import { playerIdOf } from '../http/access.ts';
import type { Handlers } from '../http/route.ts';
import type { IdentityService } from './service.ts';

export type IdentityHandlers = Pick<
  Handlers<typeof endpoints>,
  'authGuest' | 'getMe' | 'updateMe' | 'putDevice'
>;

export function identityHandlers(identity: IdentityService): IdentityHandlers {
  return {
    authGuest: async ({ body, nowMs }) => ({ body: await identity.guest(body, nowMs) }),
    getMe: async ({ principal }) => ({ body: await identity.me(playerIdOf(principal)) }),
    updateMe: async ({ principal, body }) => ({
      body: await identity.updateMe(playerIdOf(principal), body.dailyGoal),
    }),
    putDevice: async ({ principal, params, body }) => {
      await identity.putDevice(playerIdOf(principal), params.deviceId, body);
      return { body: undefined };
    },
  };
}
