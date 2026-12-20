import { Host } from '@expo/ui';
import { AlertDialog, Column, RadioButton, Row, Text, TextButton } from '@expo/ui/jetpack-compose';
import {
  fillMaxWidth,
  defaultMinSize,
  padding,
  selectable,
  selectableGroup,
} from '@expo/ui/jetpack-compose/modifiers';
import { useTranslation } from 'react-i18next';

import { goalTiers, type GoalPickerProps } from './goal-tiers';

/** Material's single-choice dialog (DS-04 board 6): one radio row per goal. */
export function GoalPicker({ visible, tier, targets, onPick, onClose }: GoalPickerProps) {
  const { t } = useTranslation();
  if (!visible) return null;
  return (
    <Host matchContents>
      <AlertDialog onDismissRequest={onClose}>
        <AlertDialog.Title>
          <Text>{t('today.goal.title')}</Text>
        </AlertDialog.Title>
        <AlertDialog.Text>
          <Column modifiers={[selectableGroup()]}>
            <Text>{t('today.goal.body')}</Text>
            {goalTiers.map((choice) => (
              <Row
                key={choice}
                verticalAlignment="center"
                modifiers={[
                  fillMaxWidth(),
                  defaultMinSize({ minHeight: 56 }),
                  selectable(
                    choice === tier,
                    () => {
                      onPick(choice);
                    },
                    'radioButton',
                  ),
                ]}
              >
                <RadioButton selected={choice === tier} />
                <Column modifiers={[padding(16, 0, 0, 0)]}>
                  <Text>{t(`today.goal.tiers.${choice}`)}</Text>
                  <Text>{t('today.goal.perDay', { xp: targets[choice] })}</Text>
                </Column>
              </Row>
            ))}
          </Column>
        </AlertDialog.Text>
        <AlertDialog.DismissButton>
          <TextButton onClick={onClose}>
            <Text>{t('today.goal.cancel')}</Text>
          </TextButton>
        </AlertDialog.DismissButton>
      </AlertDialog>
    </Host>
  );
}
