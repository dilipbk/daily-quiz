import type { NativeStackHeaderProps, NativeStackNavigationOptions } from 'expo-router';
import { BottomTabBarHeightCallbackContext, type BottomTabBarProps } from 'expo-router/js-tabs';
import { useNavigation } from 'expo-router';
import { use, useEffect, useEffectEvent, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  BackHandler,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Platform,
  View,
} from 'react-native';
import { KeyboardEvents } from 'react-native-keyboard-controller';
import { StyleSheet } from 'react-native-unistyles';

import { AppHeader, TabBar, type TabBarProps, type TabItem } from '../../design-system/components';
import { useLargeText } from '../../design-system/use-large-text';
import { haptics } from '../../lib/haptics';

/**
 * Android draws the app's own header from the stack's standard options (ADR 0133, 0134); iPhone's
 * native header reads the same options.
 */
export const stackScreenOptions: NativeStackNavigationOptions =
  Platform.OS === 'android' ? { header: (props) => <StackHeader {...props} /> } : {};

type SearchBarEvent = Parameters<
  NonNullable<NonNullable<NativeStackNavigationOptions['headerSearchBarOptions']>['onChangeText']>
>[0];
// Android's field speaks the native search bar's callbacks, so Explore has one API; only the text
// means anything off iPhone.
const searchEvent = (text: string) =>
  ({ nativeEvent: { text, target: 0, eventCount: 0 } }) as SearchBarEvent;

/** The app's header for a native stack screen; Today adds its date under the title. */
export function StackHeader({
  options,
  back,
  navigation,
  route,
  subtitle,
}: NativeStackHeaderProps & { subtitle?: string }) {
  const [searching, setSearching] = useState(false);
  const bar = options.headerSearchBarOptions;
  const right = options.headerRight?.({ canGoBack: !!back });
  const title = options.title ?? route.name;
  const closeSearch = () => {
    setSearching(false);
    bar?.onCancelButtonPress?.(searchEvent(''));
  };
  const onBackPress = useEffectEvent(() => {
    closeSearch();
    return true;
  });
  // Tabs keep a hidden tab's header mounted: only the shown one may take Back.
  const [focused, setFocused] = useState(true);
  useEffect(() => {
    const off = [
      navigation.addListener('focus', () => {
        setFocused(true);
      }),
      navigation.addListener('blur', () => {
        setFocused(false);
      }),
    ];
    return () => {
      for (const unsubscribe of off) unsubscribe();
    };
  }, [navigation]);
  useEffect(() => {
    if (!searching || !focused) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => {
      subscription.remove();
    };
  }, [searching, focused]);
  return (
    <AppHeader
      title={title}
      subtitle={subtitle}
      onBack={
        back
          ? () => {
              navigation.goBack();
            }
          : undefined
      }
      actions={right}
      scrolled={options.headerShadowVisible}
      search={
        bar && {
          placeholder: bar.placeholder ?? '',
          active: searching,
          onOpen: () => {
            setSearching(true);
            bar.onFocus?.(searchEvent(''));
          },
          onClose: closeSearch,
          onChangeText: (text) => bar.onChangeText?.(searchEvent(text)),
        }
      }
    />
  );
}

/** Shows the header's divider once the content scrolls under it: one render per crossing of 0. */
export function useHeaderDivider() {
  const navigation = useNavigation();
  const scrolled = useRef(false);
  if (Platform.OS !== 'android') return undefined;
  return ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    const now = nativeEvent.contentOffset.y > 0;
    if (now === scrolled.current) return;
    scrolled.current = now;
    navigation.setOptions({ headerShadowVisible: now });
  };
}

function useKeyboardShown() {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const subscriptions = [
      KeyboardEvents.addListener('keyboardWillShow', () => {
        setShown(true);
      }),
      KeyboardEvents.addListener('keyboardDidHide', () => {
        setShown(false);
      }),
    ];
    return () => {
      for (const subscription of subscriptions) subscription.remove();
    };
  }, []);
  return shown;
}

export type TabRoute = '(today)' | '(explore)' | '(compete)' | '(profile)';
/** Each tab's icon and badge: a tab without one fails the typecheck. */
export type TabMarks = Record<TabRoute, Omit<TabItem, 'key' | 'label' | 'spoken'>>;

/**
 * Android's tabs drawn by the app's bar. It floats over the screens and tells them its height
 * (ADR 0137), and hides while the keyboard is up (DS-13 decision 7).
 */
export function AndroidTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  marks,
  over,
}: BottomTabBarProps & { marks: TabMarks } & Pick<TabBarProps, 'over'>) {
  const { t } = useTranslation();
  const keyboard = useKeyboardShown();
  const setHeight = use(BottomTabBarHeightCallbackContext);
  const large = useLargeText();
  if (keyboard) return null;
  const count = state.routes.length;
  const tabs = state.routes.map((route, index): TabItem => {
    const label = descriptors[route.key]?.options.title ?? route.name;
    // Android's tab role gives no position, so the label carries it (DS-13 §7).
    const spoken = t('tabs.position', { label, position: index + 1, count });
    return { key: route.key, label, spoken, ...marks[route.name as TabRoute] };
  });
  return (
    <View
      testID="tab-bar"
      pointerEvents="box-none"
      onLayout={({ nativeEvent }) => setHeight?.(nativeEvent.layout.height)}
      style={[styles.place, large && styles.wide]}
    >
      <TabBar
        tabs={tabs}
        selected={state.index}
        over={over}
        onSelect={(index) => {
          const key = state.routes[index]?.key;
          if (!key) return;
          const focused = index === state.index;
          // As the default bar: the stack under a selected tab pops to its root on this event.
          const event = emitter.emit({ type: 'tabPress', target: key, canPreventDefault: true });
          if (focused || event.defaultPrevented) return;
          haptics.selection();
          navigateToTab(key);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create((theme, rt) => ({
  place: {
    position: 'absolute',
    start: 0,
    end: 0,
    bottom: 0,
    paddingHorizontal: theme.space.lg,
    // Above the gesture handle or the three buttons.
    paddingBottom: theme.space.lg + rt.insets.bottom,
  },
  wide: { paddingHorizontal: theme.space.sm },
}));
