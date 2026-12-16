import { View } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import {
  Icon,
  Mascot,
  Tappable,
  Text,
  type IconName,
  type MascotPose,
  type TappablePreview,
  type TextVariant,
} from '../../../design-system/components';
import { noop, type GalleryEntry } from '../entry';

const variants: TextVariant[] = [
  'display',
  'title1',
  'title2',
  'title3',
  'headline',
  'body',
  'callout',
  'footnote',
  'caption',
  'code',
  'countdown',
];
const icons: IconName[] = ['x', 'check', 'play', 'share', 'alert', 'offline', 'reload', 'link'];
const poses: MascotPose[] = ['idle', 'happy', 'sad', 'sleeping'];

function Icons() {
  const { theme } = useUnistyles();
  return (
    <View style={styles.row}>
      {icons.map((name) => (
        <Icon key={name} name={name} color={theme.colors.textPrimary} />
      ))}
    </View>
  );
}

function Row({ preview }: { preview?: TappablePreview }) {
  const { theme } = useUnistyles();
  return (
    <Tappable
      label="Source"
      onPress={noop}
      ink={theme.colors.textPrimary}
      preview={preview}
      style={styles.tappable}
    >
      <Text variant="headline">NASA: Jupiter</Text>
    </Tappable>
  );
}

export const partsEntry: GalleryEntry = {
  ...Object.fromEntries(
    variants.map((variant) => [
      `Text, ${variant}`,
      () => <Text variant={variant}>{variant === 'countdown' ? '3' : 'Größter Planet'}</Text>,
    ]),
  ),
  'Text, chrome (stops at 1.6×)': () => (
    <Text variant="caption" weight={700} chrome>
      Today
    </Text>
  ),
  Icon: () => <Icons />,
  Mascot: () => (
    <View style={styles.row}>
      {poses.map((pose) => (
        <Mascot key={pose} pose={pose} size={64} />
      ))}
    </View>
  ),
  'Tappable, idle': () => <Row />,
  'Tappable, pressed': () => <Row preview="pressed" />,
  'Tappable, focused': () => <Row preview="focused" />,
};

const styles = StyleSheet.create((theme) => ({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.md },
  tappable: {
    minHeight: theme.size.targetBranded,
    justifyContent: 'center',
    paddingHorizontal: theme.space.lg,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surface,
  },
}));
