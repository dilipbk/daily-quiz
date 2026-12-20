import { View } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { Icon, type IconName } from './icon';
import { Tappable, type TappablePreview } from './tappable';
import { Text } from './text';

export interface HeaderButtonProps {
  label: string;
  icon: IconName;
  onPress: () => void;
  /** Shows the label beside the icon in a capsule (Enter a code); otherwise an icon alone. */
  labelled?: boolean;
  preview?: TappablePreview;
}

/** A button in the app's header (DS-13 §3): a 48 target round a 40 disc or a 40 capsule. */
export function HeaderButton({ label, icon, onPress, labelled, preview }: HeaderButtonProps) {
  const { colors } = useUnistyles().theme;
  return (
    <View style={styles.target}>
      <Tappable
        label={label}
        onPress={onPress}
        ink={colors.textPrimary}
        preview={preview}
        hitSlop={labelled ? { top: 4, bottom: 4 } : { top: 4, bottom: 4, left: 4, right: 4 }}
        style={labelled ? styles.capsule : styles.disc}
      >
        <Icon name={icon} color={colors.textPrimary} size={labelled ? 20 : 24} strokeWidth={2} />
        {labelled && (
          <Text variant="callout" weight={600} chrome>
            {label}
          </Text>
        )}
      </Tappable>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  target: {
    minWidth: theme.size.targetAndroid,
    minHeight: theme.size.targetAndroid,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disc: {
    width: 40,
    height: 40,
    borderRadius: theme.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  capsule: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.sm,
    minHeight: 40,
    paddingLeft: theme.space.md,
    paddingRight: theme.space.lg,
    borderRadius: theme.radius.pill,
    borderWidth: theme.highContrast ? 2 : 1,
    borderColor: theme.colors.borderStrong,
  },
}));
