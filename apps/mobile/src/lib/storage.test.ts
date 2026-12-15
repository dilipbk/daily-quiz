import { describe, expect, it, jest } from '@jest/globals';

// Jest gets MMKV's in-memory mock; the web export gets this build, which throws without a DOM.
jest.mock('react-native-mmkv', () =>
  jest.requireActual('react-native-mmkv/lib/createMMKV/createMMKV.web'),
);

describe('storage on the server render of the web export', () => {
  it('reads nothing and keeps nothing instead of throwing', () => {
    const scope = globalThis as { window?: unknown };
    const { window } = scope;
    delete scope.window;
    try {
      jest.isolateModules(() => {
        const { storage } = jest.requireActual<typeof import('./storage')>('./storage');
        expect(storage.getString('theme')).toBeUndefined();
        storage.set('theme', 'dark');
      });
    } finally {
      scope.window = window;
    }
  });
});
