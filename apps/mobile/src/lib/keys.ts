import { useKeyEventListener } from 'expo-key-event';
import { useEffect, useEffectEvent, useState } from 'react';

type KeyHandler = (key: string) => void;

const handlers = new Set<KeyHandler>();
let keyboardSeen = false;

/**
 * The one native key listener, held by the question screen: the library's listener is global,
 * and a second one unmounting would stop the first. Keys are named as `KeyboardEvent.code` is:
 * `Digit1`, `Enter`, `Escape`, `Space`, `ArrowUp` (§9.2, A11Y-11).
 */
export function useKeyListener() {
  useKeyEventListener(
    (event) => {
      if (event.eventType !== 'press') return;
      keyboardSeen = true;
      for (const handler of handlers) handler(event.key);
    },
    { preventReload: true },
  );
}

/** Called with each hardware key pressed while this is mounted. */
export function useKey(onKey: KeyHandler) {
  const handle = useEffectEvent(onKey);
  useEffect(() => {
    const handler: KeyHandler = (key) => {
      handle(key);
    };
    handlers.add(handler);
    return () => {
      handlers.delete(handler);
    };
  }, []);
}

/**
 * True from the first hardware key in the session: iOS gives no reliable signal that a keyboard
 * is attached (plan question 5).
 */
export function useKeyboardSeen() {
  const [seen, setSeen] = useState(keyboardSeen);
  useKey(() => {
    setSeen(true);
  });
  return seen;
}

/** The digit a key names, from 1, or undefined. */
export const digitOf = (key: string) => {
  const digit = /^Digit([1-9])$/.exec(key)?.[1];
  return digit === undefined ? undefined : Number(digit);
};
