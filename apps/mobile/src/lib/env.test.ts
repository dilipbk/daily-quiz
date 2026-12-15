import { describe, expect, it } from '@jest/globals';

import { parseEnv } from './env';

describe('parseEnv', () => {
  it('parses a valid set, defaulting the app env to development', () => {
    expect(parseEnv({ EXPO_PUBLIC_API_URL: 'https://api.example.com/' })).toEqual({
      appEnv: 'development',
      apiUrl: 'https://api.example.com',
      sentryDsn: undefined,
      locale: undefined,
    });
  });

  it('defaults the app env to production in a release build', () => {
    const global = globalThis as unknown as { __DEV__: boolean };
    global.__DEV__ = false;
    try {
      expect(parseEnv({ EXPO_PUBLIC_API_URL: 'https://api.example.com' }).appEnv).toBe(
        'production',
      );
    } finally {
      global.__DEV__ = true;
    }
  });

  it('treats an empty variable as unset', () => {
    expect(
      parseEnv({ EXPO_PUBLIC_API_URL: 'https://api.example.com', EXPO_PUBLIC_SENTRY_DSN: '' })
        .sentryDsn,
    ).toBeUndefined();
  });

  it('throws naming a missing API URL', () => {
    expect(() => parseEnv({})).toThrow('EXPO_PUBLIC_API_URL');
  });

  it('throws naming an unknown app env', () => {
    expect(() =>
      parseEnv({ EXPO_PUBLIC_API_URL: 'https://api.example.com', EXPO_PUBLIC_APP_ENV: 'prod' }),
    ).toThrow('EXPO_PUBLIC_APP_ENV');
  });
});
