import { localDateSchema } from '@repo/contracts';
import { isDailyOpen, parseLocalDate } from '@repo/game-rules';
import { useMMKVString } from 'react-native-mmkv';
import * as z from 'zod';

import { resultStore } from '../../lib/api/query-client';

const finishedDaily = z
  .object({
    sessionId: z.string(),
    date: localDateSchema,
    /** The device's date at the finish: the day the streak counts (STK-03). */
    creditedDate: localDateSchema,
    /** The first question's, which colours the card. */
    domain: z.string(),
    /** Whether each answer was right, in order. */
    marks: z.array(z.boolean()).readonly(),
    elapsedMs: z.number(),
  })
  .readonly();

/** A finished Global Daily, kept on the phone until it is sent. */
export type FinishedDaily = z.infer<typeof finishedDaily>;

const key = 'dailies';
// A record in a shape an older version saved is dropped, as is a store that is not JSON.
function parse(json: string | undefined): FinishedDaily[] {
  try {
    return z
      .array(z.unknown())
      .parse(JSON.parse(json ?? '[]'))
      .flatMap((record) => finishedDaily.safeParse(record).data ?? []);
  } catch {
    return [];
  }
}

/** Saves it in place of an earlier save of its session. Dates over everywhere are dropped. */
export function saveFinished(daily: FinishedDaily, now = Date.now()) {
  const kept = parse(resultStore.getString(key)).filter(
    ({ sessionId, date }) =>
      sessionId !== daily.sessionId && isDailyOpen(parseLocalDate(date), now),
  );
  resultStore.set(key, JSON.stringify([...kept, daily]));
}

/** Every finished daily kept, oldest first. */
export function useFinished(): readonly FinishedDaily[] {
  const [json] = useMMKVString(key, resultStore);
  return parse(json);
}
