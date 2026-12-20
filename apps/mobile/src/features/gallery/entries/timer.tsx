import { View } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';
import { StyleSheet } from 'react-native-unistyles';

import {
  ProgressSegments,
  TimerBar,
  TimerRing,
  type TimerRingProps,
} from '../../../design-system/components';
import type { GalleryEntry } from '../entry';

// A frozen frame of a 20 s question. Untimed draws nothing, so it has no panel.
function Frozen({
  ms,
  limitMs = 20_000,
  bar,
  ...props
}: { ms: number; limitMs?: number; bar?: boolean } & Partial<TimerRingProps>) {
  const remaining = useSharedValue(ms);
  return bar ? (
    <TimerBar remaining={remaining} limitMs={limitMs} {...props} />
  ) : (
    <View style={styles.ring}>
      <TimerRing remaining={remaining} limitMs={limitMs} {...props} />
    </View>
  );
}

export const timerRingEntry: GalleryEntry = {
  running: () => <Frozen ms={12_000} />,
  warning: () => <Frozen ms={3500} />,
  paused: () => <Frozen ms={9000} paused />,
  'extended, ×1.5': () => <Frozen ms={21_000} limitMs={30_000} factor={1.5} />,
};

export const timerBarEntry: GalleryEntry = {
  running: () => <Frozen bar ms={12_000} />,
  warning: () => <Frozen bar ms={3500} />,
  paused: () => <Frozen bar ms={9000} paused />,
};

const mixed = ['correct', 'incorrect', 'correct', 'correct', 'incorrect', 'correct'] as const;

export const progressSegmentsEntry: GalleryEntry = {
  '5 questions': () => <ProgressSegments total={5} marks={mixed.slice(0, 2)} domain="science" />,
  '8 questions': () => <ProgressSegments total={8} marks={mixed.slice(0, 5)} domain="history" />,
  '10 questions': () => <ProgressSegments total={10} marks={mixed} domain="sports" />,
};

const styles = StyleSheet.create({ ring: { alignItems: 'flex-end' } });
