import { Platform } from 'react-native';

import { env } from '../env';
import { createClient } from './client';
import { secureStore } from './credentials';
import { httpTransport } from './http-transport';

/** The app's one API client. */
export const api = createClient({
  transport: httpTransport(env.apiUrl),
  // shortcut: SecureStore has no web build, so the web has no player, until play in the browser (V1).
  secrets: Platform.OS === 'web' ? undefined : secureStore,
});
