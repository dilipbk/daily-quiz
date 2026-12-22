import { endpoints } from '@repo/contracts';
import { queryOptions, useQuery } from '@tanstack/react-query';

import { api } from '../../lib/api';

// Nothing above 9 is drawn, so ten tell "9" from "9+".
const LIMIT = 10;

/** Compete's badge: the count, "9+" above 9, nothing at 0 (DS-13 decision 6). */
export function badgeText(count: number) {
  if (count === 0) return undefined;
  return count > 9 ? '9+' : String(count);
}

/** The first challenges on the player's turn (CHL-03), enough for Compete's badge. */
export const competeBadgeQuery = queryOptions({
  queryKey: ['challenges', 'to_play', LIMIT],
  queryFn: ({ signal }) =>
    api.call(endpoints.listChallenges, { query: { status: 'to_play', limit: LIMIT } }, { signal }),
});

/** Compete's badge, on both platforms. */
export function useCompeteBadge() {
  const { data } = useQuery(competeBadgeQuery);
  const count = data?.items.length ?? 0;
  return { count, text: badgeText(count) };
}
