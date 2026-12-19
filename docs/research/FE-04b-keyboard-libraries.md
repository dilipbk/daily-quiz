# FE-04b: keyboard and focus libraries for typed and ordering questions

Read 2026-12-19. Nothing installed; no device run. Facts marked "source read" come from the file itself (raw GitHub or the npm tarball listing); the rest from doc pages summarised by a fetch tool.

**Answer.**
1. Use `react-native-keyboard-controller` (1.22.7 on SDK 58). It needs a rebuild, no config plugin. Wrap the root in `KeyboardProvider`. For a pinned button over a scrolling area use its `KeyboardAvoidingView` with `behavior="padding"`. It is a safe no-op on web. Jest: a mock ships.
2. RN 0.88 has no usable key events. Use `expo-key-event` for a global listener on native and web. Skip `react-native-external-keyboard`.
3. No RN 0.88 prop reports focus on a ScrollView. Wrap the row in a focusable `Pressable` or use `react-native-external-keyboard`'s focus view only if the ring is a hard requirement. Both need a device test.
4. Custom actions are unchanged in 0.88; the DS-04 note holds. Only the announce details below are new.

## 1. react-native-keyboard-controller

- Expo SDK 58 bundles `1.22.7`; `npx expo install` picks it. Same value in `bundledNativeModules.json` on the `sdk-58` branch, which also lists react-native `0.88.2` (project pins 0.88.1), reanimated `4.7.1`, worklets `0.13.3`. https://docs.expo.dev/versions/v58.0.0/sdk/keyboard-controller/ and https://raw.githubusercontent.com/expo/expo/sdk-58/packages/expo/bundledNativeModules.json
- Newer on npm: `1.25.1` (2026-12-12). `1.22.7` was published 2026-10-12. Peers: `react: *`, `react-native: *`, `react-native-reanimated >=3.0.0`. Active (six releases in two months). https://registry.npmjs.org/react-native-keyboard-controller
- Expo docs page mentions no config plugin; install command only. The library docs say it autolinks, so rebuild iOS and Android (`expo run:ios`, `expo run:android`) after install. Not in the repo: an `app.plugin.js` (404 on `main`). https://kirillzyusko.github.io/react-native-keyboard-controller/docs/installation
- Expo page says "Included in Expo Go" (`inExpoGo: true`). The Expo keyboard-handling guide says the opposite (needs a development build). Irrelevant here: the project uses development builds. https://docs.expo.dev/guides/keyboard-handling/
- Setup: wrap the root component in `KeyboardProvider`. It preloads the keyboard at start; `preload={false}` stops a launch flicker. Same installation page.
- Components, from the library docs:
  - `KeyboardStickyView` moves only the wrapped view with the keyboard and "does not resize the container". Props `enabled`, `offset {closed, opened}`. A ScrollView above it keeps its size, so its last rows sit under the keyboard. https://kirillzyusko.github.io/react-native-keyboard-controller/docs/api/components/keyboard-sticky-view
  - `KeyboardAvoidingView` has the RN API with the same animation on both platforms. `behavior="padding"` moves the view up and pads the content; "suited to ScrollViews or flex layouts". `keyboardVerticalOffset` is usually the header height; `automaticOffset` finds it. https://kirillzyusko.github.io/react-native-keyboard-controller/docs/api/components/keyboard-avoiding-view
  - `KeyboardAwareScrollView` scrolls the focused input into view. It is for forms, not for pinning a button.
- Expo's guide has no pinned-button recipe. It recommends RN `KeyboardAvoidingView` with a `behavior` on both platforms, and `KeyboardAwareScrollView`/`KeyboardToolbar` from this library for forms. https://docs.expo.dev/guides/keyboard-handling/
- Known trap (iOS, New Architecture): since 1.21.7 the sticky view and the avoiding view animate with Reanimated. A React state update right before a keyboard event (for example in `TextInput` `onFocus`) can skip the animation. Fix: Reanimated feature flag `DISABLE_COMMIT_PAUSING_MECHANISM`. Both component pages above.
- Web: the source has `src/bindings.ts` (no-op stubs: `dismiss`, `setInputMode`, `KeyboardEvents.addListener` do nothing) and `src/bindings.native.ts` for iOS and Android. Metro and react-native-web pick `bindings.ts` on web. So the provider and components render; nothing moves. The docs say nothing about web. Source read: https://cdn.jsdelivr.net/npm/react-native-keyboard-controller@1.22.7/src/bindings.ts
- Jest: ships `react-native-keyboard-controller/jest` (`/jest/index.js` in the 1.22.7 package). It mocks hooks, `KeyboardController`, `KeyboardEvents`, `KeyboardProvider` as a string element, `KeyboardStickyView` and `KeyboardAvoidingView` as `View`, `KeyboardAwareScrollView` as `ScrollView`. Wire it in jest setup: `jest.mock('react-native-keyboard-controller', () => require('react-native-keyboard-controller/jest'));`. The import path comes from the folder listing and the `files` entry; the exact `jest.mock` line is the usual form and was not read in a docs page. https://raw.githubusercontent.com/kirillzyusko/react-native-keyboard-controller/main/jest/index.js
- The mock's `KeyboardAvoidingView` is a plain `View`, so tests cannot prove the button rises. That needs a simulator and an emulator.

## 2. Hardware key listener

**RN 0.88 core.** `onKeyDown`, `onKeyUp` and the `KeyEvent` type (`key`, `code`, modifiers) exist in `ViewPropTypes.js` on `0.88-stable`. But the native side is off: feature flag `enableKeyEvents` has `defaultValue: false`, `ossReleaseStage: 'none'` ("Enables key up/down/press events to be sent to JS"), and grep found no key-event code in `RCTViewComponentView.mm` or `ReactViewGroup.kt`. Treat as unavailable. The public View docs list none of these props. `keyDownEvents` is absent. https://raw.githubusercontent.com/facebook/react-native/0.88-stable/packages/react-native/scripts/featureflags/ReactNativeFeatureFlags.config.js and https://reactnative.dev/docs/view
- `TextInput.onKeyPress` reports Enter, Backspace and typed characters, but "on Android only the inputs from soft keyboard are handled, not the hardware keyboard". https://reactnative.dev/docs/textinput

**expo-key-event** 1.9.0, 2026-06-11. Previous release 2026-01-04: one release in 5 months, single maintainer repo. Peers `expo`, `react`, `react-native` all `*`; requires SDK 52+. https://registry.npmjs.org/expo-key-event and https://github.com/tlow92/expo-key-event
- Platforms: iOS, Android, web (and macOS). `expo-module.config.json` lists `apple`, `android`, `web`. Needs a development build.
- API: `useKeyEvent`, `useKeyEventListener(callback, {listenOnMount, listenToRelease, captureModifiers})`. Key names follow web `KeyboardEvent.code` (`Enter`, `ArrowRight`; digits would be `Digit1`, not read).
- How it works, source read:
  - iOS: a hidden view overrides `pressesBegan`/`pressesEnded`, becomes first responder on `startListening`, and calls `super`. It does not filter keys.
  - Android: a focusable view is added under `android.R.id.content` and calls `requestFocus()` once. `onKeyDown` returns `super.onKeyDown(...)`, so it does not consume the key.
  - Web: `useKeyEventListener.web.ts` adds `keydown`/`keyup` listeners on the window.
- Because delivery depends on that hidden view holding focus, a focused `TextInput` (or, on Android, a focused button) gets the keys instead. Nothing reclaims focus. So: no digits while typing, which is what a typed-answer screen wants; on an ordering screen with buttons focused, Android may stop delivering until focus returns. Inference from source, not run.
- No New Architecture statement and no Jest mock in the README or source tree. It is an Expo Modules native module, so it runs on the New Architecture in practice, unconfirmed. Mock the hook by hand (`jest.mock('expo-key-event')`).
- Not swallowing Tab or typing: nothing on iOS and Android consumes keys (`super` is called). Web does not call `preventDefault` in the grep, so the browser still gets Tab and Enter.

**react-native-external-keyboard** 2.0.2, 2026-10-31 (2.x needs `react-native >=0.87`, New Architecture only; 1.x covers 0.80–0.86). Active. https://registry.npmjs.org/react-native-external-keyboard and its README
- Platforms: iOS and Android only. No web or Jest mock in the package listing or the docs I read.
- It is a focus system, not a global listener. `onKeyDownPress`/`onKeyUpPress` sit on `K.View`, `K.Pressable` and friends, so they fire for the focused component. A key with nothing focused has nowhere to go.
- Expo: prebuild, no config plugin, not Expo Go. https://github.com/ArturKalach/react-native-external-keyboard/blob/main/docs/getting-started/getting-started.md
- Adds native Tab order, halo, `K.Input` focus types. That is more than a key listener and changes how every button takes focus.

**Recommendation.** `expo-key-event`, mounted only on the question screens, ignoring events while a `TextInput` is focused. Web: a plain `window` `keydown` listener is what the library itself does, so it is the same code path.

## 3. Focus on a horizontal ScrollView

- RN 0.88 `View` has `focusable` and `tabIndex`; the View docs list both as Android. https://reactnative.dev/docs/view
- `onFocus`/`onBlur` are typed on `ViewPropTypes.js` ("only called if the view is focusable"). Native emitters:
  - iOS Fabric: `RCTViewComponentView.mm` emits `onFocus`/`onBlur` from `becomeFirstResponder`/`resignFirstResponder`, only when feature flag `enableImperativeFocus` is on. That flag is `false`, `ossReleaseStage: 'none'`. The `didUpdateFocusInContext` branch is `#if TARGET_OS_TV` only.
  - Android: `BaseViewEventEmitter::onFocus` exists in C++; no Android view code that calls it was found (`ReactViewGroup.kt`, `ReactViewManager.kt`, both scroll managers). Not confirmed on device.
- So (a): in 0.88 there is no supported prop that reports focus on a ScrollView, on either platform. `Pressable` forwards `onFocus`/`onBlur` (source read), but the same missing native emitter applies on Android.
- Android scroll views: `ReactScrollViewManager` sets `isFocusable = value` to match `scrollEnabled` ("improves keyboarding"). The horizontal manager has no such line. `ReactHorizontalScrollView.arrowScroll` handles direction keys (paging case seen; the non-paging case calls `super.arrowScroll`). So Android already arrow-scrolls a focused horizontal row; what is missing is the focus ring.
- iOS: `RCTViewComponentView.canBecomeFocused` returns `focusable` or an interactive accessibility element, so `focusable` on a View makes it a Full Keyboard Access target. Whether arrow keys scroll a focused horizontal scroll view under Full Keyboard Access is **not confirmed**: I found no primary source. Test on a device.
- `react-native-external-keyboard` reports focus (`onFocus`, `onFocusChange`, `useIsViewFocused`) and draws the iOS halo (`tintColor`, `haloCornerRadius`) and Android highlight (`defaultFocusHighlightEnabled`). Wrapping the ScrollView in `K.View` gives a ring on both. Cost: a native dependency for one ring. https://github.com/ArturKalach/react-native-external-keyboard/blob/main/docs/components/overview.md
- Least code: do not add a library for the ring. Put `focusable` on the wrapping `View`, test it, and draw the ring with the platform highlight (Android draws a default focus highlight; iOS draws the system focus effect for focusable views, unverified). Add `react-native-external-keyboard` only if the device test shows no ring on either platform. Spike on device before committing to a design that depends on the ring.

## 4. Accessibility custom actions and announcements

DS-04 already covers `accessibilityActions`, `onAccessibilityAction`, the required `label`, and the native reads. Only additions:
- 0.88 still wires both platforms in native code: iOS `accessibilityCustomActions` in `RCTViewComponentView.mm`, Android `AccessibilityActionCompat` in `ReactAccessibilityDelegate.kt` (both on `0.88-stable`). Android falls back to a non-null label. So the New Architecture path is the one in the source. Not run on a device here.
- `AccessibilityInfo.announceForAccessibility(string)` works on both. `announceForAccessibilityWithOptions(string, {queue, priority})`: the docs mark `queue` and `priority` iOS-only. In 0.88 source, Android ignores the options and calls `announceForAccessibility`. So `queue: true` does not queue on Android. https://reactnative.dev/docs/accessibilityinfo and `AccessibilityInfo.js` on `0.88-stable`.
- iOS also emits an `announcementFinished` event with `success` (docs), useful if a test needs to know an announcement was spoken.

## Not confirmed
- Everything marked "device" above: Android view focus events, iOS arrow-key scroll, `expo-key-event` on Android with a focused button, KBC with Android edge-to-edge.
- KBC `jest.mock` line and the `Digit1` key name were not read in a docs page.
- Project pins `react-native 0.88.1`; the Expo bundle lists `0.88.2`. Not checked whether the difference matters.

## Recommendation

Add with `npx expo install`:
1. `react-native-keyboard-controller`: the pinned button over a scrolling area on both platforms; Expo-managed version 1.22.7; no-op on web; Jest mock shipped. Needs `KeyboardProvider` at the root, a rebuild of both dev clients, and the Reanimated commit-pausing flag if the iOS animation skips.
2. `expo-key-event`: global digits, Enter, Escape, Space and arrows on native and web; New Architecture works via Expo Modules, unconfirmed; mock by hand.

Do not add `react-native-external-keyboard` now (no web, per-focus keys, wide change to focus). Revisit only if the device spike (section 3) shows no focus ring.
