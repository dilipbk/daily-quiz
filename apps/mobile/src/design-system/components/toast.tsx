import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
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
  const lifetime = toastLifetime({
    kind,
    hasAction: !!action,
    screenReader: useScreenReader(),
    largeText: useLargeText(),
  });
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    announce(message);
  }, [message]);
  useEffect(() => {
    if (lifetime === null || touched) return;
    const timer = setTimeout(onDismiss, lifetime);
    return () => {
      clearTimeout(timer);
    };
  }, [lifetime, touched, onDismiss]);

  const ink = theme.colors.brandContrast;
  const entering = reduceMotion
    ? FadeIn.duration(theme.motion.fast.ms)
    : FadeInDown.duration(theme.motion.base.ms).withInitialValues({ translateY: theme.space.lg });
  const actions = [
    action,
    lifetime === null ? { label: t('toast.dismiss'), onPress: onDismiss } : undefined,
  ];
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
      onAccessibilityEscape={onDismiss}
      style={[styles.bar, styles[placement]]}
    >
      <Icon name={icon} color={ink} />
      <Text variant="callout" weight={500} color={ink} style={styles.message}>
        {message}
      </Text>
      {actions.map(
        (each) =>
          each && (
            <Tappable
              key={each.label}
              label={each.label}
              onPress={each.onPress}
              ink={ink}
              ring={ink}
              preview={each === action ? preview : undefined}
              style={styles.action}
            >
              <Text variant="headline" weight={700} color={ink} style={styles.actionLabel}>
                {each.label}
              </Text>
            </Tappable>
          ),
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
    gap: theme.size.targetGap,
    paddingStart: theme.space.lg,
    paddingEnd: theme.space.sm,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.colors.brand,
    boxShadow: theme.shadow.float,
  },
  aboveTabs: { bottom: theme.space.sm },
  top: { top: theme.space.sm },
  message: { flex: 1, minWidth: '40%', paddingVertical: theme.space.md },
  action: {
    minHeight: theme.size.targetBranded,
    minWidth: theme.size.targetBranded,
    justifyContent: 'center',
    padding: theme.space.sm,
  },
  actionLabel: { textDecorationLine: 'underline' },
}));
