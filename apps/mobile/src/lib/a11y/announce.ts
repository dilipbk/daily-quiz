import { AccessibilityInfo } from 'react-native';

/** Says a message through the screen reader without moving focus. */
export function announce(message: string) {
  AccessibilityInfo.announceForAccessibility(message);
}

/** Says a message after what is being said, such as the element that just took the focus. */
export function announceNext(message: string) {
  AccessibilityInfo.announceForAccessibilityWithOptions(message, { queue: true });
}
