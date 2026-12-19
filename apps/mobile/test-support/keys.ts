import { jest } from '@jest/globals';
import { act } from '@testing-library/react-native';

interface KeyEventMock {
  useKeyEventListener: jest.Mock<(listener: (event: object) => void, options?: object) => unknown>;
  startListening: jest.Mock;
  stopListening: jest.Mock;
}

/** `expo-key-event` as `jest-setup.ts` mocks it. */
export const keyEvents = () => jest.requireMock<KeyEventMock>('expo-key-event');

/** A hardware key, as the native listener reports it. */
export const pressKey = (key: string) =>
  act(() => {
    keyEvents().useKeyEventListener.mock.lastCall?.[0]({ key, eventType: 'press' });
  });
