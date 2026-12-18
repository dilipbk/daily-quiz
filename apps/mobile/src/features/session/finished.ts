import { isDailyOpen, parseLocalDate } from '@repo/game-rules';
import { useMMKVString } from 'react-native-mmkv';

import { resultStore } from '../../lib/api/query-client';

/** A finished Global Daily, kept on the phone until FE-07's outbox sends it. */
export interface FinishedDaily {
  readonly sessionId: string;
  readonly date: string;
  /** The device's date at the finish: the day the streak counts (STK-03). */
  readonly creditedDate: string;
  /** The first question's, which colours the card. */
  readonly domain: string;
  /** Whether each answer was right, in order. */
  readonly marks: readonly boolean[];
  readonly elapsedMs: number;
}

const key = 'dailies';
const parse = (json: string | undefined): FinishedDaily[] =>
  json === undefined ? [] : (JSON.parse(json) as FinishedDaily[]);

/** Saves it in place of an earlier save of its session. Dates over everywhere are dropped. */
export function saveFinished(daily: FinishedDaily, now = Date.now()) {
  const kept = parse(resultStore.getString(key)).filter(
    ({ sessionId, date }) =>
      sessionId !== daily.sessionId && isDailyOpen(parseLocalDate(date), now),
  );
  resultStore.set(key, JSON.stringify([...kept, daily]));
}

export function useFinished(sessionId: string | undefined): FinishedDaily | undefined {
  const [json] = useMMKVString(key, resultStore);
  return parse(json).find((daily) => daily.sessionId === sessionId);
}
