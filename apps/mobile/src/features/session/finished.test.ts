import { afterEach, describe, expect, it } from '@jest/globals';
import { act, renderHook } from '@testing-library/react-native';

import { clearPlayerData, clearQueries, keepPlayer, resultStore } from '../../lib/api/query-client';
import { saveFinished, useFinished, type FinishedDaily } from './finished';

const daily = (date: string, correct = 2): FinishedDaily => ({
  sessionId: `session-${date}`,
  date,
  creditedDate: date,
  domain: 'geography',
  marks: [true, false, true].map((_, i) => i < correct),
  elapsedMs: 41_000,
});
const noon = (date: string) => Date.parse(`${date}T12:00:00Z`);
const read = async (sessionId: string) =>
  (await renderHook(useFinished)).result.current.find((daily) => daily.sessionId === sessionId);

afterEach(() => {
  clearPlayerData();
});

describe('the finished daily, kept until FE-07 sends it (DLY-04)', () => {
  it('reads back what was saved', async () => {
    saveFinished(daily('2026-12-18'), noon('2026-12-18'));
    expect(await read('session-2026-12-18')).toEqual(daily('2026-12-18'));
    expect(await read('session-2026-12-17')).toBeUndefined();
  });

  it('shows a save to the screens already reading it', async () => {
    const { result } = await renderHook(useFinished);
    expect(result.current).toEqual([]);
    await act(() => {
      saveFinished(daily('2026-12-18'), noon('2026-12-18'));
    });
    expect(result.current).toEqual([daily('2026-12-18')]);
  });

  it('keeps one record when the same session is saved twice', async () => {
    saveFinished(daily('2026-12-18', 1), noon('2026-12-18'));
    saveFinished(daily('2026-12-18', 3), noon('2026-12-18'));
    expect((await read('session-2026-12-18'))?.marks).toEqual([true, true, true]);
  });

  it('keeps the dates still open somewhere, for a flight west, and drops the rest', async () => {
    saveFinished(daily('2026-12-16'), noon('2026-12-16'));
    saveFinished(daily('2026-12-17'), noon('2026-12-17'));
    // 06:00 UTC: the 17th still runs west of UTC-6, and the 16th is over everywhere.
    saveFinished(daily('2026-12-18'), Date.parse('2026-12-18T06:00:00Z'));
    expect(await read('session-2026-12-16')).toBeUndefined();
    expect(await read('session-2026-12-17')).toBeDefined();
  });

  it('stays when the cache is cleared, as after an app update', async () => {
    saveFinished(daily('2026-12-18'), noon('2026-12-18'));
    clearQueries();
    expect(await read('session-2026-12-18')).toBeDefined();
  });

  it('drops what an older version saved in another shape', async () => {
    resultStore.set('dailies', JSON.stringify([{ sessionId: 'session-2026-12-18', score: 2 }]));
    expect((await renderHook(useFinished)).result.current).toEqual([]);
  });

  it('reads a store that is not JSON as empty, so Today never crashes on it', async () => {
    resultStore.set('dailies', '{not json');
    expect((await renderHook(useFinished)).result.current).toEqual([]);
  });

  it('drops a kept record whose date is not a calendar date, keeps the rest, and saves past it', async () => {
    resultStore.set(
      'dailies',
      JSON.stringify([daily('2026-12-17'), { ...daily('2026-12-16'), date: '18-12-2026' }]),
    );
    expect((await renderHook(useFinished)).result.current).toEqual([daily('2026-12-17')]);
    saveFinished(daily('2026-12-18'), noon('2026-12-18'));
    expect(await read('session-2026-12-18')).toBeDefined();
  });

  it('goes with the player', async () => {
    keepPlayer('player-1');
    saveFinished(daily('2026-12-18'), noon('2026-12-18'));
    keepPlayer('player-1');
    expect(await read('session-2026-12-18')).toBeDefined();
    keepPlayer('player-2');
    expect(await read('session-2026-12-18')).toBeUndefined();
    saveFinished(daily('2026-12-18'), noon('2026-12-18'));
    clearPlayerData();
    expect(await read('session-2026-12-18')).toBeUndefined();
  });
});
