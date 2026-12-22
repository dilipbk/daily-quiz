import type { Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { type HostInstance, ScrollView } from 'react-native';
import Animated, { FadeIn, ReduceMotion, useReducedMotion } from 'react-native-reanimated';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { useLanding } from '../../lib/a11y/use-landing';
import { useTabBarHeight } from '../../lib/tab-bar-height';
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
    <ScrollView style={styles.root} contentContainerStyle={styles.content(useTabBarHeight())}>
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

/** Nothing here yet, and one action that fills the gap. `titleRef` is for a screen that lands on it. */
export function EmptyState(props: StateProps & { titleRef?: Ref<HostInstance> }) {
  return <StateLayout {...props} pose="idle" />;
}

/** What went wrong in plain words and one thing to do; in a session, also a way out. */
export function ErrorState(props: StateProps & { onClose?: () => void }) {
  const { title, body } = props;
  const { t } = useTranslation();
  // Landing on the title is the announcement: a second, spoken one would say the title twice.
  const spoken = body === undefined ? title : t('errorState.label', { title, body });
  const titleRef = useLanding(spoken);
  return <StateLayout {...props} pose="sad" titleRef={titleRef} titleLabel={spoken} />;
}

const styles = StyleSheet.create((theme) => ({
  root: { flex: 1, backgroundColor: theme.colors.bg },
  content: (barHeight: number) => ({
    flexGrow: 1,
    justifyContent: 'center',
    gap: theme.size.targetGap,
    padding: theme.space.xl,
    paddingBottom: theme.space.xl + barHeight,
  }),
  column: { alignItems: 'center', gap: theme.space.md, paddingBottom: theme.space.lg },
  centred: { textAlign: 'center' },
}));
