import { afterEach, describe, expect, it } from '@jest/globals';
import { act, renderHook } from '@testing-library/react-native';

import { clearPlayerData, progressStore } from '../../lib/api/query-client';
import {
  dropProgress,
  dropProgressBefore,
  readProgress,
  saveProgress,
  useProgress,
  type SessionProgress,
} from './session-progress';

const progress = (date = '2026-12-20', sessionId = `session-${date}`): SessionProgress => ({
  v: 1,
  sessionId,
  date,
  startedAt: Date.parse('2026-12-20T08:58:00Z'),
  timer: 'standard',
  index: 2,
  phase: 'presenting',
  answers: [
    {
      questionId: 'q1',
      answer: { type: 'single_choice', response: { optionId: 'c' } },
      elapsedMs: 4200,
      pausedMs: 0,
    },
    { questionId: 'q2', answer: null, elapsedMs: 20_000, pausedMs: 1200 },
  ],
  openMs: 8000,
  pausedMs: 300,
  savedAt: Date.parse('2026-12-20T09:00:00Z'),
});

afterEach(() => {
  clearPlayerData();
});

describe('saved progress (§10.6, ADR 0129)', () => {
  it('reads back what was saved, by session', () => {
    saveProgress(progress());
    expect(readProgress('session-2026-12-20')).toEqual(progress());
    expect(readProgress('session-2026-12-19')).toBeUndefined();
  });

  it('drops a record that does not parse, such as one an older version saved', () => {
    progressStore.set('session-2026-12-20', JSON.stringify({ ...progress(), v: 0 }));
    progressStore.set('broken', '{');
    expect(readProgress('session-2026-12-20')).toBeUndefined();
    expect(readProgress('broken')).toBeUndefined();
    expect(progressStore.getAllKeys()).toEqual([]);
  });

  it('is gone once dropped, and from the screens reading it', async () => {
    saveProgress(progress());
    const { result } = await renderHook(() => useProgress('session-2026-12-20'));
    expect(result.current).toEqual(progress());
    await act(() => {
      dropProgress('session-2026-12-20');
    });
    expect(result.current).toBeUndefined();
  });

  it('drops the dailies of earlier dates at midnight, and says which (DLY-04, DS-04 2.4)', () => {
    saveProgress(progress('2026-12-19'));
    saveProgress(progress('2026-12-20'));
    expect(dropProgressBefore('2026-12-20')).toEqual(['2026-12-19']);
    expect(progressStore.getAllKeys()).toEqual(['session-2026-12-20']);
    expect(dropProgressBefore('2026-12-20')).toEqual([]);
  });

  it('keeps quizzes and challenges past midnight, and says only of a Global Daily (PLAY-07)', () => {
    saveProgress({ ...progress('2026-12-19', 'quiz'), source: 'quiz' });
    saveProgress({ ...progress('2026-12-19', 'challenge'), source: 'challenge' });
    saveProgress({ ...progress('2026-12-19', 'daily5'), source: 'daily_5' });
    expect(dropProgressBefore('2026-12-20')).toEqual([]);
    saveProgress({ ...progress('2026-12-19'), source: 'global_daily' });
    expect(dropProgressBefore('2026-12-20')).toEqual(['2026-12-19']);
    expect(progressStore.getAllKeys().sort()).toEqual(['challenge', 'quiz']);
  });

  it('is cleared with the rest of the player data', () => {
    saveProgress(progress());
    clearPlayerData();
    expect(progressStore.getAllKeys()).toEqual([]);
  });
});
