import { ApiError } from './api-error';

const maxRetries = 2;
const maxRetryAfterSeconds = 60;
const transientCodes = ['network_error', 'timeout'];
const transientStatuses = [429, 502, 503, 504];

/** Whether a failed request is worth repeating. `failures` counts the ones before this. */
export function shouldRetry(failures: number, error: Error): boolean {
  if (failures >= maxRetries || !(error instanceof ApiError)) return false;
  if ((error.retryAfterSeconds ?? 0) > maxRetryAfterSeconds) return false;
  return transientCodes.includes(error.code) || transientStatuses.includes(error.status ?? 0);
}

/** `Retry-After` when the API gave one; otherwise up to 1 s, then up to 2 s, at random. */
export function retryDelayMs(failures: number, error: Error): number {
  const seconds = error instanceof ApiError ? error.retryAfterSeconds : undefined;
  return seconds === undefined ? Math.random() * 1000 * 2 ** failures : seconds * 1000;
}
