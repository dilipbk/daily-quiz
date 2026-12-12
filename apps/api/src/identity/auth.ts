import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { anonymous } from 'better-auth/plugins/anonymous';
import { bearer } from 'better-auth/plugins/bearer';
import type { Db } from '../db/client.ts';
import type { Logger } from '../observability/log.ts';
import { authSessions, authUsers } from './tables.ts';

// Better Auth holds users and sessions; our own service creates the guest (ADR 0106).

const SESSION_SECONDS = 7 * 24 * 60 * 60;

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
    session: { expiresIn: SESSION_SECONDS, disableSessionRefresh: true },
    advanced: {
      // Its check wants `account` and `verification`, which arrive with sign-in (BE-16).
      database: { generateId: false, validateSchema: false },
      ipAddress: { disableIpTracking: true },
    },
    telemetry: { enabled: false },
    // A fixed line: its message can quote a failed query's parameters, a session token among them.
    logger: {
      level: 'error',
      log: () => {
        deps.logger.error('auth: the library reported an error');
      },
    },
  });
}

export type Auth = ReturnType<typeof createAuth>;
