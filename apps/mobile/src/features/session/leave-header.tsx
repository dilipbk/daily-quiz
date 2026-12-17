import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { Button } from '../../design-system/components';

/** The way out of a quiz, there from its first frame. */
export function LeaveHeader({ onLeave }: { onLeave: () => void }) {
  const { t } = useTranslation();
  return (
    <View style={styles.header}>
      <Button
        variant="tertiary"
        icon="x"
        iconOnly
        iconSize={24}
        label={t('session.leave')}
        onPress={onLeave}
      />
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
