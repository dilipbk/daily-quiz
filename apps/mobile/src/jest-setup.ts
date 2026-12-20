import { jest } from '@jest/globals';
// Its matcher types must load before the Testing Library's, or `expect` loses the latter's.
import type {} from 'expo-router/testing-library';

import { setFontScale } from './set-font-scale';

setFontScale(1);

// Importing the real SDK starts a cleanup interval that keeps Jest from exiting.
jest.mock('@sentry/react-native', () => ({
  init: jest.fn(),
  captureException: jest.fn(),
  wrap: <T>(component: T) => component,
}));

// The one native key listener: a test presses a key with `pressKey` from `test-support/keys.ts`.
jest.mock('expo-key-event', () => {
  const startListening = jest.fn();
  const stopListening = jest.fn();
  return {
    startListening,
    stopListening,
    useKeyEventListener: jest.fn(() => ({ startListening, stopListening })),
  };
});

jest.mock('react-native-keyboard-controller', () =>
  jest.requireActual('react-native-keyboard-controller/jest'),
);

// No native audio under Jest. A test spies on `sound` to hear what plays.
jest.mock('expo-audio', () => ({
  createAudioPlayer: () => ({ play: () => undefined, seekTo: () => Promise.resolve() }),
  setAudioModeAsync: () => Promise.resolve(),
}));

jest.mock('react-native-worklets', () => ({
  scheduleOnRN: (fn: (...args: unknown[]) => void, ...args: unknown[]) => {
    fn(...args);
  },
}));

// Reanimated's own mock fails to load its worklets under jest-expo. Add what you use.
jest.mock('react-native-reanimated', () => {
  const { ScrollView, View } = jest.requireActual<typeof import('react-native')>('react-native');
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  // Every layout builder call (FadeIn.duration(150).reduceMotion(…)) returns the builder itself,
  // so a test can ask which one a component chose.
  const builder = () => {
    const self: unknown = new Proxy(() => self, { get: () => self });
    return self;
  };
  return {
    __esModule: true,
    default: { View, ScrollView, createAnimatedComponent: <T>(component: T) => component },
    useReducedMotion: jest.fn(() => false),
    useSharedValue: <T>(value: T) => {
      const shared = { value, get: () => shared.value, set: (next: T) => (shared.value = next) };
      return shared;
    },
    withSpring: <T>(value: T) => value,
    // Ends after its duration, so a test waits for what follows the animation.
    withTiming: <T>(
      value: T,
      config?: { duration?: number },
      done?: (finished: boolean) => void,
    ) => {
      if (done)
        setTimeout(() => {
          done(true);
        }, config?.duration ?? 300);
      return value;
    },
    cancelAnimation: () => undefined,
    useComposedEventHandler: () => undefined,
    useEvent: () => undefined,
    isSharedValue: () => false,
    useAnimatedStyle: (style: () => object) => style(),
    useAnimatedProps: (props: () => object) => props(),
    // Runs after each render, not on a UI-thread change, so a test sets the value first.
    useAnimatedReaction: <T>(prepare: () => T, react: (value: T) => void) => {
      useEffect(() => {
        react(prepare());
      });
    },
    useAnimatedScrollHandler: () => undefined,
    ReduceMotion: { System: 'system', Always: 'always', Never: 'never' },
    Easing: { inOut: () => undefined, bezier: () => undefined, linear: (t: number) => t },
    FadeIn: builder(),
    FadeInDown: builder(),
    ZoomIn: builder(),
    FadeOut: builder(),
    LinearTransition: builder(),
    // Keeps its frames, so a test can read them.
    Keyframe: function (frames: object) {
      const self = { frames, duration: () => self, reduceMotion: () => self };
      return self;
    },
  };
});
