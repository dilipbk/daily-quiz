import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { Button } from '../../design-system/components';

/** Leave quiz, the header's first stop. */
export function LeaveButton({ onLeave }: { onLeave: () => void }) {
  const { t } = useTranslation();
  return (
    <Button
      variant="tertiary"
      icon="x"
      iconOnly
      iconSize={24}
      label={t('session.leave')}
      onPress={onLeave}
    />
  );
}

/** The way out of a quiz, there from its first frame. */
export function LeaveHeader({ onLeave }: { onLeave: () => void }) {
  return (
    <View style={styles.header}>
      <LeaveButton onLeave={onLeave} />
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  header: {
    flexDirection: 'row',
    paddingTop: theme.space.sm,
    paddingHorizontal: theme.space.xs,
  },
}));
