import * as z from 'zod';
import { defineEndpoint } from '../endpoint.ts';
import { countSchema, isoTimestampSchema, localDateSchema, slugSchema } from '../primitives.ts';
import { progressQuerySchema } from './progress.ts';

// What Today says about the player beside their progress (ADR 0139). It carries dates, not a
// player type: the app works the type out (ADR 0136), at midnight and offline too.

export const todaySchema = z.object({
  serverTime: isoTimestampSchema,
  /** The calendar date the server took as the player's today, as in `Progress`. */
  asOfDate: localDateSchema,
  /**
   * The local dates credited with a qualifying session (STK-01, STK-03) from 30 days before
   * `asOfDate` on, each once. Travel can credit up to two dates after `asOfDate`.
   */
  playedDates: z
    .array(localDateSchema)
    .max(33)
    .refine((dates) => new Set(dates).size === dates.length, { error: 'List each date once.' }),
  /** How many days the player has ever played. */
  daysPlayed: countSchema,
  /** Whether the player has ever finished a Global Daily. */
  globalDailyFinished: z.boolean(),
  /** The player's Global Daily of the date before `asOfDate`, or `null` if it wasn't finished. */
  yesterday: z
    .object({
      correctCount: countSchema,
      questionCount: countSchema,
      /** DLY-06: as in a completion's result, `null` where no rank is shown. */
      percentile: z.int().min(0).max(100).nullable(),
    })
    .nullable(),
  /** The domains the player picked in onboarding (ONB-01). Empty until BE-10 stores them. */
  interests: z.array(slugSchema).max(64),
});

export type Today = z.infer<typeof todaySchema>;

export const getToday = defineEndpoint({
  id: 'progress.today',
  area: 'progress',
  method: 'GET',
  path: '/me/today',
  access: 'player',
  summary: "The player's days played, yesterday's result and interests, for Today.",
  params: null,
  query: progressQuerySchema,
  body: null,
  idempotencyKey: false,
  caching: 'none',
  success: { status: 200, body: todaySchema },
  errors: [],
});
