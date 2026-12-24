import { useEffect, useRef } from 'react';

import { retryNow } from './send';

/**
 * Try now's press. The button goes once the result has synced, so the screen reader that pressed it
 * then lands on `landing`'s element (DS-03 13.6). Call it in the button's own component.
 */
export function useTryNow(sending: boolean, landing: () => void) {
  const pressed = useRef(false);
  const land = useRef(landing);
  useEffect(() => {
    land.current = landing;
    // The send failed: the button stays, and so does the focus.
    if (!sending) pressed.current = false;
  });
  useEffect(
    () => () => {
      if (pressed.current) land.current();
    },
    [],
  );
  return () => {
    pressed.current = true;
    void retryNow();
  };
}
