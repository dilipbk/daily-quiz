import { themes } from '@repo/design-tokens';
import { useEffect, useRef } from 'react';
import type { HostInstance } from 'react-native';

import { focusOn } from './focus-on';

/**
 * A ref for a heading that the screen reader lands on as it appears, and again when `words` or
 * `again` change. With no `words`, it does not land.
 */
export function useLanding(words: string | undefined, again = 0) {
  const ref = useRef<HostInstance>(null);
  useEffect(() => {
    if (words === undefined) return;
    // VoiceOver skips a view at zero opacity, so this waits for the fade.
    const timer = setTimeout(() => {
      focusOn(ref.current);
    }, themes.light.motion.base.ms);
    return () => {
      clearTimeout(timer);
    };
  }, [words, again]);
  return ref;
}
