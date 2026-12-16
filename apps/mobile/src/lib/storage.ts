import { createMMKV } from 'react-native-mmkv';
import { createMockMMKV } from 'react-native-mmkv/lib/createMMKV/createMockMMKV';

// The web export renders on a server, where MMKV's web build throws for want of localStorage.
// An empty in-memory store there makes every reader fall back to its default.
const create = typeof window === 'undefined' ? createMockMMKV : createMMKV;

/** A store of its own file, so it can be emptied without touching another. */
export const createStore = (id: string) => create({ id });

/** The shell's own preferences: theme, language, the last good flags. Nothing personal. */
export const storage = createStore('shell');
