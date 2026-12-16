import { type Ref, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { type HostInstance, ScrollView } from 'react-native';
import Animated, { FadeIn, ReduceMotion, useReducedMotion } from 'react-native-reanimated';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { focusOn } from '../../lib/a11y/focus-on';
import { Button } from './button';
import { Mascot, type MascotPose } from './mascot';
import { Text } from './text';

interface StateProps {
  title: string;
  body?: string;
  /** Always a primary: the one thing to do (DS-03 13.8). */
  action: { label: string; onPress: () => void; loading?: boolean };
}

function StateLayout({
  title,
  body,
  action,
  pose,
  onClose,
  titleRef,
  titleLabel,
}: StateProps & {
  pose: MascotPose;
  onClose?: () => void;
  titleRef?: Ref<HostInstance>;
  titleLabel?: string;
}) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const reduceMotion = useReducedMotion();
  // The fade is the Reduce Motion form too, only shorter.
  const fade = FadeIn.duration(reduceMotion ? theme.motion.fast.ms : theme.motion.base.ms);
  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <Animated.View entering={fade.reduceMotion(ReduceMotion.Never)} style={styles.column}>
        <Mascot pose={pose} />
        <Text
          ref={titleRef}
          variant="title3"
          accessibilityRole="header"
          accessibilityLabel={titleLabel}
          style={styles.centred}
        >
          {title}
        </Text>
        {body !== undefined && (
          <Text color={theme.colors.textSecondary} style={styles.centred}>
            {body}
          </Text>
        )}
      </Animated.View>
      <Button {...action} />
      {onClose && <Button variant="secondary" label={t('errorState.close')} onPress={onClose} />}
    </ScrollView>
  );
}

/** Nothing here yet, and one action that fills the gap. */
export function EmptyState(props: StateProps) {
  return <StateLayout {...props} pose="idle" />;
}

/** What went wrong in plain words and one thing to do; in a session, also a way out. */
export function ErrorState(props: StateProps & { onClose?: () => void }) {
  const { title, body } = props;
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const fadeMs = theme.motion.base.ms;
  const titleRef = useRef<HostInstance>(null);
  // Landing on the title is the announcement: a second, spoken one would say the title twice.
  const spoken = body === undefined ? title : t('errorState.label', { title, body });
  useEffect(() => {
    // VoiceOver skips a view at zero opacity, so this waits for the fade.
    const timer = setTimeout(() => {
      focusOn(titleRef.current);
    }, fadeMs);
    return () => {
      clearTimeout(timer);
    };
  }, [spoken, fadeMs]);
  return <StateLayout {...props} pose="sad" titleRef={titleRef} titleLabel={spoken} />;
}

const styles = StyleSheet.create((theme) => ({
  root: { flex: 1, backgroundColor: theme.colors.bg },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    gap: theme.size.targetGap,
    padding: theme.space.xl,
  },
  column: { alignItems: 'center', gap: theme.space.md, paddingBottom: theme.space.lg },
  centred: { textAlign: 'center' },
}));
