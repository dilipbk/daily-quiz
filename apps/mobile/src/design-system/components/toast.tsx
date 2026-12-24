import { useEffect, useEffectEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  ReduceMotion,
  useReducedMotion,
} from 'react-native-reanimated';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { announce } from '../../lib/a11y/announce';
import { useScreenReader } from '../../lib/a11y/use-screen-reader';
import { useTabBarHeight } from '../../lib/tab-bar-height';
import { useLargeText } from '../use-large-text';
import { Icon, type IconName } from './icon';
import { Tappable, type TappablePreview } from './tappable';
import { Text } from './text';

interface Lifetime {
  kind: 'plain' | 'error';
  hasAction: boolean;
  screenReader: boolean;
  largeText: boolean;
}

/** Milliseconds until a toast leaves by itself, or `null` when it stays until dismissed. */
export function toastLifetime({ kind, hasAction, screenReader, largeText }: Lifetime) {
  if (kind === 'error') return null;
  // An action needs time to reach: a screen reader or large text takes more than 4 s.
  if (hasAction && (screenReader || largeText)) return null;
  return 4000;
}

export interface ToastProps {
  message: string;
  icon: IconName;
  kind?: 'plain' | 'error';
  action?: { label: string; onPress: () => void };
  onDismiss: () => void;
  /** At the top on a screen with a pinned action, so two ink bars never stack. */
  placement?: 'aboveTabs' | 'top';
  preview?: TappablePreview;
}

/** An ink bar that confirms. Its action always also lives somewhere lasting. */
export function Toast({
  message,
  icon,
  kind = 'plain',
  action,
  onDismiss,
  placement = 'aboveTabs',
  preview,
}: ToastProps) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const reduceMotion = useReducedMotion();
  const large = useLargeText();
  const barHeight = useTabBarHeight();
  const lifetime = toastLifetime({
    kind,
    hasAction: !!action,
    screenReader: useScreenReader(),
    largeText: large,
  });
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    announce(message);
  }, [message]);
  const leave = useEffectEvent(onDismiss);
  useEffect(() => {
    if (lifetime === null || touched) return;
    const timer = setTimeout(() => {
      leave();
    }, lifetime);
    return () => {
      clearTimeout(timer);
    };
    // A new message starts its own clock.
  }, [lifetime, touched, message]);

  const ink = theme.colors.brandContrast;
  const entering = reduceMotion
    ? FadeIn.duration(theme.motion.fast.ms)
    : FadeInDown.duration(theme.motion.base.ms).withInitialValues({ translateY: theme.space.lg });
  const iconSize = large ? 32 : 20;
  return (
    <Animated.View
      entering={entering.reduceMotion(ReduceMotion.Never)}
      exiting={FadeOut.duration(theme.motion.fast.ms).reduceMotion(ReduceMotion.Never)}
      onTouchStart={() => {
        setTouched(true);
      }}
      onTouchEnd={() => {
        setTouched(false);
      }}
      onTouchCancel={() => {
        setTouched(false);
      }}
      onAccessibilityEscape={onDismiss}
      style={[styles.bar, placement === 'top' ? styles.top : styles.aboveTabs(barHeight)]}
    >
      <View style={[styles.content, large && styles.wholeRow]}>
        <View
          style={styles.icon}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          {/* An empty line keeps the icon centred on the message's first line at any size. */}
          <Text variant="callout" style={styles.emptyLine}>
            {' '}
          </Text>
          <Icon name={icon} color={ink} size={iconSize} />
        </View>
        <Text variant="callout" weight={500} color={ink} style={styles.message}>
          {message}
        </Text>
      </View>
      {(action !== undefined || lifetime === null) && (
        <View style={[styles.actions, large && styles.wholeRow]}>
          {action && (
            <Tappable
              label={action.label}
              onPress={action.onPress}
              ink={ink}
              ring={ink}
              preview={preview}
              style={styles.action}
            >
              <Text variant="headline" weight={700} color={ink} style={styles.actionLabel}>
                {action.label}
              </Text>
            </Tappable>
          )}
          {lifetime === null && (
            <Tappable
              label={t('toast.dismiss')}
              onPress={onDismiss}
              ink={ink}
              ring={ink}
              style={styles.dismiss}
            >
              <Icon name="x" color={ink} size={iconSize} />
            </Tappable>
          )}
        </View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create((theme) => ({
  bar: {
    position: 'absolute',
    start: theme.space.gutterPhone,
    end: theme.space.gutterPhone,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: theme.size.targetGap,
    rowGap: theme.space.xs,
    padding: theme.space.sm,
    paddingStart: theme.space.lg,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.colors.brand,
    boxShadow: theme.shadow.float,
  },
  aboveTabs: (barHeight: number) => ({ bottom: theme.space.sm + barHeight }),
  top: { top: theme.space.sm },
  content: { flex: 1, flexDirection: 'row', gap: theme.space.md, paddingVertical: theme.space.sm },
  wholeRow: { flexBasis: '100%' },
  icon: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start' },
  emptyLine: { width: 0 },
  message: { flex: 1 },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.size.targetGap,
  },
  action: {
    minHeight: theme.size.targetBranded,
    minWidth: theme.size.targetBranded,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: theme.space.md,
    borderRadius: theme.radius.pill,
  },
  dismiss: {
    minHeight: theme.size.targetBranded,
    minWidth: theme.size.targetBranded,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: theme.radius.pill,
  },
  actionLabel: { textDecorationLine: 'underline' },
}));
