import type { Session } from '@repo/contracts';
import { matchQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useMMKVListener } from 'react-native-mmkv';

import { progressStore, queryClient } from '../../lib/api/query-client';
import { cachedSession, placeOf, readProgress } from '../session';

/** A session left midway on this device, as Today's modules show it (PLAY-07, ADR 0132). */
export interface OpenSession {
  sessionId: string;
  source: Session['source'];
  /** A quiz's, so its title can be asked for, and a challenge's session told apart. */
  quizId?: string;
  /** The open question's domain. */
  domain: string;
  /** The question to pick up at, from 1. */
  at: number;
  total: number;
  answered: number;
}

/**
 * Each session left midway and still open: saved progress (FE-03's `sessions` store) and the
 * session this device asked for. The Global Daily is the daily card's, so it is left out.
 */
export function openSessions(now = Date.now()): OpenSession[] {
  return progressStore.getAllKeys().flatMap((sessionId) => {
    const session = cachedSession(sessionId);
    if (!session || session.source === 'global_daily' || session.status === 'completed') return [];
    // A daily's progress is dropped at its local midnight, before its expiresAt (ADR 0119).
    if (session.source === 'quiz' && Date.parse(session.expiresAt) <= now) return [];
    const progress = readProgress(sessionId);
    if (!progress) return [];
    const { questions } = session.set;
    const at = placeOf(progress, questions.length);
    return [
      {
        sessionId,
        source: session.source,
        quizId: session.source === 'quiz' ? session.quizId : undefined,
        domain: questions[at - 1]?.domain ?? '',
        at,
        total: questions.length,
        answered: progress.answers.length,
      },
    ];
  });
}

/** `openSessions()`, read again whenever saved progress or a session this device has changes. */
export function useOpenSessions() {
  const [sessions, setSessions] = useState(() => openSessions());
  const changed = () => {
    setSessions(openSessions());
  };
  useMMKVListener(changed, progressStore);
  useEffect(
    () =>
      queryClient.getQueryCache().subscribe(({ type, query }) => {
        if (type === 'updated' && matchQuery({ queryKey: ['session'] }, query)) changed();
      }),
    [],
  );
  return sessions;
}
