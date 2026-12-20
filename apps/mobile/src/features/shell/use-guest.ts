import { useState } from 'react';

import { api } from '../../lib/api';
import { ApiError } from '../../lib/api/api-error';
import { useWake } from '../../lib/use-wake';

function asker() {
  let asking = false;
  let askAgain = false;
  // On `performance.now`, which a change of the device's clock doesn't move.
  let limitedUntilMs = 0;

  async function ask() {
    if (performance.now() < limitedUntilMs) return;
    askAgain = asking;
    if (asking) return;
    asking = true;
    try {
      await api.ensureGuest();
      askAgain = false;
    } catch (error) {
      const seconds = error instanceof ApiError ? error.retryAfterSeconds : undefined;
      if (seconds !== undefined) limitedUntilMs = performance.now() + seconds * 1000;
    }
    asking = false;
    // The connection can arrive while a call that began without one is still failing.
    if (askAgain) void ask();
  }
  return () => void ask();
}

/**
 * For the root layout only: asks for the device's guest after the first frame, at each change of
 * connection and at each return to the app (ONB-02; ADR 0122, decision 12).
 */
export function useGuest() {
  const [ask] = useState(asker);
  useWake(ask);
}
