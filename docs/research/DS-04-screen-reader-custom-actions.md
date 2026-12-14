# DS-04: screen reader custom actions for the ordering question

Read 2026-12-13.

**Answer.** The API is right on both platforms: `accessibilityActions` plus `onAccessibilityAction`. Give every action a `label`; on iOS an action without one is dropped. Both screen readers list custom actions in their own menu. VoiceOver says "Actions available" after the label, which Apple's WWDC19 session shows. No primary source gives the exact TalkBack hint wording, so the board's "Actions available" for TalkBack is unverified. The board's centred dialog titled with the row label is not backed by any primary source.

## Facts
- RN custom actions need two things: a list in `accessibilityActions` and an `onAccessibilityAction` handler. The event carries `event.nativeEvent.actionName`. The example uses `accessible={true}` on the `View`. https://reactnative.dev/docs/accessibility
- `label` is required for custom actions; it is optional only for standard ones. Same page.
- `accessible` maps to Android `focusable` and iOS `isAccessibilityElement`. Touchables are accessible by default. A plain `View` must set it. Same page.
- iOS: RN builds one `UIAccessibilityCustomAction` per action that has a `label`, named with that label. No label, no action. https://github.com/facebook/react-native/blob/main/packages/react-native/React/Views/RCTView.m
- Android: RN adds one `AccessibilityActionCompat(id, label)` per action to the node info, and an empty string stands in for a missing label. https://github.com/facebook/react-native/blob/main/packages/react-native/ReactAndroid/src/main/java/com/facebook/react/uimanager/ReactAccessibilityDelegate.kt
- Both native sides read the current list when the screen reader asks (`accessibilityCustomActions` on iOS, `onInitializeAccessibilityNodeInfo` on Android). So a per-row list that changes between renders is read afresh. The docs page does not say this in words.
- TalkBack menu gestures: three-finger tap where multi-finger gestures exist (TalkBack 9.1 and up, "updated Android R"), or swipe down then right in one motion; swipe up then right is also listed. https://support.google.com/accessibility/android/answer/6151827 and https://support.google.com/accessibility/android/answer/6006598
- TalkBack gesture help lists "Show custom actions" as a gesture you can assign. It does not describe an "Actions" reading control or an "Actions available" hint. Same pages.
- Android developer docs: TalkBack "highlights the component, and hints that there are more actions available in its menu"; a figure is captioned "Visualization of TalkBack action menu". https://developer.android.com/develop/ui/compose/accessibility/semantics
- VoiceOver: after the cell content, it says "Actions available toggle favorite, increase rating." The user swipes up or down with one finger to choose an action, then double-taps. https://developer.apple.com/videos/play/wwdc2019/250/
- The Apple VoiceOver gesture guide describes the rotor in general (two-finger rotation, swipe up/down, double tap) but not an "Actions" rotor item. https://support.apple.com/guide/iphone/learn-voiceover-gestures-iph3e2e2281/ios

## Claims on the board
1. CONFIRMED. `accessibilityActions` {name, label} plus `onAccessibilityAction` is the documented API. Caveat: set `accessible` on the row if it is not a touchable, and give every action a `label` (iOS drops it otherwise).
2. PARTLY CONFIRMED. VoiceOver: swipe up/down to pick, double-tap to perform (WWDC19). The "Actions rotor" name is not stated in a primary source read here. TalkBack: the actions are in its own menu (Android docs). Opening gestures are three-finger tap or swipe down then right (TalkBack help). The help page does not name the menu item "Actions". Version floor: three-finger tap from TalkBack 9.1; the version where custom actions first appeared is not stated in a primary source.
3. VoiceOver: "Actions available" (WWDC19). TalkBack: not stated in a primary source; Android docs say only that it "hints that there are more actions available in its menu". Do not quote TalkBack wording on the board as verbatim.
4. UNVERIFIED. The Android docs figure exists but its look was not read as text. Draw it as a stand-in and label it as such.
5. CONFIRMED in practice, not in prose. The docs call it a plain property. The native code reads the list on demand, so the first row can list only "Move down", the last only "Move up", and an empty array after submit removes the actions. Worth one device test with each screen reader.

## Not confirmed
- Did not see the TalkBack menu on a device or the image in the Android docs.
- Fetches were summarised by a tool, not read verbatim. The Apple UIAccessibilityCustomAction page returned no body text.
- Whether the RN `accessibilityActions` prop updates natively on re-render was inferred from source, not run.
