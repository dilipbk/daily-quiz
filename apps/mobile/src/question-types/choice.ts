import type { AnswerState } from '../design-system/components';

/** A choice's tile: chosen and locked, then its result once revealed (§10.4). */
export function stateOf(
  id: string,
  chosen: string | undefined,
  right: string,
  revealed: boolean,
): AnswerState {
  if (chosen === undefined) return 'idle';
  if (!revealed) return id === chosen ? 'locked' : 'disabled';
  if (id === right) return id === chosen ? 'correct' : 'revealed';
  return id === chosen ? 'incorrect' : 'disabled';
}
