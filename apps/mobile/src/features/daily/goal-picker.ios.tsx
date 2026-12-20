import { Host } from '@expo/ui';
import { Button, ConfirmationDialog, Text } from '@expo/ui/swift-ui';
import { accessibilityHidden } from '@expo/ui/swift-ui/modifiers';
import { useTranslation } from 'react-i18next';

import { goalTiers, type GoalPickerProps } from './goal-tiers';

/** The iOS action sheet: a choice per goal, the current one said as such. iOS has no radio rows. */
export function GoalPicker({ visible, tier, targets, onPick, onClose }: GoalPickerProps) {
  const { t } = useTranslation();
  return (
    // Out of the section's flow: the anchor is blank, and in flow it adds a gap under the card.
    <Host matchContents style={{ position: 'absolute', bottom: 0 }}>
      <ConfirmationDialog
        title={t('today.goal.title')}
        titleVisibility="visible"
        isPresented={visible}
        onIsPresentedChange={(presented) => {
          if (!presented) onClose();
        }}
      >
        <ConfirmationDialog.Trigger>
          {/* The card opens the dialog; this anchor only places it, so the screen reader skips it. */}
          <Text modifiers={[accessibilityHidden()]}> </Text>
        </ConfirmationDialog.Trigger>
        <ConfirmationDialog.Actions>
          {goalTiers.map((choice) => {
            const option = t('today.goal.option', {
              tier: t(`today.goal.tiers.${choice}`),
              perDay: t('today.goal.perDay', { xp: targets[choice] }),
            });
            return (
              <Button
                key={choice}
                label={choice === tier ? t('today.goal.current', { option }) : option}
                onPress={() => {
                  onPick(choice);
                }}
              />
            );
          })}
          <Button label={t('today.goal.cancel')} role="cancel" onPress={onClose} />
        </ConfirmationDialog.Actions>
        <ConfirmationDialog.Message>
          <Text>{t('today.goal.body')}</Text>
        </ConfirmationDialog.Message>
      </ConfirmationDialog>
    </Host>
  );
}
