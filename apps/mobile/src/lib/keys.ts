import { useKeyEventListener } from 'expo-key-event';
import { useEffect, useEffectEvent, useState } from 'react';
import { Platform } from 'react-native';

type KeyHandler = (key: string) => void;

const handlers = new Set<KeyHandler>();
let keyboardSeen = false;

// On the web the listener hears the whole page: Esc typed in a field would leave the quiz.
const typingOnWeb = () =>
  Platform.OS === 'web' && document.activeElement instanceof HTMLInputElement;

/**
 * The one native key listener, held by the question screen: the library's listener is global,
 * and a second one unmounting would stop the first. Keys are named as `KeyboardEvent.code` is:
 * `Digit1`, `Enter`, `Escape`, `Space`, `ArrowUp` (§9.2, A11Y-11).
 *
 * It hears keys only while its view has the focus, so it takes the focus back each time
 * `takeFocus` turns true (ADR 0127).
 */
export function useKeyListener(on: boolean, takeFocus: boolean) {
  const { startListening, stopListening } = useKeyEventListener(
    (event) => {
      if (event.eventType !== 'press' || typingOnWeb()) return;
      keyboardSeen = true;
      for (const handler of handlers) handler(event.key);
    },
    { preventReload: true, listenOnMount: on },
  );
  const restart = useEffectEvent(() => {
    // Stop first: a second start leaves the first view behind.
    stopListening();
    startListening();
  });
  useEffect(() => {
    if (on && takeFocus) restart();
  }, [on, takeFocus]);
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
 * is attached.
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
