import { endpoints } from '@repo/contracts';
import { queryOptions } from '@tanstack/react-query';

import { api } from '../../lib/api';

/** The player's username and avatar (ADR 0131). */
export const profileQuery = () =>
  queryOptions({
    queryKey: ['profile'],
    queryFn: ({ signal }) => api.call(endpoints.getProfile, {}, { signal }),
  });
