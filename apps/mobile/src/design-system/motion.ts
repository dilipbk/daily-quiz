import { themes } from '@repo/design-tokens';

// Plain objects: Reanimated never sees an animation or a transition kept in a Unistyles style.
const { motion } = themes.light; // the same in every theme

/** Press feedback: the scale eases in and out. */
export const press = {
  transitionProperty: 'transform',
  transitionDuration: motion.instant.ms,
} as const;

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
