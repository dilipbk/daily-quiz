import type { Challenge } from '@repo/contracts';
import { daysBetween, localDateOf } from '@repo/game-rules';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import {
  Avatar,
  Icon,
  ModuleCard,
  StatusTag,
  Tappable,
  Text,
} from '../../design-system/components';
import { useArrival } from '../../design-system/motion';
import { useChromeSize, useLargeText } from '../../design-system/use-large-text';
import { domainOf } from '../../lib/domains';
import { deviceToday, deviceZone } from '../../lib/local-day';
import type { OpenSession } from './open-sessions';

function ChallengeCard({
  challenge,
  saved,
  holdsPrimary,
}: {
  challenge: Challenge;
  /** Its session left midway on this device: the server never knows the count (ADR 0131 d3). */
  saved?: OpenSession;
  holdsPrimary: boolean;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const name = challenge.opponent?.username ?? '';
  const { domain: slug, questionCount } = challenge.quiz;
  const playing = challenge.state === 'in_progress';
  const domain = t(domainOf(slug).nameKey);
  const detail = saved
    ? t('today.turn.answered', { answered: saved.answered, total: questionCount })
    : t('today.turn.questions', { count: questionCount });
  const days = daysBetween(
    deviceToday(),
    localDateOf(Date.parse(challenge.expiresAt), deviceZone()),
  );
  const ends = t('today.turn.ends', { days: Math.max(days, 0) });
  const title = t(playing ? 'today.turn.playing' : 'today.turn.challenged', { name });
  const action = t(playing ? 'today.turn.continue' : 'today.turn.play', { name });
  return (
    <ModuleCard
      title={title}
      meta={t('today.turn.meta', { domain, detail, ends })}
      label={
        holdsPrimary
          ? t('today.turn.words', { title, domain, detail, ends })
          : t('today.turn.label', { action, domain, detail, ends })
      }
      art={<Avatar username={name} />}
      tag={t(playing ? 'today.turn.inProgress' : 'today.turn.title')}
      trailing="play"
      primary={holdsPrimary ? action : undefined}
      // shortcut: Today can't play a challenge yet, so the tap opens Compete; play it once it can.
      onPress={() => {
        router.navigate('/compete');
      }}
    />
  );
}

/** At the accessibility text sizes the module closes to this row, so the daily stays in view. */
function TurnRow({ count, open, onPress }: { count: number; open: boolean; onPress: () => void }) {
  const { t } = useTranslation();
  const { colors, motion } = useUnistyles().theme;
  const reduceMotion = useReducedMotion();
  const size = useChromeSize(20);
  return (
    <Tappable
      label={t('today.turn.row', { count })}
      expanded={open}
      haptic="selection"
      ink={colors.textPrimary}
      onPress={onPress}
      style={styles.row}
    >
      <Text variant="headline" weight={700} style={styles.rowTitle}>
        {t('today.turn.title')}
      </Text>
      <StatusTag label={t('today.turn.count', { count })} />
      <Animated.View
        style={{
          transform: [{ rotate: open ? '-90deg' : '90deg' }],
          transitionProperty: 'transform',
          transitionDuration: reduceMotion ? 0 : motion.fast.ms,
        }}
      >
        <Icon name="chevron" color={colors.textPrimary} size={size} />
      </Animated.View>
    </Tappable>
  );
}

/**
 * "Your turn" (CHL-03, §9.1 item 2): each challenge waiting on the player, the first holding
 * Today's primary when the daily is done (4.1). At the accessibility text sizes it closes to one
 * row unless it holds the primary (ADR 0115). Hidden offline (5.4) and when nothing waits (1.2).
 */
export function YourTurn({
  challenges,
  sessions,
  holdsPrimary,
}: {
  challenges: readonly Challenge[];
  sessions: readonly OpenSession[];
  holdsPrimary: boolean;
}) {
  const { t } = useTranslation();
  const large = useLargeText();
  const arrival = useArrival();
  const [open, setOpen] = useState(false);
  if (challenges.length === 0) return null;
  const cards = challenges.map((challenge, index) => (
    <ChallengeCard
      key={challenge.code}
      challenge={challenge}
      saved={
        challenge.state === 'in_progress'
          ? sessions.find(({ quizId }) => quizId === challenge.quiz.id)
          : undefined
      }
      holdsPrimary={holdsPrimary && index === 0}
    />
  ));
  if (large && !holdsPrimary)
    return (
      <View style={styles.section}>
        <TurnRow
          count={challenges.length}
          open={open}
          onPress={() => {
            setOpen(!open);
          }}
        />
        {open && (
          <Animated.View entering={arrival} style={styles.section}>
            {cards}
          </Animated.View>
        )}
      </View>
    );
  return (
    <View style={styles.section}>
      <Text variant="headline" weight={700} accessibilityRole="header">
        {t('today.turn.title')}
      </Text>
      {cards}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  section: { gap: theme.space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: theme.space.md, minHeight: 56 },
  rowTitle: { flex: 1 },
}));
