import type { QuestionSet } from '@repo/contracts';
import { themes } from '@repo/design-tokens';
import { addDays, optimisticStreak } from '@repo/game-rules';
import { useQuery } from '@tanstack/react-query';
import { useFocusEffect, useIsFocused, useRouter } from 'expo-router';
import { useScrollToTop } from 'expo-router/react-navigation';
import { type ComponentRef, useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AppState,
  type GestureResponderEvent,
  type HostInstance,
  ScrollView,
  View,
} from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { DailyCard, Skeleton, Text, Toast } from '../../design-system/components';
import { announce } from '../../lib/a11y/announce';
import { focusOn } from '../../lib/a11y/focus-on';
import { useOnline } from '../../lib/api/online';
import { useTabBarHeight } from '../../lib/tab-bar-height';
import {
  dropProgressBefore,
  globalDailySessionQuery,
  globalDailySetQuery,
  placeOf,
  progressQuery,
  regraded,
  useFinished,
  useProgress,
  type FinishedDaily,
  type GlobalDailySession,
} from '../session';
import { OfflineNotice, ToastHost, useHeaderDivider } from '../shell';
import { MoreForToday } from './more-for-today';
import { useOpenSessions } from './open-sessions';
import { PickUp } from './pick-up';
import { primaryOf } from './primary';
import { challengesQuery } from './queries';
import { useTodayDate } from './today-header';
import { UsernameCard } from './username-card';
import { useDailyLoad } from './use-daily-load';
import { useLocalDay } from './use-local-day';
import { YourTurn } from './your-turn';

/** Calls `onLeave` when the player leaves Today: for another screen, or for another app. */
function useLeave(onLeave: () => void) {
  useFocusEffect(
    useCallback(() => {
      const app = AppState.addEventListener('change', (state) => {
        if (state === 'background') onLeave();
      });
      return () => {
        app.remove();
        onLeave();
      };
    }, [onLeave]),
  );
}

/**
 * The local day, held across midnight while a touch is down, so a tap never lands on a control
 * that just moved. Spread `touch` onto the screen's scroll view.
 */
function useDayAfterTouch() {
  const day = useLocalDay();
  const [held, setHeld] = useState<typeof day>();
  // Only touches that began here: a finger resting elsewhere ends where Today never hears it.
  const down = useRef(new Set<number>());
  const release = ({ nativeEvent }: GestureResponderEvent) => {
    for (const { identifier } of nativeEvent.changedTouches) down.current.delete(identifier);
    if (down.current.size === 0) setHeld(undefined);
  };
  return {
    ...(held && held.date !== day.date ? held : day),
    touch: {
      onTouchStart: ({ nativeEvent }: GestureResponderEvent) => {
        for (const { identifier } of nativeEvent.changedTouches) down.current.add(identifier);
        setHeld((first) => first ?? day);
      },
      onTouchEnd: release,
      onTouchCancel: release,
    },
  };
}

/** A ref the screen reader lands on each time Today comes into view while `active`. */
function useLandingOnFocus(active: boolean) {
  const ref = useRef<HostInstance>(null);
  useFocusEffect(
    useCallback(() => {
      if (!active) return;
      // VoiceOver skips a view at zero opacity, so this waits for the screen's fade.
      const timer = setTimeout(() => {
        focusOn(ref.current);
      }, themes.light.motion.base.ms);
      return () => {
        clearTimeout(timer);
      };
    }, [active]),
  );
  return ref;
}

function Available({ session, set }: { session: GlobalDailySession; set: QuestionSet }) {
  const router = useRouter();
  const progress = useProgress(session.id);
  const headingRef = useLandingOnFocus(progress !== undefined);
  const { questions, rules } = set;
  // Not `push`: a double tap would open two.
  const play = () => {
    router.navigate(`/play/${session.id}`);
  };
  if (progress) {
    return (
      <DailyCard
        state="progress"
        domain={questions[0]?.domain ?? ''}
        at={placeOf(progress, questions.length)}
        total={questions.length}
        marks={regraded(questions, rules.tunables, progress.answers).map(
          ({ grade }) => grade.status === 'correct',
        )}
        onContinue={play}
        headingRef={headingRef}
      />
    );
  }
  return (
    <DailyCard state="available" domains={questions.map(({ domain }) => domain)} onPlay={play} />
  );
}

function Finished({
  daily,
  fresh,
  minutesLeft,
}: {
  daily: FinishedDaily;
  fresh: boolean;
  minutesLeft: number;
}) {
  const router = useRouter();
  const { data } = useQuery(progressQuery());
  const streak = data && optimisticStreak(data.streak, daily.creditedDate);
  const headingRef = useLandingOnFocus(fresh);
  if (fresh)
    return (
      <DailyCard
        state="completed"
        domain={daily.domain}
        marks={daily.marks}
        streak={streak}
        headingRef={headingRef}
      />
    );
  return (
    <DailyCard
      state="unlock"
      domain={daily.domain}
      marks={daily.marks}
      streak={streak}
      minutesLeft={minutesLeft}
      onSeeResult={() => {
        router.navigate(`/play/${daily.sessionId}`);
      }}
    />
  );
}

/**
 * Today (§9.1): the date, then the Global Daily's card. A result shows as completed in the visit
 * that finished it, and as the countdown from the next visit, or after a fresh start.
 */
export function TodayScreen() {
  const { t } = useTranslation();
  const online = useOnline();
  const { date, minutesLeft, touch } = useDayAfterTouch();
  const dateLine = useTodayDate(date);
  const finished = useFinished();
  // The results already seen: those kept at the start, and each one Today has since been left on.
  const [seen, setSeen] = useState(() => new Set(finished.map(({ sessionId }) => sessionId)));
  const daily = finished.find((kept) => kept.source === 'global_daily' && kept.date === date);
  const shownId = daily?.sessionId;
  const leave = useCallback(() => {
    if (shownId && !seen.has(shownId)) setSeen(new Set(seen).add(shownId));
  }, [shownId, seen]);
  useLeave(leave);
  const focused = useIsFocused();
  const ready = !daily;
  // Said once when the date turns with Today open onto a daily not yet played (DLY-04).
  const openedOn = useRef(date);
  // Once a date, with Today in view: a daily left unfinished closes at its midnight, said once
  // for yesterday's (DS-04 2.4).
  const droppedOn = useRef<string>(undefined);
  const [closed, setClosed] = useState(false);
  useEffect(() => {
    const turned = date !== openedOn.current;
    openedOn.current = date;
    if (!focused) return;
    if (date !== droppedOn.current) {
      droppedOn.current = date;
      if (dropProgressBefore(date).includes(addDays(date, -1))) {
        setClosed(true);
        return;
      }
    }
    if (turned && ready) announce(t('today.daily.ready'));
  }, [date, focused, ready, t]);
  const sessionQuery = useQuery({ ...globalDailySessionQuery(date), enabled: !daily });
  const session = sessionQuery.data;
  const setQuery = useQuery({ ...globalDailySetQuery(session), enabled: !daily });
  const load = useDailyLoad(session ? setQuery : sessionQuery, session !== undefined, !daily);
  const moreRef = useRef<HostInstance>(null);
  // A tap on the selected tab scrolls Today to the top (DS-13 §4).
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  useScrollToTop(scrollRef);
  const onScroll = useHeaderDivider();
  const barHeight = useTabBarHeight();
  const challenges = useQuery(challengesQuery('to_play')).data?.items ?? [];
  // shortcut: a challenge's session is told by its quiz until a challenge names its session.
  const isChallenge = (quizId?: string) =>
    challenges.some(({ state, quiz }) => state === 'in_progress' && quiz.id === quizId);
  const sessions = useOpenSessions();
  const continuing = sessions.filter(({ quizId }) => !isChallenge(quizId));
  // Offline, "Your turn" hides (DS-04 decision 10).
  const turn = online ? challenges : [];
  const primary = primaryOf({ daily: !daily, turn: turn.length, continuing: continuing.length });
  // The skeleton's stage while the daily loads, then nothing.
  const slow =
    !daily && load.stage !== 'failed' && !(session && setQuery.data) ? load.stage : undefined;
  const card = daily ? (
    <Finished daily={daily} fresh={!seen.has(daily.sessionId)} minutesLeft={minutesLeft} />
  ) : slow ? (
    <Skeleton shape="today" slow={slow} onRetry={load.retry} />
  ) : session && setQuery.data ? (
    <Available session={session} set={setQuery.data} />
  ) : (
    <DailyCard
      state="error"
      onRetry={load.retry}
      retrying={load.retrying}
      offline={!online}
      headingRef={load.errorRef}
    />
  );
  return (
    <View style={styles.root}>
      <ScrollView
        ref={scrollRef}
        contentInsetAdjustmentBehavior="automatic"
        onScroll={onScroll}
        scrollEventThrottle={16}
        style={styles.root}
        contentContainerStyle={styles.content(barHeight)}
        {...touch}
      >
        <OfflineNotice />
        {dateLine && <Text variant="headline">{dateLine}</Text>}
        {!slow && (
          <YourTurn challenges={turn} sessions={sessions} holdsPrimary={primary === 'turn'} />
        )}
        {card}
        {!slow && (
          <>
            <UsernameCard
              onKept={() => {
                focusOn(moreRef.current);
              }}
            />
            <MoreForToday date={date} headingRef={moreRef} />
            <PickUp sessions={continuing} holdsPrimary={primary === 'continue'} />
          </>
        )}
      </ScrollView>
      {closed && (
        <Toast
          message={t('today.dailyClosed')}
          icon="clock"
          onDismiss={() => {
            setClosed(false);
          }}
        />
      )}
      <ToastHost />
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  root: { flex: 1, backgroundColor: theme.colors.bg },
  content: (barHeight: number) => ({
    gap: theme.space.lg,
    padding: theme.space.gutterPhone,
    paddingBottom: theme.space.gutterPhone + barHeight,
  }),
}));
