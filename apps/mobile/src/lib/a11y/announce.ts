import { AccessibilityInfo } from 'react-native';

/** Says a message through the screen reader without moving focus. */
export function announce(message: string) {
  AccessibilityInfo.announceForAccessibility(message);
}
