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

function ContinueCard({ session, holdsPrimary }: { session: OpenSession; holdsPrimary: boolean }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useUnistyles().theme;
  const size = useChromeSize(20);
  const quiz = useQuery({ ...quizQuery(session.quizId ?? ''), enabled: !!session.quizId });
  const { icon, nameKey } = domainOf(session.domain);
  const domain = t(nameKey);
  // Named by its domain until its title loads, or when it can't: the card always shows.
  const title = session.quizId
    ? (quiz.data?.title ?? t('today.continue.quiz', { domain }))
    : t('today.daily5.title');
  const words = { title, domain, at: session.at, total: session.total };
  return (
    <ModuleCard
      title={title}
      meta={t('today.continue.meta', words)}
      label={t(holdsPrimary ? 'today.continue.words' : 'today.continue.label', words)}
      art={<Icon name={icon} color={colors.textPrimary} size={size} />}
      tag={t('today.inProgress')}
      trailing="play"
      primary={holdsPrimary ? t('today.continue.action', words) : undefined}
      onPress={() => {
        router.navigate(`/play/${session.sessionId}`);
      }}
    />
  );
}

/** "Pick up where you left off" (PLAY-07, §9.1 item 6): sessions left midway, still open. */
export function PickUp({
  sessions,
  holdsPrimary,
}: {
  sessions: readonly OpenSession[];
  holdsPrimary: boolean;
}) {
  const { t } = useTranslation();
  if (sessions.length === 0) return null;
  return (
    <View style={styles.section}>
      <Text variant="headline" weight={700} accessibilityRole="header">
        {t('today.continue.title')}
      </Text>
      {sessions.map((session, index) => (
        <ContinueCard
          key={session.sessionId}
          session={session}
          holdsPrimary={holdsPrimary && index === 0}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  section: { gap: theme.space.sm },
}));
