import type { ReactNode, Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { type HostInstance, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { formatDuration } from '../../lib/i18n/duration';
import { domainOf, type Category } from '../../lib/domains';
import { useChromeSize, useLargeText } from '../use-large-text';
import { Button } from './button';
import { Icon, type IconName } from './icon';
import { Mascot } from './mascot';
import { ResultMarks } from './result-marks';
import { StatusTag } from './status-tag';
import { StreakFlame } from './streak-flame';
import { Text } from './text';

/** A daily's minutes: 15 seconds a question, rounded, at least one. */
export const minutesFor = (questions: number) => Math.max(1, Math.round(questions / 4));

function useInk(category: Category) {
  return useUnistyles().theme.category[category];
}

function Line({
  category,
  icon,
  children,
}: {
  category: Category;
  icon?: ReactNode;
  children: string;
}) {
  const { onFill } = useInk(category);
  return (
    <View style={styles.line}>
      {icon}
      <Text variant="callout" color={onFill} style={styles.lineWords}>
        {children}
      </Text>
    </View>
  );
}

function LineIcon({ category, name }: { category: Category; name: IconName }) {
  return <Icon name={name} color={useInk(category).onFill} size={useChromeSize(20)} />;
}

/** A fan of a set's papers, one in each question's colour: behind the mascot, or a Daily 5's mark. */
export function Fan({
  domains,
  edge,
  width = 112,
  tucked = false,
}: {
  domains: readonly string[];
  edge: string;
  width?: number;
  /** Tucked up under the mascot. */
  tucked?: boolean;
}) {
  const { theme } = useUnistyles();
  const step = 70 / (domains.length - 1 || 1);
  return (
    <Svg
      width={width}
      height={(width * 64) / 150}
      viewBox="0 0 150 64"
      style={[styles.fan, tucked && styles.tucked]}
    >
      {domains.map((domain, at) => (
        <Path
          key={at}
          d="M68 6h14a4 4 0 0 1 4 4v22a4 4 0 0 1-4 4H68a4 4 0 0 1-4-4V10a4 4 0 0 1 4-4z"
          fill={theme.category[domainOf(domain).category].fill}
          stroke={edge}
          strokeWidth={1.5}
          transform={`rotate(${String(-35 + at * step)} 75 96)`}
        />
      ))}
    </Svg>
  );
}

/** The paper, with the lead words, the action, the rest and the art; at the largest text the action follows the lead. */
function Paper(props: {
  category: Category;
  compact?: boolean;
  lead: ReactNode;
  rest?: ReactNode;
  action?: ReactNode;
  art: (large: boolean) => ReactNode;
  label?: string;
  /** The words read as one, for the screen reader to land on. */
  labelRef?: Ref<HostInstance>;
}) {
  const { category, compact = false, lead, rest, action, art, label, labelRef } = props;
  const largeText = useLargeText();
  const words = (
    <View
      ref={labelRef}
      accessible={label !== undefined}
      accessibilityLabel={label}
      style={styles.words}
    >
      {lead}
      {!largeText && rest}
    </View>
  );
  return (
    <View style={styles.paper(category, compact)}>
      {largeText ? (
        <>
          {words}
          {action}
          {rest && (
            // Already read in the label, when there is one.
            <View
              accessibilityElementsHidden={label !== undefined}
              importantForAccessibility={label === undefined ? 'auto' : 'no-hide-descendants'}
              style={styles.words}
            >
              {rest}
            </View>
          )}
          <View style={styles.largeArt}>{art(true)}</View>
        </>
      ) : (
        <>
          <View style={styles.top}>
            {words}
            {art(false)}
          </View>
          {action}
        </>
      )}
    </View>
  );
}

function Available({ domains, onPlay }: { domains: readonly string[]; onPlay: () => void }) {
  const { t } = useTranslation();
  const [first = ''] = domains;
  const { category, icon, nameKey } = domainOf(first);
  const { fill, onFill } = useInk(category);
  const others = new Set(domains).size - 1;
  return (
    <Paper
      category={category}
      lead={
        <>
          <Line category={category} icon={<LineIcon category={category} name={icon} />}>
            {t('today.daily.subject', { domain: t(nameKey), count: others })}
          </Line>
          <Text variant="title1" accessibilityRole="header" color={onFill}>
            {t('today.daily.title')}
          </Text>
        </>
      }
      rest={
        <Line category={category}>
          {t('today.daily.meta', { count: domains.length, minutes: minutesFor(domains.length) })}
        </Line>
      }
      action={
        <Button icon="play" paper={category} label={t('today.daily.play')} onPress={onPlay} />
      }
      art={(large) => (
        <View style={styles.art}>
          <Mascot size={large ? 96 : 81} body={onFill} eyes={fill} />
          {!large && <Fan domains={domains} edge={onFill} tucked />}
        </View>
      )}
    />
  );
}

function InProgress(props: {
  domain: string;
  at: number;
  total: number;
  marks: readonly boolean[];
  onContinue: () => void;
  headingRef?: Ref<HostInstance>;
}) {
  const { domain, at, total, marks, onContinue, headingRef } = props;
  const { t } = useTranslation();
  const { category } = domainOf(domain);
  const { fill, onFill } = useInk(category);
  const correct = marks.filter(Boolean).length;
  return (
    <Paper
      category={category}
      labelRef={headingRef}
      label={t('today.daily.progress.spoken', {
        at,
        total,
        count: marks.length,
        correct,
        incorrect: marks.length - correct,
      })}
      lead={
        <>
          <StatusTag label={t('today.daily.progress.tag')} color={onFill} />
          <Text variant="title1" color={onFill}>
            {t('today.daily.progress.title', { at, total })}
          </Text>
        </>
      }
      rest={
        <>
          <Line category={category}>{t('today.daily.progress.until')}</Line>
          <ResultMarks marks={marks} total={total} size={24} ink={onFill} ground={fill} />
          <Text variant="callout" weight={600} color={onFill} style={styles.figures}>
            {t('today.daily.progress.answered', { count: marks.length, total })}
          </Text>
        </>
      }
      action={
        <Button
          icon="play"
          paper={category}
          label={t('today.daily.continue')}
          onPress={onContinue}
        />
      }
      art={() => null}
    />
  );
}

function Completed({
  domain,
  marks,
  streak,
  headingRef,
}: {
  domain: string;
  marks: readonly boolean[];
  streak?: number;
  headingRef?: Ref<HostInstance>;
}) {
  const { t } = useTranslation();
  const { category } = domainOf(domain);
  const { fill, onFill } = useInk(category);
  const flameSize = useChromeSize(20);
  return (
    <Paper
      category={category}
      lead={
        <>
          <Text
            ref={headingRef}
            variant="display"
            accessibilityRole="header"
            color={onFill}
            style={styles.figures}
          >
            {t('today.daily.done.score', {
              correct: marks.filter(Boolean).length,
              total: marks.length,
            })}
          </Text>
          <Text variant="callout" weight={600} color={onFill}>
            {t('today.daily.done.sub')}
          </Text>
        </>
      }
      rest={
        <>
          <ResultMarks marks={marks} size={24} ink={onFill} ground={fill} />
          {streak !== undefined && (
            <Line category={category} icon={<StreakFlame size={flameSize} color={onFill} />}>
              {t('today.daily.done.streak', { count: streak })}
            </Line>
          )}
        </>
      }
      art={(large) => large && <Mascot size={96} body={onFill} eyes={fill} />}
    />
  );
}

function Unlock(props: {
  domain: string;
  marks: readonly boolean[];
  streak?: number;
  minutesLeft: number;
  onSeeResult: () => void;
}) {
  const { domain, marks, streak, minutesLeft, onSeeResult } = props;
  const { t } = useTranslation();
  const { category } = domainOf(domain);
  const { fill, onFill } = useInk(category);
  const ms = minutesLeft * 60_000;
  const shown =
    minutesLeft === 0 ? t('today.daily.unlock.lastMinute') : formatDuration(ms, 'hours');
  const spoken =
    minutesLeft === 0
      ? t('today.daily.unlock.lastMinuteSpoken')
      : formatDuration(ms, 'hours', 'spoken');
  const score = t('today.daily.done.score', {
    correct: marks.filter(Boolean).length,
    total: marks.length,
  });
  const days = streak === undefined ? undefined : t('today.daily.done.streak', { count: streak });
  return (
    <Paper
      category={category}
      compact
      label={
        days === undefined
          ? t('today.daily.unlock.spokenScore', { duration: spoken, score })
          : t('today.daily.unlock.spoken', { duration: spoken, score, streak: days })
      }
      lead={
        <>
          <Text variant="callout" weight={600} color={onFill}>
            {t('today.daily.unlock.lead')}
          </Text>
          <Text variant="title1" color={onFill} style={styles.figures}>
            {shown}
          </Text>
        </>
      }
      rest={
        <Line category={category}>
          {days === undefined
            ? t('today.daily.unlock.todayScore', { score })
            : t('today.daily.unlock.today', { score, streak: days })}
        </Line>
      }
      action={
        <Button
          variant="tertiary"
          align="start"
          paper={category}
          label={t('today.daily.unlock.seeResult')}
          onPress={onSeeResult}
        />
      }
      art={(large) => <Mascot size={large ? 96 : 56} body={onFill} eyes={fill} pose="sleeping" />}
    />
  );
}

function Failed({
  onRetry,
  retrying,
  offline,
  headingRef,
}: {
  onRetry: () => void;
  retrying: boolean;
  offline: boolean;
  headingRef?: Ref<HostInstance>;
}) {
  const { t } = useTranslation();
  const { fill, onFill } = useInk('science');
  const message = t(offline ? 'today.daily.offline' : 'today.daily.error');
  return (
    <Paper
      category="science"
      lead={
        <View
          ref={headingRef}
          accessible
          accessibilityLabel={t('today.daily.failedLabel', { message })}
        >
          <Text variant="title1" color={onFill}>
            {t('today.daily.title')}
          </Text>
          <Text variant="callout" color={onFill}>
            {message}
          </Text>
        </View>
      }
      action={
        <Button
          paper="science"
          label={t(retrying ? 'today.daily.retrying' : 'errors.retry')}
          loading={retrying}
          onPress={onRetry}
        />
      }
      art={() => (
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Mascot size={64} body={onFill} eyes={fill} pose="sad" />
        </View>
      )}
    />
  );
}

export type DailyCardProps =
  | { state: 'available'; domains: readonly string[]; onPlay: () => void }
  | {
      state: 'progress';
      domain: string;
      /** The question it resumes on, counted from 1. */
      at: number;
      total: number;
      /** Whether each answer so far was right. */
      marks: readonly boolean[];
      onContinue: () => void;
      /** The card's words, for the screen reader to land on after Leave quiz. */
      headingRef?: Ref<HostInstance>;
    }
  | {
      state: 'error';
      onRetry: () => void;
      retrying: boolean;
      /** Offline with no daily kept (DS-04 5.5). */
      offline: boolean;
      /** The card's words, for the screen reader to land on. */
      headingRef?: Ref<HostInstance>;
    }
  | {
      state: 'completed';
      domain: string;
      marks: readonly boolean[];
      streak?: number;
      /** The score, for the screen reader to land on. */
      headingRef?: Ref<HostInstance>;
    }
  | {
      state: 'unlock';
      domain: string;
      marks: readonly boolean[];
      streak?: number;
      minutesLeft: number;
      onSeeResult: () => void;
    };

/**
 * Today's Global Daily on its paper (DS-03 10.1, DLY-04): available, in progress, completed in the
 * visit that finished it, then the countdown to the next, or that it couldn't load (DS-04 5.3). Each state mounts afresh, so a theme change reaches it.
 */
export function DailyCard(props: DailyCardProps) {
  switch (props.state) {
    case 'available':
      return <Available {...props} />;
    case 'progress':
      return <InProgress {...props} />;
    case 'completed':
      return <Completed {...props} />;
    case 'unlock':
      return <Unlock {...props} />;
    case 'error':
      return <Failed {...props} />;
  }
}

const styles = StyleSheet.create((theme) => ({
  paper: (category: Category, compact: boolean) => ({
    gap: theme.space.lg,
    padding: compact ? theme.space.lg : theme.space.xl,
    ...(compact ? theme.cutPaper.card : theme.cutPaper.hero),
    backgroundColor: theme.category[category].fill,
    borderWidth: theme.highContrast ? 2 : 0,
    borderColor: theme.colors.textPrimary,
  }),
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: theme.space.md },
  words: { flex: 1, gap: theme.space.xs },
  line: { flexDirection: 'row', alignItems: 'center', gap: theme.space.sm },
  lineWords: { flexShrink: 1 },
  figures: { fontVariant: ['tabular-nums'] },
  art: { alignItems: 'center', width: 112 },
  // The mascot stands in front of the fan.
  fan: { overflow: 'visible' },
  tucked: { marginTop: -theme.space['2xl'] },
  largeArt: { alignSelf: 'center' },
}));
