import type { adminEndpoints } from '@repo/contracts/admin';
import { adminRoleOf, staffOf } from '../http/access.ts';
import type { Handlers } from '../http/route.ts';
import type { StaffService } from './service.ts';

export type StaffHandlers = Pick<
  Handlers<typeof adminEndpoints>,
  'adminSignIn' | 'adminWhoAmI' | 'adminSignOut' | 'adminAuditLog'
>;

export function staffHandlers(staff: StaffService): StaffHandlers {
  return {
    adminSignIn: async ({ body }) => {
      const { session, cookie } = await staff.signIn(body.handle, body.password);
      return { body: session, cookie };
    },
    adminWhoAmI: ({ principal }) => ({ body: staff.whoAmI(staffOf(principal)) }),
    adminSignOut: async ({ principal }) => ({
      body: undefined,
      cookie: await staff.signOut(staffOf(principal)),
    }),
    adminAuditLog: async ({ principal, query }) => {
      adminRoleOf(principal);
      return { body: await staff.auditLog(query) };
    },
  };
}
