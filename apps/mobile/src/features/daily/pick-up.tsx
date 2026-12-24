import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { Icon, ModuleCard, Text } from '../../design-system/components';
import { useChromeSize } from '../../design-system/use-large-text';
import { domainOf } from '../../lib/domains';
import type { OpenSession } from './open-sessions';
import { quizQuery } from './queries';
import { usePlayerType } from './player-type';
import { useEight } from './use-eight';
import { useLocalDay } from './use-local-day';
import { usePlaces } from './use-places';

function ContinueCard({ session }: { session: OpenSession }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useUnistyles().theme;
  const size = useChromeSize(20);
  const quiz = useQuery({ ...quizQuery(session.quizId ?? ''), enabled: !!session.quizId });
  const { icon, nameKey } = domainOf(session.domain);
  const domain = t(nameKey);
  // Named by its domain until its title loads, or when it can't: the card always shows.
  const title = quiz.data?.title ?? t('today.continue.quiz', { domain });
  const words = { title, domain, at: session.at, total: session.total };
  return (
    <ModuleCard
      title={title}
      meta={t('today.continue.meta', words)}
      label={t('today.continue.label', words)}
      art={<Icon name={icon} color={colors.textPrimary} size={size} />}
      tag={t('today.inProgress')}
      trailing="play"
      onPress={() => {
        router.navigate(`/play/${session.sessionId}`);
      }}
    />
  );
}

/** "Pick up where you left off" (PLAY-07): the quizzes left midway that Today has no place for. */
export function PickUp() {
  const { t } = useTranslation();
  const { date, now } = useLocalDay();
  const type = usePlayerType(date);
  const { explore: sessions } = usePlaces({
    date,
    now,
    type,
    daily: useEight(date),
    canShare: false,
  });
  if (sessions.length === 0) return null;
  return (
    <View style={styles.section}>
      <Text variant="headline" weight={700} accessibilityRole="header">
        {t('today.continue.title')}
      </Text>
      {sessions.map((session) => (
        <ContinueCard key={session.sessionId} session={session} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  section: { gap: theme.space.sm },
}));
