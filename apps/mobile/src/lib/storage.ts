import { createMMKV } from 'react-native-mmkv';

/** The shell's own preferences: theme, language, the last good flags. Nothing personal. */
export const storage = createMMKV({ id: 'shell' });
