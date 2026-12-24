import type { Progress } from '@repo/contracts';
import type { TodayColors } from '@repo/design-tokens';
import type { PlayerType } from '@repo/game-rules';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { StyleSheet } from 'react-native-unistyles';

import { Tappable, Text } from '../../design-system/components';
import { initialsOf } from '../../design-system/components/avatar';
import { Icon } from '../../design-system/components/icon';
import { useChromeSize, useLargeText } from '../../design-system/use-large-text';
import { profileQuery } from '../account';
import { useDaysOfWeek } from './player-type';
import { Drawing } from './scene/picture';

export function Chevron({ color, size }: { color: string; size?: number }) {
  const beside = useLargeText() ? 32 : 16;
  return <Icon name="chevron" color={color} size={size ?? beside} strokeWidth={3.2} />;
}

/** The streak, or what stands in its place for a player who comes now and then. */
function StreakWords({
  type,
  streak,
  atRisk,
  date,
  ink,
  sky,
  colors,
}: Omit<TopRowProps, 'streak'> & { streak: Progress['streak'] }) {
  const { t } = useTranslation();
  const router = useRouter();
  const large = useLargeText();
  const small = useChromeSize(24);
  const flame = large ? 44 : small;
  const tagIcon = useChromeSize(14);
  const week = useDaysOfWeek(date);
  const lit = streak.lastCreditedDate === date;
  const frozen = !lit && streak.status === 'frozen';

  const looks = (): {
    art?: 'sky-best' | 'sky-flame' | 'sky-flame-lit';
    words: string;
    label: string;
  } => {
    if (type === 'occasional' && week !== undefined)
      return {
        words: t('today.week.days', { count: week }),
        label: t('today.week.label', { count: week }),
      };
    if (type === 'returning' && !lit && streak.best > 0)
      return {
        art: 'sky-best',
        words: t('today.streak.best', { count: streak.best }),
        label: t('today.streak.bestLabel', { count: streak.best }),
      };
    const state = lit ? 'lit' : frozen ? 'frozen' : atRisk ? 'atRisk' : 'inactive';
    return {
      art: lit ? 'sky-flame-lit' : 'sky-flame',
      words: t('today.streak.days', { count: streak.current }),
      label: t(`today.streak.${state}`, { count: streak.current }),
    };
  };
  const { art, words, label } = looks();
  const tag =
    !art || art === 'sky-best' ? undefined : frozen ? 'frozen' : atRisk ? 'atRisk' : undefined;
  return (
    <Tappable
      label={label}
      onPress={() => {
        router.navigate('/profile');
      }}
      ink={ink}
      ring={ink}
      style={styles.streak}
    >
      {art ? (
        <Drawing art={art} width={flame} height={(flame * 26) / 24} colors={colors} color={ink} />
      ) : (
        <View style={styles.week}>
          {[1, 2, 3, 4, 5, 6, 7].map((day) => (
            <View
              key={day}
              style={[
                styles.dayDot,
                { borderColor: ink },
                day <= (week ?? 0) && { backgroundColor: ink },
              ]}
            />
          ))}
        </View>
      )}
      {/* The chevron stays beside the last words when the row wraps at the largest text. */}
      <View style={styles.beside}>
        <Text variant="headline" color={ink} style={[styles.figures, styles.words]}>
          {words}
        </Text>
        {!tag && <Chevron color={ink} />}
      </View>
      {tag && (
        <View style={styles.beside}>
          <View style={[styles.tag, { backgroundColor: ink }]}>
            <Drawing
              art={tag === 'frozen' ? 'sky-freeze' : 'sky-risk'}
              width={tagIcon}
              height={tagIcon}
              colors={colors}
              color={sky}
            />
            {/* One line: on some screens Android measures it too narrow and drops its last word. */}
            <Text variant="caption" color={sky} numberOfLines={1}>
              {t(`today.streak.${tag}Tag`)}
            </Text>
          </View>
          <Chevron color={ink} />
        </View>
      )}
    </Tappable>
  );
}

interface TopRowProps {
  type: PlayerType | undefined;
  streak: Progress['streak'] | undefined;
  atRisk: boolean;
  date: string;
  ink: string;
  sky: string;
  colors: TodayColors;
}

/** The streak and your picture, on the sky (ADR 0137 decision 6). */
export function TopRow({ streak, ...rest }: TopRowProps) {
  const { type, ink, sky } = rest;
  const { t } = useTranslation();
  const router = useRouter();
  const { data: profile } = useQuery(profileQuery());
  return (
    <View style={styles.top}>
      {streak ? (
        <View style={styles.besideDisc}>
          <StreakWords streak={streak} {...rest} />
        </View>
      ) : (
        <View />
      )}
      {profile && (
        <Tappable
          label={t('today.yourProfile')}
          onPress={() => {
            router.navigate('/profile');
          }}
          ink={ink}
          ring={ink}
          style={styles.profile}
        >
          <View style={[styles.disc, { backgroundColor: ink }]}>
            {type === 'first_day' ? (
              // Not the initials of a name the player hasn't chosen.
              <Svg width={22} height={22} viewBox="0 0 24 24">
                <Circle cx={12} cy={8.5} r={4.2} fill={sky} />
                <Path d="M4 21c.6-4.6 3.6-6.7 8-6.7s7.4 2.1 8 6.7z" fill={sky} />
              </Svg>
            ) : (
              <Text variant="footnote" weight={600} maxFontSizeMultiplier={1} color={sky}>
                {initialsOf(profile.username)}
              </Text>
            )}
          </View>
        </Tappable>
      )}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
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
    flexWrap: 'wrap',
    alignContent: 'center',
    alignItems: 'center',
    gap: theme.space.sm,
    // Wrapped at the largest text, the row stays clear of the phone's clock.
    paddingVertical: theme.space.sm,
    paddingHorizontal: theme.space.sm,
    borderRadius: theme.radius.md,
  },
  beside: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: theme.space.sm },
  week: { flexDirection: 'row', gap: theme.space.xs },
  dayDot: { width: 8, height: 8, borderRadius: theme.radius.pill, borderWidth: 2 },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.xs,
    paddingVertical: theme.space.xs,
    paddingHorizontal: theme.space.sm,
    borderRadius: theme.radius.sm,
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
  words: { flexShrink: 1 },
}));
