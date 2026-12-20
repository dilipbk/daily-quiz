import type { ReactNode } from 'react';
import { View } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { useChromeSize, useLargeText } from '../use-large-text';
import { Button } from './button';
import { Icon } from './icon';
import { StatusTag } from './status-tag';
import { Tappable } from './tappable';
import { Text } from './text';

export interface ModuleCardProps {
  title: string;
  meta: string;
  /** What the card does, then what it says: the one thing a screen reader reads (DS-04 decision 1). */
  label: string;
  /** Decorative, 56 wide; dropped at the accessibility text sizes. */
  art?: ReactNode;
  trailing?: 'play' | 'chevron' | 'done';
  tag?: string;
  /** Leave out for a card that only tells. */
  onPress?: () => void;
  /**
   * The action's words when the card holds Today's one primary (DS-04 4.1): its words become one
   * item, then Button primary L. At the largest text the button sits directly under the title.
   */
  primary?: string;
}

function Trailing({ kind }: { kind: NonNullable<ModuleCardProps['trailing']> }) {
  const { colors } = useUnistyles().theme;
  const size = useChromeSize(20);
  if (kind === 'chevron') return <Icon name="chevron" color={colors.textSecondary} size={size} />;
  return (
    <View style={styles.disc}>
      <Icon name={kind === 'play' ? 'play' : 'check'} color={colors.textPrimary} size={size} />
    </View>
  );
}

/** One of Today's modules (DS-04 `moduleCard`): art, title and meta, and one action. */
export function ModuleCard({
  title,
  meta,
  label,
  art,
  trailing,
  tag,
  onPress,
  primary,
}: ModuleCardProps) {
  const { colors } = useUnistyles().theme;
  const large = useLargeText();
  if (primary !== undefined && onPress) {
    const button = (
      <Button label={primary} icon="play" variant="primary" size="L" onPress={onPress} />
    );
    const metaText = (
      <Text variant="callout" color={colors.textSecondary} style={styles.meta}>
        {meta}
      </Text>
    );
    if (large)
      return (
        <View style={[styles.card, styles.section]}>
          <View accessible accessibilityLabel={label}>
            <Text variant="headline">{title}</Text>
          </View>
          {button}
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {metaText}
          </View>
        </View>
      );
    return (
      <View style={[styles.card, styles.section]}>
        <View accessible accessibilityLabel={label} style={styles.row}>
          {art !== undefined && <View style={styles.art}>{art}</View>}
          <View style={styles.words}>
            {tag !== undefined && (
              <View style={styles.tag}>
                <StatusTag label={tag} />
              </View>
            )}
            <Text variant="headline">{title}</Text>
            {metaText}
          </View>
        </View>
        {button}
      </View>
    );
  }
  const body = (
    <>
      {art !== undefined && !large && (
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={styles.art}
        >
          {art}
        </View>
      )}
      <View style={styles.words}>
        {tag !== undefined && (
          <View style={styles.tag}>
            <StatusTag label={tag} />
          </View>
        )}
        <Text variant="headline">{title}</Text>
        <Text variant="callout" color={colors.textSecondary} style={styles.meta}>
          {meta}
        </Text>
      </View>
      {trailing && <Trailing kind={trailing} />}
    </>
  );
  if (!onPress)
    return (
      <View accessible accessibilityLabel={label} style={styles.card}>
        {body}
      </View>
    );
  return (
    <Tappable label={label} ink={colors.textPrimary} onPress={onPress} style={styles.card}>
      {body}
    </Tappable>
  );
}

const styles = StyleSheet.create((theme, rt) => ({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rt.fontScale >= 1.5 ? theme.space.md : theme.space.lg,
    minHeight: 72,
    paddingVertical: theme.space.md,
    paddingHorizontal: theme.space.lg,
    ...theme.cutPaper.card,
    backgroundColor: theme.colors.surface,
    borderWidth: theme.highContrast ? 2 : 0,
    borderColor: theme.colors.border,
  },
  section: { flexDirection: 'column', alignItems: 'stretch', gap: theme.space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: theme.space.lg },
  art: { width: 56, alignItems: 'center', justifyContent: 'center' },
  words: { flex: 1, minWidth: 0, gap: theme.space.xs },
  tag: { flexDirection: 'row' },
  meta: { fontVariant: ['tabular-nums'] },
  disc: {
    width: theme.size.avatarMd,
    height: theme.size.avatarMd,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius.pill,
    borderWidth: 2,
    borderColor: theme.colors.borderStrong,
    backgroundColor: theme.colors.surfaceSunken,
  },
}));
