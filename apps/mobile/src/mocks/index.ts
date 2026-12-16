// Development only (ADR 0042): src/lib/api loads this behind `__DEV__`.
export { scenarios } from '@repo/contracts/fake';

export { fakeTransport } from './fake-transport';
export { memorySecrets } from './memory-secrets';
