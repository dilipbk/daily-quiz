import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { useLanding } from '../../lib/a11y/use-landing';
import { fade } from '../motion';
import { useLargeText } from '../use-large-text';
import { HeaderButton } from './header-button';
import { Icon } from './icon';
import { Tappable, type TappablePreview } from './tappable';
import { Text } from './text';

export interface HeaderSearch {
  placeholder: string;
  active: boolean;
  onOpen: () => void;
  onClose: () => void;
  onChangeText: (text: string) => void;
}

export interface AppHeaderProps {
  title: string;
  /** A line under the title: Today's date. */
  subtitle?: string;
  /** Pushed screens go back; tab roots have no Back. */
  onBack?: () => void;
  /** At most two header buttons (DS-13 §3). */
  actions?: ReactNode;
  /** The content has scrolled under the header: the divider shows. */
  scrolled?: boolean;
  search?: HeaderSearch;
  /** Gallery only: holds Back or the search button in a state. */
  preview?: { target: 'back' | 'search'; state: TappablePreview };
}

/** Android's header (DS-13 §3, ADR 0133): one bar on the page's ground, never a large title. */
export function AppHeader({
  title,
  subtitle,
  onBack,
  actions,
  scrolled,
  search,
  preview,
}: AppHeaderProps) {
  const { t } = useTranslation();
  const { top } = useSafeAreaInsets();
  const { theme } = useUnistyles();
  const largeText = useLargeText();
  // After a push the screen reader starts on the new title (DS-13 §3, Focus).
  const titleRef = useLanding(onBack ? title : undefined);
  const searching = search?.active === true;
  const close = searching ? search.onClose : onBack;
  const held = (target: 'back' | 'search') =>
    preview?.target === target ? preview.state : undefined;

  return (
    <View style={[styles.header, { paddingTop: top }]}>
      <View style={[styles.bar(!!close), largeText && styles.wrapped]}>
        <View style={styles.row}>
          {close && (
            <HeaderButton
              icon="back"
              label={t('header.back')}
              onPress={close}
              preview={held('back')}
            />
          )}
          {searching ? (
            <TextInput
              autoFocus
              accessibilityLabel={search.placeholder}
              placeholder={search.placeholder}
              placeholderTextColor={theme.colors.textSecondary}
              returnKeyType="search"
              maxFontSizeMultiplier={1.6}
              onChangeText={search.onChangeText}
              style={styles.field}
            />
          ) : (
            <View style={styles.titles}>
              <Text
                ref={titleRef}
                accessibilityRole="header"
                variant={onBack ? 'title3' : 'title2'}
                weight={800}
                chrome
              >
                {title}
              </Text>
              {subtitle && (
                <Text variant="footnote" weight={500} chrome color={theme.colors.textSecondary}>
                  {subtitle}
                </Text>
              )}
            </View>
          )}
        </View>
        {!searching && actions && <View style={styles.actions}>{actions}</View>}
      </View>
      {search && !searching && (
        <Tappable
          label={search.placeholder}
          onPress={search.onOpen}
          ink={theme.colors.textPrimary}
          preview={held('search')}
          style={styles.searchButton}
        >
          <Icon name="search" color={theme.colors.textSecondary} strokeWidth={2} />
          <Text variant="callout" chrome color={theme.colors.textSecondary}>
            {search.placeholder}
          </Text>
        </Tappable>
      )}
      <Animated.View
        style={[styles.divider, fade, { opacity: scrolled || theme.highContrast ? 1 : 0 }]}
      />
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  header: { backgroundColor: theme.colors.bg },
  bar: (back: boolean) => ({
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.sm,
    paddingVertical: theme.space.xs,
    paddingLeft: back ? theme.space.xs : theme.space.lg,
    paddingRight: theme.space.sm,
  }),
  // At the largest text the buttons take a second line, at the end (DS-13 1.3d).
  wrapped: { flexDirection: 'column', alignItems: 'stretch' },
  // An auto basis, not `flex: 1`: a 0 basis collapses the titles to no height once the bar
  // wraps; it shrinks so the buttons keep their room on one line.
  row: { flexGrow: 1, flexShrink: 1, flexDirection: 'row', alignItems: 'center' },
  titles: { flex: 1, paddingVertical: theme.space.xs },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: theme.size.targetGap,
  },
  field: {
    ...theme.type.body,
    flex: 1,
    minHeight: theme.size.targetAndroid,
    color: theme.colors.textPrimary,
  },
  searchButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.sm,
    minHeight: theme.size.targetAndroid,
    marginHorizontal: theme.space.lg,
    marginBottom: theme.space.sm,
    paddingHorizontal: theme.space.lg,
    borderRadius: theme.radius.pill,
    borderWidth: theme.highContrast ? 2 : 1,
    borderColor: theme.colors.borderStrong,
    backgroundColor: theme.colors.surfaceSunken,
  },
  divider: {
    height: theme.highContrast ? 2 : 1,
    backgroundColor: theme.colors.border,
  },
}));
