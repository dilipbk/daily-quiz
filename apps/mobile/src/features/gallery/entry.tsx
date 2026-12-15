import type { PropsWithChildren, ReactNode } from 'react';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { useLargeText } from '../../design-system/use-large-text';

/** One component's panels: a label for each drawn state, and how to render it. */
export type GalleryEntry = Record<string, () => ReactNode>;

export const noop = () => undefined;

/** Room for a part that fills its screen or is pinned to an edge of it. */
export function Frame({ tall, children }: PropsWithChildren<{ tall?: boolean }>) {
  const large = useLargeText();
  return <View style={[styles.frame, (tall === true || large) && styles.tall]}>{children}</View>;
}

const styles = StyleSheet.create((theme) => ({
  frame: { minHeight: theme.size.avatarXl * 2, backgroundColor: theme.colors.bg },
  tall: { height: theme.space.contentMax },
}));
