import { BottomTabBarHeightContext } from 'expo-router/js-tabs';
import { use } from 'react';

/**
 * How much of a screen's bottom Android's floating tab bar covers, its margins and the system's
 * inset included (ADR 0137). 0 outside the tabs, and on iPhone, whose native bar insets its content.
 */
export const useTabBarHeight = () => use(BottomTabBarHeightContext) ?? 0;
