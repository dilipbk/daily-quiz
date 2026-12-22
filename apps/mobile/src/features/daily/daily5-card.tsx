import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Fan, minutesFor, ModuleCard } from '../../design-system/components';
import { useFinished, useProgress } from '../session';
import { daily5SessionQuery } from './queries';

/**
 * The Daily 5 (D5-01, DS-04 boards 1 to 5): to play, or done. One left midway shows under Continue
 * (§9.1 item 6). It hides while it loads or if it can't, and Today goes on without it.
 */
export function Daily5Card({ date }: { date: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { theme } = useUnistyles();
  const { data } = useQuery(daily5SessionQuery(date));
  const left = useProgress(data?.id ?? '');
  const finished = useFinished().find(({ sessionId }) => sessionId === data?.id);
  if (!data || left) return null;
  const domains = data.set.questions.map(({ domain }) => domain);
  const art = <Fan domains={domains} edge={theme.colors.surface} width={52} />;
  // Finished here, and perhaps not sent yet; or on any device, as the server says.
  const correct =
    finished?.marks.filter(Boolean).length ?? data.result?.evaluation.score.correctCount;
  if (correct !== undefined) {
    const score = t('today.daily5.score', { correct, total: domains.length });
    return (
      <ModuleCard
        title={t('today.daily5.title')}
        meta={t('today.daily5.done', { score })}
        label={t('today.daily5.doneLabel', { score })}
        art={art}
        trailing="done"
      />
    );
  }
  const count = domains.length;
  return (
    <ModuleCard
      title={t('today.daily5.title')}
      meta={t('today.daily5.meta', { count })}
      label={t('today.daily5.play', { count, minutes: minutesFor(count) })}
      art={art}
      trailing="play"
      onPress={() => {
        router.navigate(`/play/${data.id}`);
      }}
    />
  );
}
