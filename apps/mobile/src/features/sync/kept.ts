import { endpoints, type DailySet, type Session } from '@repo/contracts';
import { isDailyOpen, parseLocalDate } from '@repo/game-rules';

import { keptStore } from '../../lib/api/query-client';

// The kept dailies (OFF-01, ADR 0130): each Global Daily this device has fetched, its session and
// its questions under one key per date, outside the query cache, so an app update keeps them.

type GlobalDailySession = Extract<Session, { source: 'global_daily' }>;
interface Kept {
  readonly session?: { readonly value: unknown; readonly keptAt: number };
  readonly set?: { readonly value: unknown; readonly keptAt: number };
}

function read(date: string): Kept {
  try {
    return JSON.parse(keptStore.getString(date) ?? '{}') as Kept;
  } catch {
    return {};
  }
}

function write(date: string, part: keyof Kept, value: unknown) {
  keptStore.set(date, JSON.stringify({ ...read(date), [part]: { value, keptAt: Date.now() } }));
}

export const keepSession = (session: GlobalDailySession) => {
  write(session.date, 'session', session);
};

export const keepSet = ({ date }: GlobalDailySession, set: DailySet) => {
  write(date, 'set', set);
};

/** The kept session of a date, and when it was kept. One this version can't read is none. */
export function keptSession(date: string) {
  const { session } = read(date);
  const parsed = endpoints.createSession.success.body.safeParse(session?.value).data;
  return parsed?.source === 'global_daily' && session
    ? { session: parsed, keptAt: session.keptAt }
    : undefined;
}

/** The kept questions of a session, if they are of its content version. */
export function keptSet({ date, contentVersion }: GlobalDailySession) {
  const { set } = read(date);
  const kept = keptSession(date);
  const parsed = endpoints.getGlobalDailySet.success.body.safeParse(set?.value).data;
  return parsed && set && kept?.session.contentVersion === contentVersion
    ? { set: parsed, keptAt: set.keptAt }
    : undefined;
}

/** Drops each kept date that is over everywhere. */
export function pruneKept(now = Date.now()) {
  for (const date of keptStore.getAllKeys()) {
    if (!isDailyOpen(parseLocalDate(date), now)) keptStore.remove(date);
  }
}
