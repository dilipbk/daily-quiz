import * as Haptics from 'expo-haptics';

// A device with no haptic engine rejects; there is nothing to do about it.
const quiet = (played: Promise<void>) => void played.catch(() => undefined);

/** DS-03 §5's haptic tokens. The result, tick and milestone haptics arrive with FE-03. */
export const haptics = {
  tap: () => {
    quiet(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
  },
  selection: () => {
    quiet(Haptics.selectionAsync());
  },
};

export type HapticName = keyof typeof haptics;
