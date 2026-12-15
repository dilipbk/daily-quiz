import { createMMKV } from 'react-native-mmkv';
import { createMockMMKV } from 'react-native-mmkv/lib/createMMKV/createMockMMKV';

// The web export renders on a server, where MMKV's web build throws for want of localStorage.
// An empty in-memory store there makes every reader fall back to its default.
const create = typeof window === 'undefined' ? createMockMMKV : createMMKV;

/** The shell's own preferences: theme, language, the last good flags. Nothing personal. */
export const storage = create({ id: 'shell' });
