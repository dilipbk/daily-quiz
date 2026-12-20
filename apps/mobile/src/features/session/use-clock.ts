import { useEffect } from 'react';
import {
  cancelAnimation,
  Easing,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import type { ActorRefFrom } from 'xstate';

import { remainingOf, type sessionMachine } from './session-machine';

/**
 * The open question's milliseconds left, run down on the UI thread from the machine's deadline
 * (§10.3). It follows the machine without a React render: held when the clock stops, run again
 * from what is left when it restarts.
 */
export function useClock(actor: ActorRefFrom<typeof sessionMachine>): SharedValue<number> {
  const remaining = useSharedValue(remainingOf(actor.getSnapshot().context) ?? 0);
  useEffect(() => {
    let runFrom: number | undefined;
    const follow = (snapshot: ReturnType<typeof actor.getSnapshot>) => {
      const left = remainingOf(snapshot.context) ?? 0;
      if (!snapshot.matches({ presenting: 'running' })) {
        runFrom = undefined;
        cancelAnimation(remaining);
        remaining.set(left);
        return;
      }
      if (runFrom === snapshot.context.runFrom) return;
      runFrom = snapshot.context.runFrom;
      remaining.set(left);
      remaining.set(withTiming(0, { duration: left, easing: Easing.linear }));
    };
    follow(actor.getSnapshot());
    const subscription = actor.subscribe(follow);
    return () => {
      subscription.unsubscribe();
    };
  }, [actor, remaining]);
  return remaining;
}
