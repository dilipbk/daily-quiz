// Development only (ADR 0042): src/lib/api loads this behind `__DEV__`, and lint refuses any other
// import outside the tests, because one would ship the fake server.
export { scenarios } from '@repo/contracts/fake';

export { fakeTransport } from './fake-transport';
export { memorySecrets } from './memory-secrets';
