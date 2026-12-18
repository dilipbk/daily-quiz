import type { PropsWithChildren } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, View } from 'react-native';
import {
  GestureDetector,
  GestureHandlerRootView,
  usePanGesture,
  usePinchGesture,
  useSimultaneousGestures,
  useTapGesture,
} from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { Button } from './button';

const maxScale = 4;
const doubleTapScale = 2.5;

export interface ZoomViewProps {
  /** What the picture or formula shows, for the screen reader. */
  label: string;
  onClose: () => void;
}

/**
 * A picture or a formula on its own, to pinch, pan and double-tap (§11.3). Mount it to open it,
 * so each opening starts at fit. Back and Close leave it.
 */
export function ZoomView({ label, onClose, children }: PropsWithChildren<ZoomViewProps>) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const savedX = useSharedValue(0);
  const savedY = useSharedValue(0);
  const { damping, stiffness } = theme.motion.gentle;

  const settle = (to: number) => {
    'worklet';
    const move = (value: number) =>
      reduceMotion ? value : withSpring(value, { damping, stiffness });
    scale.set(move(to));
    savedScale.set(to);
    if (to === 1) {
      x.set(move(0));
      y.set(move(0));
      savedX.set(0);
      savedY.set(0);
    }
  };
  const pinch = usePinchGesture({
    onUpdate: (event) => {
      scale.set(Math.min(Math.max(savedScale.get() * event.scale, 1), maxScale));
    },
    onDeactivate: () => {
      settle(scale.get());
    },
  });
  const pan = usePanGesture({
    onUpdate: (event) => {
      if (scale.get() === 1) return;
      x.set(savedX.get() + event.translationX);
      y.set(savedY.get() + event.translationY);
    },
    onDeactivate: () => {
      savedX.set(x.get());
      savedY.set(y.get());
    },
  });
  const doubleTap = useTapGesture({
    numberOfTaps: 2,
    onActivate: () => {
      settle(scale.get() > 1 ? 1 : doubleTapScale);
    },
  });
  const gestures = useSimultaneousGestures(pinch, pan, doubleTap);
  const zoomed = useAnimatedStyle(() => ({
    transform: [{ translateX: x.get() }, { translateY: y.get() }, { scale: scale.get() }],
  }));

  return (
    <Modal visible animationType={reduceMotion ? 'none' : 'fade'} onRequestClose={onClose}>
      <GestureHandlerRootView testID="zoom-view" style={styles.screen}>
        <View style={styles.bar}>
          <Button label={t('zoom.close')} variant="tertiary" icon="x" iconOnly onPress={onClose} />
        </View>
        <GestureDetector gesture={gestures}>
          <View style={styles.stage}>
            <Animated.View
              accessible
              accessibilityRole="image"
              accessibilityLabel={label}
              style={zoomed}
            >
              {children}
            </Animated.View>
          </View>
        </GestureDetector>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create((theme, rt) => ({
  screen: { flex: 1, backgroundColor: theme.colors.bg },
  bar: {
    alignItems: 'flex-end',
    paddingTop: rt.insets.top + theme.space.sm,
    paddingHorizontal: theme.space.gutterPhone,
  },
  stage: {
    flex: 1,
    justifyContent: 'center',
    padding: theme.space.gutterPhone,
    paddingBottom: rt.insets.bottom + theme.space.lg,
    overflow: 'hidden',
  },
}));
