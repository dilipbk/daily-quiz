import { localDateSchema, sessionSourceSchema } from '@repo/contracts';
import { mvpRegistry } from '@repo/quiz-engine';
import { useMMKVString } from 'react-native-mmkv';
import * as z from 'zod';

import { progressStore } from '../../lib/api/query-client';
import { timerSettings } from '../../lib/timer-setting';

const sessionProgress = z
  .object({
    v: z.literal(1),
    sessionId: z.string(),
    /** Missing from records saved before it was kept: only Global Dailies saved progress then. */
    source: sessionSourceSchema.optional(),
    date: localDateSchema,
    /** Epoch ms: when the session first started, sent with its completion. */
    startedAt: z.number(),
    /** The setting it started with: a change waits for the next session. */
    timer: z.enum(timerSettings),
    /** The open question. */
    index: z.number().int().nonnegative(),
    /** `explaining` once the open question is answered. */
    phase: z.enum(['presenting', 'explaining']),
    /** Graded again on restore, so a change of the grade's shape can't break a saved record. */
    answers: z
      .array(
        z.object({
          questionId: z.string(),
          answer: mvpRegistry.answerSchema.nullable(),
          elapsedMs: z.number().nonnegative(),
          pausedMs: z.number().nonnegative(),
        }),
      )
      .readonly(),
    /** How long the open question's clock has run. */
    openMs: z.number().nonnegative(),
    pausedMs: z.number().nonnegative(),
    /** Epoch ms: the time from here to the restore counts as pause time (§10.3). */
    savedAt: z.number(),
  })
  .readonly();

/** An unfinished session's place, kept on the phone so a killed app resumes it (§10.6, ADR 0129). */
export type SessionProgress = z.infer<typeof sessionProgress>;

function parse(sessionId: string, json: string | undefined) {
  if (json === undefined) return undefined;
  try {
    const progress = sessionProgress.parse(JSON.parse(json));
    if (progress.sessionId === sessionId) return progress;
  } catch {
    // Not a record of ours: readProgress drops it.
  }
  return undefined;
}

/** The question to pick up at, from 1: once answered, the open question is done. */
export const placeOf = ({ index, phase }: SessionProgress, total: number) =>
  Math.min(index + (phase === 'explaining' ? 2 : 1), total);

export function saveProgress(progress: SessionProgress) {
  progressStore.set(progress.sessionId, JSON.stringify(progress));
}

/** The session's saved progress; a record that does not parse is dropped. */
export function readProgress(sessionId: string) {
  const json = progressStore.getString(sessionId);
  const progress = parse(sessionId, json);
  if (json !== undefined && !progress) progressStore.remove(sessionId);
  return progress;
}

export function dropProgress(sessionId: string) {
  progressStore.remove(sessionId);
}

/**
 * Drops each daily of a date before `date`, which closed at its midnight; a quiz or a challenge
 * stays until its own expiresAt. Returns the dates of the Global Dailies dropped.
 */
export function dropProgressBefore(date: string) {
  const dates: string[] = [];
  for (const sessionId of progressStore.getAllKeys()) {
    const progress = readProgress(sessionId);
    if (!progress || progress.date >= date) continue;
    const source = progress.source ?? 'global_daily';
    if (source !== 'global_daily' && source !== 'daily_5') continue;
    progressStore.remove(sessionId);
    if (source === 'global_daily') dates.push(progress.date);
  }
  return dates;
}

/** Reads only: a record that does not parse reads as none, and is dropped where it is read back. */
export function useProgress(sessionId: string) {
  const [json] = useMMKVString(sessionId, progressStore);
  return parse(sessionId, json);
}
