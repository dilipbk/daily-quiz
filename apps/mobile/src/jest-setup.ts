import { jest } from '@jest/globals';

// Importing the real SDK starts a cleanup interval that keeps Jest from exiting.
jest.mock('@sentry/react-native', () => ({
  init: jest.fn(),
  captureException: jest.fn(),
  wrap: <T>(component: T) => component,
}));
