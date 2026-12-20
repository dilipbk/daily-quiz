import type { DailyGoalTier } from '@repo/game-rules';

export const goalTiers = ['casual', 'regular', 'serious'] as const;

export interface GoalPickerProps {
  visible: boolean;
  tier: DailyGoalTier;
  targets: Readonly<Record<DailyGoalTier, number>>;
  /** A tap on a choice applies it and closes the picker; there is no Save. */
  onPick: (tier: DailyGoalTier) => void;
  onClose: () => void;
}
