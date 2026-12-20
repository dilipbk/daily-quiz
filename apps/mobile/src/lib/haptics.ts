import * as Haptics from 'expo-haptics';

// A device with no haptic engine rejects; there is nothing to do about it.
const quiet = (played: Promise<void>) => void played.catch(() => undefined);

/** DS-03 §5's haptic tokens. */
export const haptics = {
  tap: () => {
    quiet(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
  },
  selection: () => {
    quiet(Haptics.selectionAsync());
  },
  correct: () => {
    quiet(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
  },
  wrong: () => {
    quiet(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error));
  },
  tick: () => {
    quiet(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
  },
};

export type HapticName = keyof typeof haptics;
