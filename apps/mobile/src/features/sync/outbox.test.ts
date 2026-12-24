import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { completionFixture, completionResultFixture } from '@repo/contracts/fixtures';
import { act, renderHook } from '@testing-library/react-native';

import { clearPlayerData, clearQueries, keepPlayer, outboxStore } from '../../lib/api/query-client';
import * as reporter from '../../lib/reporter';
import {
  keepRecord,
  type NewRecord,
  pruneOutbox,
  readRecords,
  settle,
  useFinished,
} from './outbox';

const reported = jest.spyOn(reporter, 'reportError').mockImplementation(() => undefined);

const record = (date: string, idempotencyKey = `key-${date}`): NewRecord => ({
  sessionId: `session-${date}`,
  playerId: 'player-1',
  idempotencyKey,
  completion: { ...completionFixture, completedAt: `${date}T12:00:00.000Z` },
  date,
  creditedDate: date,
  domain: 'geography',
  marks: [true, false, true],
  elapsedMs: 41_000,
  xp: 24,
});
const noon = (date: string) => Date.parse(`${date}T12:00:00Z`);
const finished = async () => (await renderHook(useFinished)).result.current;
const read = async (sessionId: string) =>
  (await finished()).find((daily) => daily.sessionId === sessionId);
const stored = (sessionId: string) =>
  JSON.parse(outboxStore.getString(sessionId) ?? 'null') as Record<string, unknown> | null;

afterEach(() => {
  clearPlayerData();
  reported.mockClear();
});

describe('the outbox: a finished session waits in its own record (OFF-03, ADR 0040)', () => {
  it('keeps one key per session, with the completion and its idempotency key', () => {
    keepRecord(record('2026-12-18'));
    keepRecord(record('2026-12-19'));
    expect(outboxStore.getAllKeys().sort()).toEqual(['session-2026-12-18', 'session-2026-12-19']);
    expect(stored('session-2026-12-18')).toMatchObject({
      idempotencyKey: 'key-2026-12-18',
      completion: record('2026-12-18').completion,
    });
  });

  it('never changes the key or the body of a session it holds: the first write wins', () => {
    expect(keepRecord(record('2026-12-18', 'first'))).toBe(true);
    expect(keepRecord({ ...record('2026-12-18', 'second'), marks: [false] })).toBe(false);
    expect(stored('session-2026-12-18')).toMatchObject({ idempotencyKey: 'first' });
  });

  it('shows a record to the screens already reading it, as waiting', async () => {
    const { result } = await renderHook(useFinished);
    expect(result.current).toEqual([]);
    await act(() => {
      keepRecord(record('2026-12-18'));
    });
    expect(result.current).toEqual([
      expect.objectContaining({
        sessionId: 'session-2026-12-18',
        creditedDate: '2026-12-18',
        marks: [true, false, true],
        sync: 'waiting',
        result: undefined,
      }),
    ]);
  });

  it('is synced once its result is written, refused once a refusal is', async () => {
    keepRecord(record('2026-12-18'));
    keepRecord(record('2026-12-19'));
    expect(
      settle('session-2026-12-18', { result: completionResultFixture }, 'key-2026-12-18'),
    ).toBe(true);
    expect(settle('session-2026-12-19', { refusal: 'not_found' }, 'key-2026-12-19')).toBe(true);
    expect((await read('session-2026-12-18'))?.sync).toBe('synced');
    expect((await read('session-2026-12-18'))?.result).toEqual(completionResultFixture);
    expect((await read('session-2026-12-19'))?.sync).toBe('refused');
  });

  it('takes no answer for a record that has gone, or that now has another key', () => {
    expect(settle('session-2026-12-18', { result: completionResultFixture }, 'key')).toBe(false);
    expect(outboxStore.getAllKeys()).toEqual([]);
    keepRecord(record('2026-12-18', 'new-key'));
    expect(settle('session-2026-12-18', { result: completionResultFixture }, 'old-key')).toBe(
      false,
    );
    expect(stored('session-2026-12-18')?.result).toBeUndefined();
  });

  it('settles a record once: a later answer changes nothing', () => {
    keepRecord(record('2026-12-18'));
    expect(
      settle('session-2026-12-18', { result: completionResultFixture }, 'key-2026-12-18'),
    ).toBe(true);
    expect(settle('session-2026-12-18', { refusal: 'not_found' }, 'key-2026-12-18')).toBe(false);
    expect(stored('session-2026-12-18')?.refusal).toBeUndefined();
  });

  it('reads the records oldest first, by when each was finished (OFF-03)', () => {
    keepRecord(record('2026-12-19'));
    keepRecord(record('2026-12-18'));
    expect(readRecords().map(({ sessionId }) => sessionId)).toEqual([
      'session-2026-12-18',
      'session-2026-12-19',
    ]);
  });

  it('drops a settled record once its date is over everywhere, and never a waiting one', async () => {
    for (const date of ['2026-12-16', '2026-12-17']) {
      keepRecord(record(date));
      settle(`session-${date}`, { result: completionResultFixture }, `key-${date}`);
    }
    keepRecord(record('2026-12-15'));
    // 06:00 UTC: the 17th still runs west of UTC-6, and the 16th is over everywhere.
    pruneOutbox(Date.parse('2026-12-18T06:00:00Z'));
    expect(await read('session-2026-12-16')).toBeUndefined();
    expect(await read('session-2026-12-17')).toBeDefined();
    // The server never refuses a late completion (ADR 0121 d3).
    expect((await read('session-2026-12-15'))?.sync).toBe('waiting');
  });

  it('stays when the cache is cleared, as after an app update', async () => {
    keepRecord(record('2026-12-18'));
    clearQueries();
    expect(await read('session-2026-12-18')).toBeDefined();
  });

  it('takes a record kept before the Daily 5 was sent as a Global Daily', async () => {
    outboxStore.set('session-2026-12-18', JSON.stringify(record('2026-12-18')));
    keepRecord({ ...record('2026-12-19'), source: 'daily_5' });
    expect((await finished()).map(({ source }) => source)).toEqual(['global_daily', 'daily_5']);
    expect(readRecords()).toHaveLength(2);
  });

  it('keeps and does not show a record whose display fields an older version wrote', async () => {
    outboxStore.set(
      'session-2026-12-18',
      JSON.stringify({ ...record('2026-12-18'), marks: 'two of three', date: '18-12-2026' }),
    );
    expect(await finished()).toEqual([]);
    pruneOutbox(noon('2027-01-30'));
    expect(stored('session-2026-12-18')).not.toBeNull();
  });

  it('reports a record it cannot read once, and keeps it for a newer version', async () => {
    outboxStore.set('session-2026-12-18', '{not json');
    outboxStore.set('session-2026-12-19', JSON.stringify({ sessionId: 'session-2026-12-19' }));
    expect(await finished()).toEqual([]);
    expect(await finished()).toEqual([]);
    pruneOutbox(noon('2027-01-30'));
    expect(outboxStore.getAllKeys().sort()).toEqual(['session-2026-12-18', 'session-2026-12-19']);
    expect(reported).toHaveBeenCalledTimes(2);
    expect(String(reported.mock.calls[0]?.[0])).not.toContain('session-');
  });

  it('goes with the player, and the count it drops is reported without ids', () => {
    keepPlayer('player-1');
    keepRecord(record('2026-12-18'));
    keepPlayer('player-1');
    expect(outboxStore.getAllKeys()).toHaveLength(1);
    keepPlayer('player-2');
    expect(outboxStore.getAllKeys()).toEqual([]);
    expect(String(reported.mock.calls.at(-1)?.[0])).toContain('1 result not yet sent');
    expect(String(reported.mock.calls.at(-1)?.[0])).not.toContain('player-');
    keepRecord(record('2026-12-18'));
    clearPlayerData();
    expect(outboxStore.getAllKeys()).toEqual([]);
  });
});
