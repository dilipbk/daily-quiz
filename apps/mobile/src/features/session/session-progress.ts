import { localDateSchema } from '@repo/contracts';
import { mvpRegistry } from '@repo/quiz-engine';
import { useMMKVString } from 'react-native-mmkv';
import * as z from 'zod';

import { progressStore } from '../../lib/api/query-client';
import { timerSettings } from '../../lib/timer-setting';

const sessionProgress = z
  .object({
    v: z.literal(1),
    sessionId: z.string(),
    date: localDateSchema,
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
    // Dropped below.
  }
  progressStore.remove(sessionId);
  return undefined;
}

export function saveProgress(progress: SessionProgress) {
  progressStore.set(progress.sessionId, JSON.stringify(progress));
}

export const readProgress = (sessionId: string) =>
  parse(sessionId, progressStore.getString(sessionId));

export function dropProgress(sessionId: string) {
  progressStore.remove(sessionId);
}

/** Drops each session of a date before `date`, which closed at its midnight. Returns how many. */
export function dropProgressBefore(date: string) {
  const closed = progressStore
    .getAllKeys()
    .filter((sessionId) => (readProgress(sessionId)?.date ?? date) < date);
  for (const sessionId of closed) progressStore.remove(sessionId);
  return closed.length;
}

export function useProgress(sessionId: string) {
  const [json] = useMMKVString(sessionId, progressStore);
  return parse(sessionId, json);
}
