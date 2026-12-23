import { primitiveColor, type TodayColors } from '@repo/design-tokens';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { fade, press } from '../motion';
import { useLargeText } from '../use-large-text';
import { Icon, type IconName } from './icon';
import type { TappablePreview } from './tappable';
import { Text } from './text';

export interface TabItem {
  key: string;
  label: string;
  /** What the screen reader says for the tab, when it isn't the label alone. */
  spoken?: string;
  icon: IconName;
  /** What the badge shows: "1" to "9", or "9+". */
  badge?: string;
  /** What the screen reader says after the label. */
  badgeLabel?: string;
}

export interface TabBarProps {
  tabs: readonly TabItem[];
  selected: number;
  onSelect: (index: number) => void;
  /** Today's colours: the bar lets its seabed through (ADR 0137). Without them it is solid. */
  over?: Pick<TodayColors, 'onSea' | 'tabBar' | 'tabBarSelected'>;
  /** Gallery only: holds one tab in a state. */
  preview?: { index: number; state: TappablePreview };
}

/**
 * Android's tab bar (DS-13 §4, ADR 0137): a floating pill, the selected tab a piece of cut ink
 * paper. Its caller places it over the screen.
 */
export function TabBar({ tabs, selected, onSelect, over, preview }: TabBarProps) {
  const { colors } = useUnistyles().theme;
  return (
    <View
      accessibilityRole="tablist"
      style={[
        styles.bar,
        // Not in the stylesheet: Unistyles would put the solid colour back when the theme changes.
        {
          backgroundColor: over?.tabBar ?? colors.surfaceRaised,
          outlineColor: over?.onSea ?? colors.border,
        },
      ]}
    >
      {tabs.map((tab, index) => (
        <Tab
          key={tab.key}
          tab={tab}
          selected={index === selected}
          over={over}
          onPress={() => {
            onSelect(index);
          }}
          preview={preview?.index === index ? preview.state : undefined}
        />
      ))}
    </View>
  );
}

function Tab({
  tab,
  selected,
  onPress,
  over,
  preview,
}: {
  tab: TabItem;
  selected: boolean;
  onPress: () => void;
  over: TabBarProps['over'];
  preview?: TappablePreview;
}) {
  const { colors, highContrast } = useUnistyles().theme;
  const large = useLargeText();
  const reduceMotion = useReducedMotion();
  const [held, setHeld] = useState(false);
  const [hasFocus, setHasFocus] = useState(false);
  const pressed = (held || preview === 'pressed') && !selected;
  const focused = hasFocus || preview === 'focused';
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={tab.spoken ?? tab.label}
      accessibilityState={{ selected }}
      accessibilityValue={tab.badgeLabel ? { text: tab.badgeLabel } : undefined}
      onPress={onPress}
      onPressIn={() => {
        setHeld(true);
      }}
      onPressOut={() => {
        setHeld(false);
      }}
      onFocus={() => {
        setHasFocus(true);
      }}
      onBlur={() => {
        setHasFocus(false);
      }}
      style={[
        styles.tab,
        over && (selected || pressed) && { backgroundColor: over.tabBarSelected },
        focused && styles.focused,
        focused && { outlineColor: over?.onSea ?? colors.brand },
      ]}
    >
      {over && highContrast && (selected || pressed) && (
        <View style={[styles.ring, { borderColor: over.onSea }]} />
      )}
      <Animated.View
        style={[
          styles.content,
          large && highContrast && styles.aboveRing,
          press,
          { transform: [{ scale: pressed && !reduceMotion ? 0.98 : 1 }] },
        ]}
      >
        <View style={styles.shape}>
          {!over && (
            <Animated.View
              style={[
                styles.ink,
                fade,
                {
                  opacity: selected ? 1 : 0,
                  transform: [{ scale: selected || reduceMotion ? 1 : 0.9 }],
                },
              ]}
            />
          )}
          {pressed && !over && <View style={styles.veil} />}
          <Icon
            name={tab.icon}
            size={24}
            strokeWidth={selected ? 2.2 : 1.9}
            color={
              over?.onSea ??
              (selected
                ? colors.brandContrast
                : pressed
                  ? colors.textPrimary
                  : colors.textSecondary)
            }
          />
          {tab.badge && (
            <View style={[styles.badge, over && styles.badgeOver]}>
              <Text
                variant="caption"
                weight={700}
                chrome
                color={over ? primitiveColor('neutral.0') : colors.brandContrast}
                style={styles.figures}
              >
                {tab.badge}
              </Text>
            </View>
          )}
        </View>
        <Text
          variant="caption"
          weight={selected ? 700 : 600}
          chrome
          color={over?.onSea ?? (selected ? colors.textPrimary : colors.textSecondary)}
          style={styles.label}
        >
          {tab.label}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create((theme) => ({
  bar: {
    flexDirection: 'row',
    gap: theme.space.sm,
    padding: theme.space.xs,
    borderRadius: theme.radius.pill,
    boxShadow: theme.shadow.float,
    outlineWidth: theme.highContrast ? 2 : 0,
    outlineStyle: 'solid',
  },
  tab: { flex: 1, minHeight: 56, justifyContent: 'center', borderRadius: theme.radius.pill },
  focused: { outlineWidth: 2, outlineStyle: 'solid' },
  ring: { ...StyleSheet.absoluteFillObject, borderRadius: theme.radius.pill, borderWidth: 2 },
  content: { alignItems: 'center', paddingVertical: theme.space.xs },
  aboveRing: { paddingBottom: theme.space.sm },
  shape: { width: 56, height: 32, alignItems: 'center', justifyContent: 'center' },
  ink: {
    ...StyleSheet.absoluteFillObject,
    ...theme.cutPaper.band,
    backgroundColor: theme.colors.brand,
  },
  veil: {
    ...StyleSheet.absoluteFillObject,
    ...theme.cutPaper.band,
    backgroundColor: theme.colors.textPrimary,
    opacity: 0.12,
  },
  badge: {
    position: 'absolute',
    top: -4,
    left: 38,
    minWidth: 20,
    minHeight: 20,
    paddingHorizontal: theme.space.xs,
    borderRadius: theme.radius.pill,
    borderWidth: 2,
    borderColor: theme.colors.surfaceRaised,
    backgroundColor: theme.colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeOver: { borderColor: 'transparent', backgroundColor: primitiveColor('red.600') },
  figures: { fontVariant: ['tabular-nums'] },
  // Half the gap between tabs on each side, so "Compete" keeps to one line at the largest text.
  // Stretched: at its own width Android can round it down and break "Today" in two.
  label: { alignSelf: 'stretch', textAlign: 'center', marginHorizontal: -theme.space.xs },
}));
