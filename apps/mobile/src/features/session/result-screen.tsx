import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { Button, Icon, ResultSummary, Text } from '../../design-system/components';
import { announceNext } from '../../lib/a11y/announce';
import { useOnline } from '../../lib/api/online';
import { deviceToday } from '../../lib/local-day';
import {
  type FinishedDaily,
  noteCorrection,
  useCorrection,
  useOptimisticProgress,
  useTryNow,
} from '../sync';
import type { resultOfSession } from './queries';

/** A Practice replay's result: it earns no XP, counts for no streak and is never sent (17.15). */
export type PracticeResult = Pick<FinishedDaily, 'marks' | 'elapsedMs'>;

/** A daily finished on another device: the server keeps no time taken. */
export type ResultElsewhere = NonNullable<ReturnType<typeof resultOfSession>>;

/** Says `words` once when they come while the result is open; the focus stays where it is. */
function useSaidOnce(words: string | undefined) {
  const said = useRef<string>(undefined);
  useEffect(() => {
    if (!words || said.current === words) return;
    said.current = words;
    announceNext(words);
  }, [words]);
}

function TryNow({ sending, onGone }: { sending: boolean; onGone: () => void }) {
  const { t } = useTranslation();
  const onPress = useTryNow(sending, onGone);
  return (
    <Button
      label={t('results.tryNow')}
      variant="tertiary"
      align="start"
      loading={sending}
      onPress={onPress}
    />
  );
}

/** A line on where the result stands with the server (DS-04 17.16 to 17.18). */
function Status({ icon, line }: { icon: 'offline' | 'alert' | 'reload'; line: string }) {
  const { colors } = useUnistyles().theme;
  const color = icon === 'offline' ? colors.textSecondary : colors.textPrimary;
  return (
    <View accessible style={styles.status}>
      <Icon name={icon} color={color} size={20} />
      <Text variant="callout" color={color} style={styles.statusLine}>
        {line}
      </Text>
    </View>
  );
}

/** A finished daily's result, or a practice's, with one way out (§9.3). */
export function ResultScreen({
  daily,
  kind,
  onLeave,
}: {
  daily: FinishedDaily | PracticeResult | ResultElsewhere;
  /** The quiz's name; the Global Daily's by default. */
  kind?: string;
  onLeave: () => void;
}) {
  const { t } = useTranslation();
  const online = useOnline();
  const progress = useOptimisticProgress(deviceToday());
  const streak = 'creditedDate' in daily ? progress?.streak.current : undefined;
  const [landings, setLandings] = useState(0);

  const kept = 'sync' in daily ? daily : undefined;
  const isWaiting = kept?.sync === 'waiting' || kept?.sync === 'failed';
  const percentile = kept ? kept.result?.percentile : 'percentile' in daily && daily.percentile;
  // Only the Global Daily has a rank (DLY-06).
  const rank =
    isWaiting && kept.source === 'global_daily'
      ? 'held'
      : typeof percentile === 'number'
        ? percentile
        : undefined;
  const failed = kept?.sync === 'failed' && online;
  const notSynced = t('results.notSynced');

  const [heldAtFirst] = useState(rank === 'held');
  const arrived =
    heldAtFirst && typeof rank === 'number'
      ? t('results.row', {
          label: t('results.rank'),
          value: t('results.rankValue', { share: rank / 100 }),
        })
      : undefined;
  const correction = useCorrection();
  const isCorrected = kept !== undefined && kept.sessionId === correction;
  const corrected =
    isCorrected && streak !== undefined
      ? t('results.streakCorrected', { count: streak })
      : undefined;
  // Told here, it is not told again on Today.
  useEffect(() => {
    if (!isCorrected) return;
    return () => {
      noteCorrection(undefined);
    };
  }, [isCorrected]);
  useSaidOnce(failed ? notSynced : undefined);
  useSaidOnce(arrived);
  useSaidOnce(corrected);
  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.content}>
        <ResultSummary
          kind={kind ?? t('results.kindGlobalDaily')}
          marks={daily.marks}
          elapsedMs={'elapsedMs' in daily ? daily.elapsedMs : undefined}
          streak={streak}
          percentile={rank}
          landAgain={landings}
          status={
            failed ? (
              <View>
                <Status icon="alert" line={notSynced} />
                <View style={styles.tryNow}>
                  <TryNow
                    sending={kept.sending}
                    onGone={() => {
                      setLandings((count) => count + 1);
                    }}
                  />
                </View>
              </View>
            ) : isWaiting && !online ? (
              <Status icon="offline" line={t('results.saved')} />
            ) : corrected ? (
              <Status icon="reload" line={corrected} />
            ) : undefined
          }
        />
      </ScrollView>
      <View style={styles.pinned}>
        <Button label={t('results.backToToday')} onPress={onLeave} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create((theme, rt) => ({
  root: {
    flex: 1,
    paddingTop: rt.insets.top,
    backgroundColor: theme.colors.bg,
  },
  content: { padding: theme.space.gutterPhone },
  status: { flexDirection: 'row', gap: theme.space.sm, paddingHorizontal: theme.space.sm },
  statusLine: { flex: 1 },
  tryNow: { paddingHorizontal: theme.space.sm },
  pinned: {
    paddingTop: theme.space.md,
    paddingHorizontal: theme.space.gutterPhone,
    paddingBottom: rt.insets.bottom + theme.space.lg,
  },
}));
