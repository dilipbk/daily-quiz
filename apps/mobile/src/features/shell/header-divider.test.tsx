import { describe, expect, it, jest } from '@jest/globals';
import { renderHook } from '@testing-library/react-native';
import { type NativeScrollEvent, type NativeSyntheticEvent, Platform } from 'react-native';

import { useHeaderDivider } from './navigation';

const mockSetOptions = jest.fn();
jest.mock('expo-router', () => ({ useNavigation: () => ({ setOptions: mockSetOptions }) }));

describe("the header's divider (DS-13 §3)", () => {
  it('flips only when the content crosses the top', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const { result } = await renderHook(useHeaderDivider);
    for (const y of [0, 4, 30, 0, -12, 8]) {
      result.current?.({
        nativeEvent: { contentOffset: { x: 0, y } },
      } as NativeSyntheticEvent<NativeScrollEvent>);
    }
    expect(mockSetOptions.mock.calls).toEqual([
      [{ headerShadowVisible: true }],
      [{ headerShadowVisible: false }],
      [{ headerShadowVisible: true }],
    ]);
  });
});
