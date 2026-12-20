import { useState } from 'react';

import type { AnswerState } from '../design-system/components';
import { digitOf, useKey, useKeyboardSeen } from '../lib/keys';

/**
 * A choice's tile: chosen and locked, then its result once revealed (§10.4). `null` is a question
 * whose time ran out: only the right answer is shown, and nothing is marked as the player's.
 */
export function stateOf(
  id: string,
  chosen: string | null | undefined,
  right: string,
  revealed: boolean,
  selected?: string,
): AnswerState {
  if (chosen === undefined) return id === selected ? 'selected' : 'idle';
  if (chosen === null) return revealed && id === right ? 'revealed' : 'disabled';
  if (!revealed) return id === chosen ? 'locked' : 'disabled';
  if (id === right) return id === chosen ? 'correct' : 'revealed';
  return id === chosen ? 'incorrect' : 'disabled';
}

/**
 * Keys 1 to n select a choice and Enter answers it: `selected` exists only on this path, as a
 * tap answers at once (§9.2, DS-04 decision 13).
 */
export function useChoiceKeys(ids: readonly string[], open: boolean, answer: (id: string) => void) {
  const [selected, setSelected] = useState<string>();
  const seen = useKeyboardSeen();
  useKey((key) => {
    if (!open) return;
    const digit = digitOf(key);
    const id = digit === undefined ? undefined : ids[digit - 1];
    if (id !== undefined) setSelected(id);
    else if (key === 'Enter' && selected !== undefined) answer(selected);
  });
  return { selected, hint: seen && open };
}
