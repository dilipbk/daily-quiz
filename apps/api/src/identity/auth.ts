import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { anonymous } from 'better-auth/plugins/anonymous';
import { bearer } from 'better-auth/plugins/bearer';
import type { Db } from '../db/client.ts';
import type { Logger } from '../observability/log.ts';
import { authSessions, authUsers } from './tables.ts';

// The one file that imports Better Auth (ADR 0106). It holds users and sessions; our own service
// creates the guest, and only `get-session` is served from its routes (ADR 0107).

export function createAuth(deps: {
  readonly db: Db;
  readonly secret: string;
  readonly logger: Logger;
}) {
  return betterAuth({
    secret: deps.secret,
    database: drizzleAdapter(deps.db, {
      provider: 'pg',
      schema: { user: authUsers, session: authSessions },
    }),
    plugins: [bearer(), anonymous()],
    user: { additionalFields: { playerId: { type: 'string', required: true, input: false } } },
    // A device renews from its secret, so a session's life is fixed and a GET never writes.
    session: { disableSessionRefresh: true },
    advanced: {
      // Its check wants `account` and `verification`, which arrive with sign-in (BE-16).
      database: { generateId: false, validateSchema: false },
      ipAddress: { disableIpTracking: true },
    },
    telemetry: { enabled: false },
    // The message only: its other arguments can quote a row.
    logger: {
      level: 'error',
      log: (_level, message) => {
        deps.logger.error(`auth: ${message}`);
      },
    },
  });
}

export type Auth = ReturnType<typeof createAuth>;
