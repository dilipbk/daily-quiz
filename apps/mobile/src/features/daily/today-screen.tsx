import { primitiveColor, themes, type TodayColors } from '@repo/design-tokens';
import { addDays, dailyGoalProgress, type LocalDate } from '@repo/game-rules';
import { useQuery } from '@tanstack/react-query';
import { useFocusEffect, useIsFocused, useRouter } from 'expo-router';
import { useScrollToTop } from 'expo-router/react-navigation';
import { StatusBar } from 'expo-status-bar';
import {
  type ComponentRef,
  type Ref,
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';
import {
  AppState,
  type GestureResponderEvent,
  type HostInstance,
  Platform,
  ScrollView,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { Tappable, Text, Toast } from '../../design-system/components';
import { initialsOf } from '../../design-system/components/avatar';
import { Icon } from '../../design-system/components/icon';
import { useChromeSize, useLargeText } from '../../design-system/use-large-text';
import { announce, announceNext } from '../../lib/a11y/announce';
import { focusOn } from '../../lib/a11y/focus-on';
import { useOnline } from '../../lib/api/online';
import { domainOf } from '../../lib/domains';
import { useTabBarHeight } from '../../lib/tab-bar-height';
import { profileQuery } from '../account';
import {
  dropProgressBefore,
  globalDailySessionQuery,
  globalDailySetQuery,
  placeOf,
  regraded,
  useFinished,
  useProgress,
} from '../session';
import { ToastHost } from '../shell';
import { gameRules, todayQuery, useOptimisticProgress } from '../sync';
import { goalTargets, pickGoal, sendPendingGoal, usePendingGoal } from './goal';
import { GoalPicker } from './goal-picker';
import { usePlayerType } from './player-type';
import { octoOf } from './scene/octo';
import { Drawing, Picture, Seabed } from './scene/picture';
import { placeScene } from './scene/place-scene';
import { PlayButton, type PlayKind } from './scene/play-button';
import { seaRiseOf } from './scene/sea-rise';
import { useTellTabBar } from './today-bar';
import { type Offer, useAfterEight } from './use-after-eight';
import { useDailyLoad } from './use-daily-load';
import { useLocalDay } from './use-local-day';
import { type Day, type Words, wordsOf } from './words';

/** The iPhone's tab bar over the home indicator. The iPad's is at the top. */
const iosTabBar = Platform.OS === 'ios' && !Platform.isPad ? 49 : 0;
/** Play with its lip, on one line. */
const playHeight = 64;
/** From the foot of Play up to the tops of the objects on the seabed. */
const seatsHeight = 184;
/** In the picture's units: Play's top, and the wave's crest beside the goal. */
const pictureFoot = 684;
const crest = 310;
/** At the largest text: the part of the picture that scrolls, and the seabed above Play. */
const largePicture = { from: 160, height: 400 } as const;
const largeSeabed = 32;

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
 * Whether a touch is down, so that what it is about to press can be held still. Spread `touch`
 * onto the screen's own view.
 */
function useTouchDown() {
  const [down, setDown] = useState(false);
  // Only touches that began here: a finger resting elsewhere ends where Today never hears it.
  const touches = useRef(new Set<number>());
  const release = ({ nativeEvent }: GestureResponderEvent) => {
    for (const { identifier } of nativeEvent.changedTouches) touches.current.delete(identifier);
    if (touches.current.size === 0) setDown(false);
  };
  const touch = {
    onTouchStart: ({ nativeEvent }: GestureResponderEvent) => {
      for (const { identifier } of nativeEvent.changedTouches) touches.current.add(identifier);
      setDown(true);
    },
    onTouchEnd: release,
    onTouchCancel: release,
  };
  return { down, touch };
}

/** The value as it was when the touch began, until it ends. */
function useHeld<T>(value: T, down: boolean) {
  const [kept, setKept] = useState(value);
  if (!down && kept !== value) setKept(value);
  return down ? kept : value;
}

/** Where the player stands with today's eight, and everything that comes with loading it. */
function useDay(date: string, minutesLeft: number) {
  const online = useOnline();
  const finished = useFinished();
  // The results already seen: those kept at the start, and each one Today has since been left on.
  const [seen, setSeen] = useState(() => new Set(finished.map(({ sessionId }) => sessionId)));
  const daily = finished.find((kept) => kept.source === 'global_daily' && kept.date === date);
  const shownId = daily?.sessionId;
  const leave = useCallback(() => {
    if (shownId && !seen.has(shownId)) setSeen(new Set(seen).add(shownId));
  }, [shownId, seen]);
  useLeave(leave);

  // Also once it is done: Octo goes on holding its questions.
  const sessionQuery = useQuery(globalDailySessionQuery(date));
  const session = sessionQuery.data;
  const setQuery = useQuery(globalDailySetQuery(session));
  const set = session && setQuery.data;
  const load = useDailyLoad(session ? setQuery : sessionQuery, session !== undefined, !daily);
  const progress = useProgress(session?.id ?? '');
  const type = usePlayerType(date);
  const streak = useOptimisticProgress(date)?.streak;
  const today = useQuery(todayQuery()).data;
  const domains = set?.questions.map(({ domain }) => domain) ?? (daily ? [daily.domain] : []);

  const dayOf = (): Day => {
    if (daily)
      return {
        state: 'after',
        domains,
        marks: daily.marks,
        percentile: daily.result?.percentile,
        fresh: !seen.has(daily.sessionId),
        minutesLeft,
      };
    if (!set)
      return load.stage === 'failed'
        ? { state: 'failed', offline: !online }
        : { state: 'loading', date, slow: load.stage };
    if (progress && progress.answers.length > 0) {
      const { questions, rules } = set;
      const marks = regraded(questions, rules.tunables, progress.answers).map(
        ({ grade }) => grade.status === 'correct',
      );
      // The last answer's explanation is still open, so that question is still the place.
      return {
        state: 'part',
        domains,
        marks: marks.slice(0, placeOf(progress, questions.length) - 1),
      };
    }
    return {
      state: 'before',
      date,
      domains,
      type,
      counted: streak?.lastCreditedDate === date,
      // An answer from another date speaks of another yesterday.
      yesterday: today?.asOfDate === date ? today.yesterday : undefined,
      offline: !online,
    };
  };
  return { day: dayOf(), daily, sessionId: daily?.sessionId ?? session?.id, load, type, streak };
}

/** A ref the screen reader lands on each time Today comes into view while `active`. */
function useLandingOnFocus(active: boolean, onLanded: () => void) {
  const ref = useRef<HostInstance>(null);
  const landed = useEffectEvent(onLanded);
  useFocusEffect(
    useCallback(() => {
      if (!active) return;
      // VoiceOver skips a view at zero opacity, so this waits for the screen's fade.
      const timer = setTimeout(() => {
        focusOn(ref.current);
        landed();
      }, themes.light.motion.base.ms);
      return () => {
        clearTimeout(timer);
      };
    }, [active]),
  );
  return ref;
}

/** Says how the load goes and what the phone can do offline; the focus stays where it is. */
function useSaidLoad(day: Day, { headline, line }: Words) {
  const { t } = useTranslation();
  const saidLoading = useRef(false);
  const said =
    day.state === 'loading'
      ? day.slow === 'none'
        ? undefined
        : line
      : day.state === 'failed'
        ? `${headline}. ${line ?? ''}`
        : undefined;
  const { state } = day;
  useEffect(() => {
    if (said) announce(said);
    else if (saidLoading.current && state === 'before') announce(t('today.eight.ready'));
    saidLoading.current = state === 'loading' && said !== undefined;
  }, [said, state, t]);
}

/** The Global Daily closes and opens at midnight: said once, with Today in view (DLY-04). */
function useMidnight(date: LocalDate, ready: boolean) {
  const { t } = useTranslation();
  const focused = useIsFocused();
  const openedOn = useRef(date);
  const droppedOn = useRef<string>(undefined);
  const [closed, setClosed] = useState(false);
  useEffect(() => {
    const turned = date !== openedOn.current;
    openedOn.current = date;
    if (!focused) return;
    if (date !== droppedOn.current) {
      droppedOn.current = date;
      // A daily left unfinished closes at its midnight, said for yesterday's only.
      if (dropProgressBefore(date).includes(addDays(date, -1))) {
        setClosed(true);
        return;
      }
    }
    if (turned && ready) announce(t('today.eight.ready'));
  }, [date, focused, ready, t]);
  return [closed, setClosed] as const;
}

/** The streak and your picture, on the sky (ADR 0137 decision 6). */
function TopRow({
  streak,
  date,
  ink,
  sky,
  colors,
}: {
  streak: ReturnType<typeof useDay>['streak'];
  date: string;
  ink: string;
  sky: string;
  colors: TodayColors;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const { data: profile } = useQuery(profileQuery());
  const large = useLargeText();
  const small = useChromeSize(24);
  const flame = large ? 44 : small;
  const lit = streak?.lastCreditedDate === date;
  const state = lit ? 'lit' : streak?.status === 'frozen' ? 'frozen' : 'inactive';
  const profileScreen = () => {
    router.navigate('/profile');
  };
  return (
    <View style={styles.top}>
      {streak ? (
        <View style={styles.besideDisc}>
          <Tappable
            label={t(`today.streak.${state}`, { count: streak.current })}
            onPress={profileScreen}
            ink={ink}
            ring={ink}
            style={styles.streak}
          >
            <Drawing
              art={lit ? 'sky-flame-lit' : 'sky-flame'}
              width={flame}
              height={(flame * 26) / 24}
              colors={colors}
              color={ink}
            />
            <Text variant="headline" color={ink} style={[styles.figures, styles.headline]}>
              {t('today.streak.days', { count: streak.current })}
            </Text>
            <Chevron color={ink} />
          </Tappable>
        </View>
      ) : (
        <View />
      )}
      {profile && (
        <Tappable
          label={t('today.yourProfile')}
          onPress={profileScreen}
          ink={ink}
          ring={ink}
          style={styles.profile}
        >
          <View style={[styles.disc, { backgroundColor: ink }]}>
            <Text variant="footnote" weight={600} maxFontSizeMultiplier={1} color={sky}>
              {initialsOf(profile.username)}
            </Text>
          </View>
        </Tappable>
      )}
    </View>
  );
}

/** Today's XP against the daily goal, which the sea shows, and the way to change it (XP-03). */
function Goal({
  done,
  tier,
  ink,
  large,
}: {
  done: number;
  tier: keyof typeof goalTargets;
  ink: string;
  large: boolean;
}) {
  const { t } = useTranslation();
  const online = useOnline();
  const [picking, setPicking] = useState(false);
  useEffect(() => {
    if (online) void sendPendingGoal();
  }, [online]);
  const goal = goalTargets[tier];
  const met = done >= goal;
  return (
    <>
      <Tappable
        label={t(met ? 'today.goal.metLabel' : 'today.goal.label', { done, goal })}
        onPress={() => {
          setPicking(true);
        }}
        ink={ink}
        ring={ink}
        style={[styles.goal, large && styles.goalLarge]}
      >
        <View style={styles.xp}>
          <Text variant="headline" color={ink} style={styles.figures}>
            {t('today.goal.xp', { done })}
          </Text>
          <Chevron color={ink} />
        </View>
        <Text variant="footnote" color={ink}>
          {met ? t('today.goal.met') : t('today.goal.of', { goal })}
        </Text>
      </Tappable>
      <GoalPicker
        visible={picking}
        tier={tier}
        targets={goalTargets}
        onPick={(choice) => {
          setPicking(false);
          if (choice !== tier) pickGoal(choice);
        }}
        onClose={() => {
          setPicking(false);
        }}
      />
    </>
  );
}

function Headline({
  words: { headline, headlineLabel, line, lineLabel },
  ink,
  onPress,
  headingRef,
}: {
  words: Words;
  ink: string;
  onPress: () => void;
  headingRef: Ref<HostInstance>;
}) {
  const text = (
    <Text variant="display" color={ink} style={styles.headline}>
      {headline}
    </Text>
  );
  return (
    <>
      {headlineLabel ? (
        <Tappable
          ref={headingRef}
          label={headlineLabel}
          onPress={onPress}
          ink={ink}
          ring={ink}
          hug
          style={[styles.heading, styles.score]}
        >
          {text}
          <Chevron color={ink} size={24} />
        </Tappable>
      ) : (
        <View ref={headingRef} accessible accessibilityRole="header" style={styles.heading}>
          {text}
        </View>
      )}
      {line !== undefined && (
        <Text variant="callout" color={ink} accessibilityLabel={lineLabel}>
          {line}
        </Text>
      )}
    </>
  );
}

function Chevron({ color, size }: { color: string; size?: number }) {
  const beside = useLargeText() ? 32 : 16;
  return <Icon name="chevron" color={color} size={size ?? beside} strokeWidth={3.2} />;
}

function Today({ bottomInset }: { bottomInset: number }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { theme, rt } = useUnistyles();
  const large = useLargeText();
  const focused = useIsFocused();
  const insets = useSafeAreaInsets();
  const barHeight = useTabBarHeight();

  const { down, touch } = useTouchDown();
  const localDay = useLocalDay();
  const date = useHeld(localDay.date, down);
  const minutesLeft = date === localDay.date ? localDay.minutesLeft : 0;
  const { day, daily, sessionId, load, type, streak } = useDay(date, minutesLeft);
  const words = wordsOf(day, t);
  // A part that loads late can change what Play offers, so a touch holds that too.
  const after = useHeldOffer(useAfterEight(date, type, !!daily), down);

  const progress = useOptimisticProgress(date);
  const tier = usePendingGoal() ?? progress?.dailyGoal.tier;
  const xp = progress?.xp.today ?? 0;
  const [closed, setClosed] = useMidnight(date, !daily);
  useSaidLoad(day, words);
  const back = day.state === 'after' && day.fresh;
  const saidBack = useRef<string>(undefined);
  const headingRef = useLandingOnFocus(back || day.state === 'part', () => {
    if (!back || saidBack.current === sessionId) return;
    saidBack.current = sessionId;
    // The countdown isn't news.
    const praise = words.lineLabel === undefined && words.line ? `${words.line}. ` : '';
    announceNext(`${words.headline}. ${praise}${t('today.goal.said', { done: xp })}`);
  });

  // The paper of the day's first question colours the page; until it is known, Science's.
  const colors = theme.today[domainOf('domains' in day ? (day.domains[0] ?? '') : '').category];
  const goal = tier && dailyGoalProgress(xp, tier, gameRules());
  const met = !!goal?.met;
  useTellTabBar(colors);
  const sky = met ? colors.sea : colors.sky;
  const ink = met ? colors.onSea : theme.colors.textPrimary;

  const darkTheme = rt.themeName === 'dark' || rt.themeName === 'hcDark';
  const lightInk = met ? ink === primitiveColor('neutral.0') : darkTheme;

  const window = useWindowDimensions();
  const [page, setPage] = useState({ width: window.width, height: window.height });
  const { width, height } = page;
  const [wordsEnd, setWordsEnd] = useState(insets.top + 125);
  const [playShown, setPlayShown] = useState(playHeight);
  const playBottom = Math.max(barHeight, bottomInset) + theme.space.lg;
  const place = placeScene({
    width,
    height,
    wordsBottom: wordsEnd,
    seatsTop: height - playBottom - seatsHeight,
  });
  const rise = goal ? seaRiseOf(goal, place.lowRise) : 0;

  const openEight = () => {
    if (sessionId) router.navigate(`/play/${sessionId}`);
  };
  const play: { kind: PlayKind; label: string; onPress: () => void } | undefined =
    words.play === undefined
      ? after && {
          kind: after.find ? 'find' : 'play',
          label: after.label,
          onPress: () => {
            // Not `push`: a double tap would open two.
            router.navigate(after.route);
          },
        }
      : day.state === 'failed' || (day.state === 'loading' && day.slow === 'slow')
        ? load.retrying
          ? { kind: 'wait', label: t('today.eight.getting'), onPress: load.retry }
          : { kind: 'retry', label: words.play, onPress: load.retry }
        : {
            kind: day.state === 'loading' ? 'wait' : 'play',
            label: words.play,
            onPress: openEight,
          };

  // A tap on the selected tab scrolls Today to the top (DS-13 §4).
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  useScrollToTop(scrollRef);

  const top = <TopRow streak={streak} date={date} ink={ink} sky={sky} colors={colors} />;
  const headline = <Headline words={words} ink={ink} onPress={openEight} headingRef={headingRef} />;
  const picture = {
    octo: octoOf(day),
    label: words.octo,
    colors,
    outline: theme.highContrast ? theme.colors.textPrimary : undefined,
    rise,
    goalMet: met,
    width,
  };
  const goalNumber = tier && progress && (
    <Goal done={xp} tier={tier} ink={large ? colors.onSea : ink} large={large} />
  );
  const largeScale = width / 390;

  return (
    <View
      style={[styles.root, { backgroundColor: sky }]}
      onLayout={({ nativeEvent }) => {
        setPage(nativeEvent.layout);
      }}
      {...touch}
    >
      {focused && (
        // The phone's own clock stands on the sky too, which the goal's sea can cover.
        <StatusBar style={lightInk ? 'light' : 'dark'} />
      )}
      {large ? (
        <ScrollView
          ref={scrollRef}
          contentInsetAdjustmentBehavior="never"
          contentContainerStyle={{ paddingTop: insets.top }}
        >
          {top}
          <View style={styles.largeWords}>{headline}</View>
          <View style={{ height: largePicture.height * largeScale }}>
            <Picture
              {...picture}
              place={{ scale: largeScale, left: 0, top: -largePicture.from * largeScale }}
            />
          </View>
          <View
            style={[
              styles.largeGoal,
              {
                backgroundColor: colors.sea,
                paddingBottom: playBottom + playShown + 2 * largeSeabed,
              },
            ]}
          >
            {goalNumber}
          </View>
        </ScrollView>
      ) : (
        <>
          <View
            style={[styles.words, { paddingTop: insets.top }]}
            onLayout={({ nativeEvent }) => {
              setWordsEnd(nativeEvent.layout.height);
            }}
          >
            {top}
            <View style={styles.lines}>{headline}</View>
          </View>
          <Picture {...picture} place={place} />
          <View
            style={[
              styles.goalPlace,
              { bottom: height - (place.top + place.scale * (crest - (met ? 0 : rise))) },
            ]}
          >
            {goalNumber}
          </View>
        </>
      )}
      {large && (
        // The words scroll under the phone's clock, which must stay readable.
        <View style={[styles.clock, { height: insets.top, backgroundColor: sky }]} />
      )}
      <Seabed
        colors={colors}
        width={width}
        plain={large}
        top={height - playBottom - playShown - (large ? 56 : pictureFoot)}
      />
      {play && (
        <View
          style={[styles.play, { bottom: playBottom }]}
          onLayout={({ nativeEvent }) => {
            setPlayShown(nativeEvent.layout.height);
          }}
        >
          <PlayButton {...play} colors={colors} />
        </View>
      )}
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

/** What Play offered when the touch began: a tap never lands on something that just changed. */
function useHeldOffer(offer: Offer | undefined, down: boolean) {
  const [kept, setKept] = useState(offer);
  if (!down && (kept?.label !== offer?.label || kept?.route !== offer?.route)) setKept(offer);
  return down ? kept : offer;
}

function AboveTheTabBar() {
  const { bottom } = useSafeAreaInsets();
  const { rt } = useUnistyles();
  // The first answer leaves the bar out and the next one has it; Play must not jump between them.
  // The window's own inset never has the bar, so it can't be counted twice.
  return <Today bottomInset={Math.max(bottom, rt.insets.bottom + iosTabBar)} />;
}

/** Today (§9.1, ADR 0137): one full-page picture, the words over it, and Play above the tab bar. */
export function TodayScreen() {
  const { bottom } = useSafeAreaInsets();
  if (Platform.OS !== 'ios') return <Today bottomInset={bottom} />;
  // Only a provider inside the tab is told of the iPhone's own bar.
  return (
    <SafeAreaProvider>
      <AboveTheTabBar />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create((theme) => ({
  root: { flex: 1, overflow: 'hidden' },
  // Over the picture, which comes after it so that the screen reader reads the words first.
  words: { zIndex: 1 },
  clock: { position: 'absolute', top: 0, left: 0, right: 0 },
  lines: { paddingHorizontal: theme.space.gutterPhone, paddingTop: theme.space.sm },
  largeWords: { paddingHorizontal: theme.space.gutterPhone, paddingTop: theme.space.sm },
  top: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.space.sm,
    paddingLeft: theme.space.sm,
    paddingRight: theme.space.md,
  },
  // The streak's words wrap at the largest text, so the profile disc keeps its place.
  besideDisc: { flexShrink: 1 },
  streak: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.sm,
    paddingHorizontal: theme.space.sm,
    borderRadius: theme.radius.md,
  },
  figures: { fontVariant: ['tabular-nums'] },
  profile: {
    minWidth: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius.pill,
  },
  disc: {
    width: 40,
    height: 40,
    borderRadius: theme.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heading: { minHeight: 48, justifyContent: 'center' },
  headline: { flexShrink: 1 },
  score: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.xs,
    // Its text stands on the page's edge, and its pressed veil around it.
    marginLeft: -theme.space.sm,
    paddingHorizontal: theme.space.sm,
    borderRadius: theme.radius.md,
  },
  goalPlace: { position: 'absolute', right: theme.space.sm },
  goal: {
    minWidth: 48,
    minHeight: 48,
    alignItems: 'flex-end',
    justifyContent: 'center',
    paddingHorizontal: theme.space.sm,
    borderRadius: theme.radius.md,
  },
  goalLarge: { alignItems: 'flex-start' },
  xp: { flexDirection: 'row', alignItems: 'center' },
  largeGoal: { flexGrow: 1, padding: theme.space.sm, paddingTop: theme.space.xl },
  play: {
    position: 'absolute',
    left: theme.space.gutterPhone,
    right: theme.space.gutterPhone,
  },
}));
