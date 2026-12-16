import { AccessibilityInfo, type HostInstance, Platform } from 'react-native';

/** Moves the screen reader to an element, which it then reads. */
export function focusOn(element: HostInstance | null) {
  // react-native-web has no such event.
  if (element && Platform.OS !== 'web') AccessibilityInfo.sendAccessibilityEvent(element, 'focus');
}
