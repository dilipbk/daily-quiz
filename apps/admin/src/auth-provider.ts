import { adminSignIn, adminSignOut, adminWhoAmI } from '@repo/contracts/admin';
import type { AuthProvider } from 'react-admin';
import { ApiError, call } from './api.ts';

/** React Admin's sign-in, over the staff session cookie (ADR 0111). Nothing is kept in the page. */
export const authProvider: AuthProvider = {
  login: async ({ username, password }: { username: string; password: string }) => {
    await call(adminSignIn, { body: { handle: username, password } });
  },
  // A session that has already ended answers 401, which is signed out all the same.
  logout: async () => {
    await call(adminSignOut).catch((error: unknown) => {
      if (!(error instanceof ApiError && error.status === 401)) throw error;
    });
  },
  checkAuth: async () => {
    await call(adminWhoAmI);
  },
  checkError: (error: unknown) =>
    error instanceof ApiError && error.status === 401 ? Promise.reject(error) : Promise.resolve(),
  getIdentity: async () => {
    const { handle } = await call(adminWhoAmI);
    return { id: handle, fullName: handle };
  },
  // The API refuses the `reviewer` staff role the audit log; this only hides the page.
  canAccess: async ({ resource }) =>
    resource !== 'audit-log' || (await call(adminWhoAmI)).role === 'admin',
};
