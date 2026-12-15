import { jest } from '@jest/globals';

// Importing the real SDK starts a cleanup interval that keeps Jest from exiting.
jest.mock('@sentry/react-native', () => ({
  init: jest.fn(),
  captureException: jest.fn(),
  wrap: <T>(component: T) => component,
}));

// Reanimated 4 views don't mount under jest-expo, so tests get this stand-in. Add what you use.
jest.mock('react-native-reanimated', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  // Every layout builder call (FadeIn.duration(150).reduceMotion(…)) returns the builder.
  const builder: unknown = new Proxy(() => builder, { get: () => builder });
  return {
    __esModule: true,
    default: { View },
    useReducedMotion: jest.fn(() => false),
    ReduceMotion: { System: 'system', Always: 'always', Never: 'never' },
    FadeIn: builder,
    FadeInDown: builder,
    FadeOut: builder,
    StretchInY: builder,
    StretchOutY: builder,
  };
});
