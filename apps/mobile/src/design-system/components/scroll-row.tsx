import { useState, type PropsWithChildren } from 'react';
import { View } from 'react-native';
import Animated, {
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { StyleSheet } from 'react-native-unistyles';

export interface ScrollRowProps {
  /** On a category paper, the indicator is drawn in the paper's ink (DS-03 8.5). */
  ink?: string;
  /** Known ahead, as for a formula; measured when left out. */
  contentWidth?: number;
}

/**
 * Content wider than its place scrolls sideways, with an indicator that stays while there is
 * more to see, so nothing that decides the answer is hidden without a cue.
 */
export function ScrollRow({ ink, contentWidth, children }: PropsWithChildren<ScrollRowProps>) {
  const [viewport, setViewport] = useState(0);
  const [measured, setMeasured] = useState(0);
  const content = contentWidth ?? measured;
  const offset = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((event) => {
    offset.set(event.contentOffset.x);
  });
  const share = viewport > 0 && content > viewport ? viewport / content : 1;
  return (
    <View style={styles.row}>
      <Animated.ScrollView
        testID="scroll-row"
        horizontal
        // A keyboard stop, so the arrow keys can scroll it (A11Y-11, DS-03 8.5).
        focusable={share < 1}
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        onLayout={({ nativeEvent }) => {
          setViewport(nativeEvent.layout.width);
        }}
        onContentSizeChange={(width) => {
          setMeasured(width);
        }}
      >
        {children}
      </Animated.ScrollView>
      {share < 1 && <Indicator ink={ink} share={share} offset={offset} />}
    </View>
  );
}

// Its own component, so it takes the current theme when it appears.
function Indicator({
  ink,
  share,
  offset,
}: {
  ink?: string;
  share: number;
  offset: SharedValue<number>;
}) {
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: offset.get() * share }] }));
  return (
    <View testID="scroll-indicator" style={styles.track(ink)}>
      <Animated.View style={[styles.thumb(ink, share), thumb]} />
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  row: { gap: theme.space.xs },
  // On a paper: an outlined track and a solid thumb, told apart by shape. Elsewhere: track and brand.
  track: (ink?: string) => ({
    height: ink ? theme.size.progressBar + 4 : theme.size.progressBar,
    borderRadius: theme.radius.pill,
    ...(ink
      ? { borderWidth: 2, borderColor: ink }
      : {
          backgroundColor: theme.colors.track,
          ...(theme.highContrast && { borderWidth: 2, borderColor: theme.colors.borderStrong }),
        }),
  }),
  thumb: (ink: string | undefined, share: number) => ({
    width: `${String(share * 100)}%`,
    height: '100%',
    borderRadius: theme.radius.pill,
    backgroundColor: ink ?? theme.colors.brand,
  }),
}));
