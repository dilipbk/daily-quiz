import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Animated, { FadeIn, useReducedMotion, ZoomIn } from 'react-native-reanimated';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { Text } from '../../design-system/components';
import { useLanding } from '../../lib/a11y/use-landing';
import { domainOf, type Category } from '../../lib/domains';

/**
 * The 3-2-1 over the first question, so the clock never starts on a question the player has not
 * seen (DS-04 7.5). Only its first number is said, so the 2 and the 1 never talk over the question.
 */
interface IntroProps {
  title: string;
  count: number;
  at: number;
  domain: string;
}

export function Intro({ title, count, at, domain }: IntroProps) {
  const { t } = useTranslation();
  const reduced = useReducedMotion();
  const { theme } = useUnistyles();
  const { category } = domainOf(domain);
  const headingRef = useLanding('intro');
  const entering = reduced
    ? FadeIn.duration(theme.motion.fast.ms)
    : ZoomIn.springify().withInitialValues({ scale: 1.2 });
  return (
    <View style={styles.cover}>
      <Text
        ref={headingRef}
        variant="title1"
        accessibilityRole="header"
        accessibilityLabel={t('a11y.session.intro', { title, count })}
      >
        {title}
      </Text>
      <Text variant="body">{t('session.intro.lead', { count })}</Text>
      <Animated.View
        key={at}
        entering={entering}
        accessible
        accessibilityRole="timer"
        accessibilityLabel={t('session.intro.timer', { count: at })}
        style={styles.paper(category)}
      >
        <Text variant="countdown" color={theme.category[category].onFill}>
          {at}
        </Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  cover: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.space.sm,
    padding: theme.space.lg,
  },
  paper: (category: Category) => ({
    ...theme.cutPaper.hero,
    marginTop: theme.space.md,
    // DS-04 7.5's paper.
    width: 176,
    height: 176,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.category[category].fill,
  }),
}));
