import { endpoints, type Progress } from '@repo/contracts';
import { onlineManager } from '@tanstack/react-query';
import { useEffect } from 'react';
import { randomUUID } from 'expo-crypto';

import { api } from '../../lib/api';
import { ApiError } from '../../lib/api/api-error';
import { cacheStore, queryClient } from '../../lib/api/query-client';
import { reportError } from '../../lib/reporter';
import { useWake } from '../../lib/use-wake';
import {
  finishedDailies,
  isSettled,
  keepRecord,
  type NewRecord,
  noteCorrection,
  noteFailure,
  noteSending,
  pruneOutbox,
  readRecords,
  settle,
} from './outbox';
import { progressQuery, withUnsent } from './progress';
import { keepDay, todayQuery } from './today';

// Sending the outbox (OFF-03, ADR 0130). The outbox is the retry: each call is sent once
// (ADR 0122 d3), and a record is sent again on the next trigger once its backoff has passed.

/** `sessions.complete`'s refusals that a repeat of the same body cannot change. */
const refusals = new Set([
  'invalid_request',
  'not_found',
  'session_expired',
  'payload_too_large',
  'idempotency_key_reused',
]);
const firstBackoffMs = 2000;
const maxBackoffMs = 15 * 60_000;

/**
 * When each record may be sent again, on `performance.now`, which a change of clock doesn't move.
 * `byServer`: a `Retry-After` said so, which Try now keeps to.
 */
const sendAfter = new Map<string, { at: number; byServer: boolean }>();
let running: Promise<void> | undefined;
let again = false;
let timer: ReturnType<typeof setTimeout> | undefined;
/** When the outbox last looked at what is due. */
let lookedAt = 0;

/** The streak the player was last told: at the last finish, or by the last answer. */
let told: number | undefined;
/** The streak the player sees with this progress; it doesn't depend on the date. */
const streakShown = (progress: Progress) =>
  withUnsent(progress, finishedDailies(), progress.asOfDate).streak.current;

const player = () => cacheStore.getString('playerId');

async function sendOne(record: ReturnType<typeof readRecords>[number]) {
  const { sessionId, idempotencyKey, playerId } = record;
  // A record kept before the first sign-in goes as whoever signs in; the API refuses another player.
  const ownedHere = () => playerId === undefined || player() === playerId;
  noteSending(sessionId, true);
  try {
    const result = await api.call(
      endpoints.completeSession,
      { params: { sessionId }, body: record.completion },
      { idempotencyKey },
    );
    sendAfter.delete(sessionId);
    if (!ownedHere()) return;
    const { queryKey } = progressQuery();
    const today = { queryKey: todayQuery().queryKey };
    await Promise.all([queryClient.cancelQueries({ queryKey }), queryClient.cancelQueries(today)]);
    const cached = queryClient.getQueryData(queryKey);
    // After a restart, what this launch has shown.
    told ??= cached && streakShown(cached);
    // From here in one tick: a render between the record and the progress would show old figures.
    if (!settle(sessionId, { result }, idempotencyKey)) {
      // The answer came too late to use, so what it cancelled loads again.
      void queryClient.invalidateQueries({ queryKey });
      void queryClient.invalidateQueries(today);
      return;
    }
    if (record.shown) keepDay(result.creditedDate, record.shown.source);
    void queryClient.invalidateQueries(today);
    // A repeat answers with the progress of its first credit, which may be older than ours.
    const isNewest = !cached || result.progress.serverTime >= cached.serverTime;
    if (isNewest) queryClient.setQueryData(queryKey, result.progress);
    else void queryClient.invalidateQueries({ queryKey });
    const streak = streakShown(isNewest ? result.progress : cached);
    if (told !== undefined && told !== streak) noteCorrection(sessionId);
    told = streak;
  } catch (error) {
    // A proxy's page has no problem code, so it can't be one of these.
    const code = error instanceof ApiError ? error.code : undefined;
    if (code && refusals.has(code) && ownedHere()) {
      if (settle(sessionId, { refusal: code }, idempotencyKey)) {
        reportError(new Error(`A completion was refused: ${code}.`));
      }
      return;
    }
    const failures = noteFailure(sessionId);
    const seconds = error instanceof ApiError ? error.retryAfterSeconds : undefined;
    const delayMs =
      seconds === undefined
        ? Math.random() * Math.min(maxBackoffMs, firstBackoffMs * 2 ** (failures - 1))
        : seconds * 1000;
    sendAfter.set(sessionId, {
      at: performance.now() + delayMs,
      byServer: seconds !== undefined,
    });
  } finally {
    noteSending(sessionId, false);
  }
}

async function sendDue() {
  // Again before the records go: a kill can come before the query cache is written.
  const { queryKey } = progressQuery();
  for (const { sync, result, source } of finishedDailies()) {
    if (sync !== 'synced' || !result) continue;
    keepDay(result.creditedDate, source);
    const cached = queryClient.getQueryData(queryKey);
    if (!cached || result.progress.serverTime > cached.serverTime) {
      queryClient.setQueryData(queryKey, result.progress);
    }
  }
  pruneOutbox();
  const waiting = readRecords().filter((record) => !isSettled(record));
  // A record answered or cleared needs no backoff.
  for (const sessionId of sendAfter.keys()) {
    if (!waiting.some((record) => record.sessionId === sessionId)) sendAfter.delete(sessionId);
  }
  if (!onlineManager.isOnline()) return;
  const now = performance.now();
  lookedAt = now;
  for (const record of waiting) {
    const ownedHere = record.playerId === undefined || record.playerId === player();
    if (ownedHere && (sendAfter.get(record.sessionId)?.at ?? 0) <= now) await sendOne(record);
  }
}

/** One timer for the earliest backoff still ahead, so a record goes again with no other trigger. */
function wakeForNext() {
  clearTimeout(timer);
  // Not only waits still ahead: one that ended since the last look has sent nothing yet.
  const next = Math.min(
    ...[...sendAfter.values()].map(({ at }) => at).filter((at) => at > lookedAt),
  );
  if (Number.isFinite(next) && onlineManager.isOnline()) {
    timer = setTimeout(() => void syncOutbox(), next - performance.now());
  }
}

/** Sends every record that is due. A call during a run makes the run go round once more. */
export function syncOutbox(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = sendDue()
    .catch(reportError)
    .finally(() => {
      running = undefined;
      if (again) {
        again = false;
        void syncOutbox();
      } else wakeForNext();
    });
  return running;
}

/**
 * Try now (DS-04 17.18): sends every waiting record at once, its backoff forgotten. One the server
 * told to wait is shown as being sent until its time comes.
 */
export function retryNow(): Promise<void> {
  const now = performance.now();
  for (const [sessionId, { at, byServer }] of sendAfter) {
    if (byServer && at > now) noteSending(sessionId, true);
    else sendAfter.delete(sessionId);
  }
  return syncOutbox();
}

/** A finished session: written to the outbox under a key made once, then sent (roadmap §4.3). */
export function enqueue(record: Omit<NewRecord, 'idempotencyKey' | 'playerId'>) {
  const playerId = player();
  const kept = keepRecord({
    ...record,
    idempotencyKey: randomUUID(),
    ...(playerId !== undefined && { playerId }),
  });
  if (kept) {
    sendAfter.delete(record.sessionId);
    const progress = queryClient.getQueryData(progressQuery().queryKey);
    told = progress && streakShown(progress);
  }
  void syncOutbox();
}

const wake = () => void syncOutbox();

/** For the root layout only: sends on launch, on reconnection and on return to the app (OFF-03). */
export const useOutboxSync = () => {
  useWake(wake);
  // Reconnection as the query client sees it, which `sendDue` reads.
  useEffect(
    () =>
      onlineManager.subscribe((online) => {
        if (online) wake();
      }),
    [],
  );
};
