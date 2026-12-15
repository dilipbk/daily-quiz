import * as z from 'zod';

const envSchema = z.object({
  // A release build without the variable must not open the developer menu.
  EXPO_PUBLIC_APP_ENV: z
    .enum(['development', 'staging', 'production'])
    .default(() => (__DEV__ ? 'development' : 'production')),
  EXPO_PUBLIC_API_URL: z.url(),
  EXPO_PUBLIC_SENTRY_DSN: z.url().optional(),
  EXPO_PUBLIC_LOCALE: z.string().optional(),
});

/** Throws naming the variable, so a bad build fails at start-up, not at the first request. */
export function parseEnv(raw: Record<string, string | undefined>) {
  // `NAME=` in a .env file means unset, not an invalid value.
  const parsed = envSchema.safeParse(
    Object.fromEntries(Object.entries(raw).filter(([, value]) => value !== '')),
  );
  if (!parsed.success) {
    const names = [...new Set(parsed.error.issues.map((issue) => String(issue.path[0])))];
    throw new Error(`Invalid environment: ${names.join(', ')}. See apps/mobile/.env.example.`);
  }
  const { data } = parsed;
  return {
    appEnv: data.EXPO_PUBLIC_APP_ENV,
    apiUrl: data.EXPO_PUBLIC_API_URL.replace(/\/$/, ''),
    sentryDsn: data.EXPO_PUBLIC_SENTRY_DSN,
    locale: data.EXPO_PUBLIC_LOCALE,
  };
}

// Each variable is named in full: Expo inlines only a static `process.env.EXPO_PUBLIC_*`.
export const env = parseEnv({
  EXPO_PUBLIC_APP_ENV: process.env.EXPO_PUBLIC_APP_ENV,
  EXPO_PUBLIC_API_URL: process.env.EXPO_PUBLIC_API_URL,
  EXPO_PUBLIC_SENTRY_DSN: process.env.EXPO_PUBLIC_SENTRY_DSN,
  EXPO_PUBLIC_LOCALE: process.env.EXPO_PUBLIC_LOCALE,
});
