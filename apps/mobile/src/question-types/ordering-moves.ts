/** `order` with `id` taken out and put at `place`; the rows between shift by one. */
export function moved(order: readonly string[], id: string, place: number): readonly string[] {
  const from = order.indexOf(id);
  if (from === -1 || place < 0 || place >= order.length) return order;
  const rest = order.filter((other) => other !== id);
  return [...rest.slice(0, place), id, ...rest.slice(place)];
}

/** Each row of the player's order: whether it sat right, and its place in the right one, from 1. */
export const placesOf = (order: readonly string[], right: readonly string[]) =>
  order.map((id, at) => ({ id, right: right[at] === id, belongs: right.indexOf(id) + 1 }));
