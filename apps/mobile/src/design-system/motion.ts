import { themes } from '@repo/design-tokens';
import { FadeIn, FadeInDown, ReduceMotion, useReducedMotion } from 'react-native-reanimated';

// Plain objects: Reanimated never sees an animation or a transition kept in a Unistyles style.
const { motion, space } = themes.light; // the same in every theme

/** Press feedback: the scale eases in and out. */
export const press = {
  transitionProperty: 'transform',
  transitionDuration: motion.instant.ms,
} as const;

/** A small state change that fades: the header's divider, the selected tab's shape (DS-13). */
export const fade = {
  transitionProperty: ['opacity', 'transform'],
  transitionDuration: motion.fast.ms,
};

/** The spinner's turn, and its Reduce Motion form. */
export const turn = {
  animationName: {
    from: { transform: [{ rotate: '0deg' }] },
    to: { transform: [{ rotate: '360deg' }] },
  },
  animationDuration: motion.spin.ms,
  animationTimingFunction: 'linear',
  animationIterationCount: 'infinite',
} as const;
export const breathe = {
  animationName: { '0%': { opacity: 1 }, '50%': { opacity: 0.6 }, '100%': { opacity: 1 } },
  animationDuration: motion.spin.ms,
  animationIterationCount: 'infinite',
} as const;

/** A skeleton's fill while it waits. */
export const pulse = {
  animationName: { from: { opacity: 0.6 }, to: { opacity: 1 } },
  animationDuration: motion.slow.ms,
  animationDirection: 'alternate',
  animationIterationCount: 'infinite',
} as const;

/** New content fades and rises into place; with Reduce Motion it only fades (DS-03 8.3, 14.1). */
export function useArrival() {
  const reduceMotion = useReducedMotion();
  const entering = reduceMotion
    ? FadeIn.duration(motion.fast.ms)
    : FadeInDown.duration(motion.base.ms).withInitialValues({ translateY: space.sm });
  return entering.reduceMotion(ReduceMotion.Never);
}
