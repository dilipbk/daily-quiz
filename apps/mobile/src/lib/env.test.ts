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

  it('throws naming a missing API URL', () => {
    expect(() => parseEnv({})).toThrow('EXPO_PUBLIC_API_URL');
  });

  it('throws naming an unknown app env', () => {
    expect(() =>
      parseEnv({ EXPO_PUBLIC_API_URL: 'https://api.example.com', EXPO_PUBLIC_APP_ENV: 'prod' }),
    ).toThrow('EXPO_PUBLIC_APP_ENV');
  });
});
