import { QueryClient } from '@tanstack/react-query';

import { retryDelayMs, shouldRetry } from './retry';

// Queries only: a mutation that ran twice could act twice (ADR 0122).
export const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: shouldRetry, retryDelay: retryDelayMs } },
});
