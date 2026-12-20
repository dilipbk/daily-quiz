import { afterEach, describe, expect, it } from '@jest/globals';
import { act, renderHook } from '@testing-library/react-native';

import { setFontScale } from '../set-font-scale';
import { storage } from './storage';
import { timerSettingKey, useTimerSetting } from './timer-setting';

afterEach(() => {
  storage.remove(timerSettingKey);
  setFontScale(1);
});

describe('the timer setting (A11Y-08, ADR 0115)', () => {
  it('is Standard by default, and Untimed by default at the accessibility text sizes', async () => {
    const { result, rerender } = await renderHook(() => useTimerSetting());
    expect(result.current).toBe('standard');
    await act(() => {
      setFontScale(1.5);
    });
    await rerender({});
    expect(result.current).toBe('untimed');
  });

  it("keeps the player's own choice at every text size", async () => {
    storage.set(timerSettingKey, 'x2');
    setFontScale(2);
    const { result } = await renderHook(() => useTimerSetting());
    expect(result.current).toBe('x2');
  });

  it('ignores a value it does not know', async () => {
    storage.set(timerSettingKey, 'x3');
    const { result } = await renderHook(() => useTimerSetting());
    expect(result.current).toBe('standard');
  });
});
