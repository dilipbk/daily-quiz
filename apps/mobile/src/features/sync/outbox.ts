import {
  completionResultSchema,
  localDateSchema,
  type Completion,
  type CompletionResult,
} from '@repo/contracts';
import { isDailyOpen, parseLocalDate } from '@repo/game-rules';
import { useSyncExternalStore } from 'react';
import * as z from 'zod';

import { outboxStore } from '../../lib/api/query-client';
import { reportError } from '../../lib/reporter';

// The outbox (OFF-03, ADR 0130): one MMKV key per session (ADR 0040), written before the first
// send and kept until its date is over everywhere. Only the envelope is needed to send it, so a
// record a newer version can no longer show is still sent, and one it cannot read is never lost.

const envelopeSchema = z.object({
  sessionId: z.string(),
  /** The player it was played as: it is sent as no one else. */
  playerId: z.string().optional(),
  idempotencyKey: z.string(),
  /** The body of `sessions.complete`, sent as it was written. */
  completion: z.custom<Completion>(
    (value) => typeof (value as { completedAt?: unknown } | null)?.completedAt === 'string',
  ),
  result: z.unknown().optional(),
  /** The code of a refusal that a repeat cannot change. */
  refusal: z.string().optional(),
});

const shownSchema = z.object({
  /** Missing from records kept before the Daily 5 was sent: only Global Dailies were kept then. */
  source: z.enum(['global_daily', 'daily_5']).default('global_daily'),
  date: localDateSchema,
  /** The device's date at the finish: the day the streak counts (STK-03). */
  creditedDate: localDateSchema,
  /** The first question's, which colours the card. */
  domain: z.string(),
  /** Whether each answer was right, in order. */
  marks: z.array(z.boolean()).readonly(),
  elapsedMs: z.number(),
  /** What it earns before the server says (XP-04). */
  xp: z.number(),
});

type Envelope = z.infer<typeof envelopeSchema>;
type Shown = z.infer<typeof shownSchema>;
export type NewRecord = Omit<Envelope, 'result' | 'refusal'> & z.input<typeof shownSchema>;

/** Waiting to be sent; sent and answered; refused for good; or failed 3 times in this launch. */
export type SyncState = 'waiting' | 'failed' | 'refused' | 'synced';

/** A finished Global Daily or Daily 5, as Today, the header and the result draw it. */
export type FinishedDaily = Shown & {
  readonly sessionId: string;
  readonly sync: SyncState;
  /** Being sent now: Try now's busy state (DS-04 17.18c). */
  readonly sending: boolean;
  readonly result: CompletionResult | undefined;
};

/** The failed sends after which a record shows "Couldn't sync yet" (DS-04 §4.3). */
const failuresShown = 3;

// What this launch knows and the disk does not: failures and sends under way.
const failures = new Map<string, number>();
const sending = new Set<string>();
const reported = new Set<string>();
/** The session whose answer changed the streak the player saw, until a screen has told it (STK-02). */
let correction: string | undefined;
const listeners = new Set<() => void>();
let version = 0;
const changed = () => {
  version += 1;
  for (const listener of listeners) listener();
};
outboxStore.addOnValueChangedListener(() => {
  // An empty outbox is another player's: a correction keeps its record.
  if (outboxStore.getAllKeys().length === 0) correction = undefined;
  changed();
});

function parse(key: string): (Envelope & { shown?: Shown }) | undefined {
  const text = outboxStore.getString(key);
  if (text === undefined) return undefined;
  try {
    const json: unknown = JSON.parse(text);
    const envelope = envelopeSchema.parse(json);
    return { ...envelope, shown: shownSchema.safeParse(json).data };
  } catch {
    // Once per launch, and without the key: it is the session's id.
    if (!reported.has(key)) reportError(new Error('A kept completion could not be read.'));
    reported.add(key);
    return undefined;
  }
}

/** Every record that can be sent, settled or not, oldest first. */
export const readRecords = () =>
  outboxStore
    .getAllKeys()
    .flatMap((key) => parse(key) ?? [])
    .sort((a, b) => (a.completion.completedAt < b.completion.completedAt ? -1 : 1));

/** Writes it unless its session already has a record, so a key and its body never change. */
export function keepRecord(record: NewRecord): boolean {
  if (outboxStore.contains(record.sessionId)) return false;
  outboxStore.set(record.sessionId, JSON.stringify(record));
  // A session cleared and played again starts with no failures.
  failures.delete(record.sessionId);
  // At once: on a device the store's own listener is told only after this code has gone on.
  changed();
  return true;
}

/** Whether the server has answered a record, with a result or a refusal. */
export const isSettled = ({ result, refusal }: { result?: unknown; refusal?: string }) =>
  result !== undefined || refusal !== undefined;

/**
 * Writes the server's answer into a record still waiting under `idempotencyKey`: an answer that
 * comes after the record was cleared or replaced is dropped.
 */
export function settle(
  sessionId: string,
  answer: { result: CompletionResult } | { refusal: string },
  idempotencyKey: string,
): boolean {
  const record = parse(sessionId);
  if (!record || isSettled(record)) return false;
  if (record.idempotencyKey !== idempotencyKey) return false;
  const json = JSON.parse(outboxStore.getString(sessionId) ?? '{}') as object;
  outboxStore.set(sessionId, JSON.stringify({ ...json, ...answer }));
  failures.delete(sessionId);
  changed();
  return true;
}

/** Drops each answered record whose date is over everywhere. A waiting one stays for ever. */
export function pruneOutbox(now = Date.now()) {
  for (const record of readRecords()) {
    if (record.sessionId === correction) continue;
    const date = record.shown?.date;
    // Without a date to show, an answered record is no use to keep.
    if (isSettled(record) && (!date || !isDailyOpen(parseLocalDate(date), now))) {
      outboxStore.remove(record.sessionId);
    }
  }
}

/** Counts a failed send, and gives the count in this launch. */
export function noteFailure(sessionId: string): number {
  const count = (failures.get(sessionId) ?? 0) + 1;
  failures.set(sessionId, count);
  changed();
  return count;
}

export function noteSending(sessionId: string, now: boolean) {
  if (now) sending.add(sessionId);
  else sending.delete(sessionId);
  changed();
}

/** Keeps a correction of the streak to tell, or none once it is told. */
export function noteCorrection(sessionId: string | undefined) {
  if (correction === sessionId) return;
  correction = sessionId;
  changed();
}

function stateOf(record: Envelope): SyncState {
  if (record.result !== undefined) return 'synced';
  if (record.refusal !== undefined) return 'refused';
  return (failures.get(record.sessionId) ?? 0) >= failuresShown ? 'failed' : 'waiting';
}

let snapshot: { version: number; finished: readonly FinishedDaily[] } | undefined;
/** Every finished daily the outbox holds, with its sync state (RES-05). */
export function finishedDailies(): readonly FinishedDaily[] {
  if (snapshot?.version !== version) {
    snapshot = {
      version,
      finished: readRecords().flatMap((record) =>
        record.shown
          ? {
              ...record.shown,
              sessionId: record.sessionId,
              sync: stateOf(record),
              sending: sending.has(record.sessionId),
              result: completionResultSchema.safeParse(record.result).data,
            }
          : [],
      ),
    };
  }
  return snapshot.finished;
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** `finishedDailies`, kept up to date. */
export const useFinished = () => useSyncExternalStore(subscribe, finishedDailies, finishedDailies);

/** The session whose answer corrected the streak, until a screen has told it. */
export const useCorrection = () => {
  const read = () => correction;
  return useSyncExternalStore(subscribe, read, read);
};
