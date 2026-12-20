import { themeNames } from '@repo/design-tokens';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { ScrollView, View } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { Button, Text } from '../../design-system/components';
import { storage } from '../../lib/storage';
import { answerFieldEntry, keyHintEntry, orderingRowEntry } from './entries/answers';
import { buttonEntry } from './entries/button';
import { appHeaderEntry, tabBarEntry } from './entries/chrome';
import { answerPictureEntry, blocksEntry, pictureEntry, readMoreEntry } from './entries/content';
import {
  dailyCardEntry,
  resultSummaryEntry,
  statusTagEntry,
  streakFlameEntry,
} from './entries/daily';
import { partsEntry } from './entries/parts';
import {
  answerButtonEntry,
  codeEntry,
  explanationPanelEntry,
  questionViewEntry,
  verdictEntry,
} from './entries/question';
import { skeletonEntry } from './entries/skeleton';
import { emptyStateEntry, errorStateEntry } from './entries/states';
import { offlineBannerEntry, toastEntry } from './entries/toast';
import { progressSegmentsEntry, timerBarEntry, timerRingEntry } from './entries/timer';
import { avatarEntry, goalRingEntry, moduleCardEntry } from './entries/today';
import type { GalleryEntry } from './entry';

/** Every component of spec §12.9 that is built, by the name in its address. */
export const entries: Record<string, GalleryEntry> = {
  button: buttonEntry,
  skeleton: skeletonEntry,
  'empty-state': emptyStateEntry,
  'error-state': errorStateEntry,
  toast: toastEntry,
  'offline-banner': offlineBannerEntry,
  parts: partsEntry,
  'question-view': questionViewEntry,
  code: codeEntry,
  'answer-button': answerButtonEntry,
  'explanation-panel': explanationPanelEntry,
  verdict: verdictEntry,
  'daily-card': dailyCardEntry,
  'result-summary': resultSummaryEntry,
  'streak-flame': streakFlameEntry,
  'status-tag': statusTagEntry,
  blocks: blocksEntry,
  picture: pictureEntry,
  'answer-picture': answerPictureEntry,
  'read-more': readMoreEntry,
  'ordering-row': orderingRowEntry,
  'answer-field': answerFieldEntry,
  'key-hint': keyHintEntry,
  'timer-ring': timerRingEntry,
  'timer-bar': timerBarEntry,
  'progress-segments': progressSegmentsEntry,
  avatar: avatarEntry,
  'module-card': moduleCardEntry,
  'goal-ring': goalRingEntry,
  'app-header': appHeaderEntry,
  'tab-bar': tabBarEntry,
};

// Found in no production export: the README's gallery section says how to search for it.
export const galleryMarker = 'octoday-gallery-workbench';

/** The list of components, and the theme they are drawn in. */
export function GalleryIndex() {
  const router = useRouter();
  return (
    <ScrollView
      testID={galleryMarker}
      contentInsetAdjustmentBehavior="automatic"
      style={styles.root}
      contentContainerStyle={styles.content}
    >
      <View style={styles.themes}>
        {themeNames.map((name) => (
          <Button
            key={name}
            size="S"
            variant="secondary"
            label={name}
            onPress={() => {
              storage.set('theme', name);
            }}
          />
        ))}
      </View>
      {Object.keys(entries).map((name) => (
        <Button
          key={name}
          variant="tertiary"
          align="start"
          label={name}
          onPress={() => {
            router.push(`/dev/gallery/${name}`);
          }}
        />
      ))}
    </ScrollView>
  );
}

/**
 * One component, every state, stacked under its label. `?theme=` picks the theme, and `?from=`
 * and `?count=` pick the states, so a script can photograph a tall page without scrolling.
 */
export function GalleryPage() {
  const params = useLocalSearchParams<{
    component: string;
    theme?: string;
    from?: string;
    count?: string;
  }>();
  const { theme } = useUnistyles();
  useEffect(() => {
    if (params.theme) storage.set('theme', params.theme);
  }, [params.theme]);

  const from = Number(params.from ?? 0);
  const states = Object.entries(entries[params.component] ?? {}).slice(
    from,
    params.count ? from + Number(params.count) : undefined,
  );
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={styles.root}
      contentContainerStyle={styles.content}
    >
      {states.map(([label, render]) => (
        <View key={label} style={styles.panel}>
          <Text variant="caption" chrome color={theme.colors.textSecondary}>
            {label}
          </Text>
          {render()}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create((theme) => ({
  root: { flex: 1, backgroundColor: theme.colors.bg },
  content: { gap: theme.space.xl, padding: theme.space.gutterPhone },
  themes: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.size.targetGap },
  panel: { gap: theme.space.sm },
}));
