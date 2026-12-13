# DS-05: Android Material 3 text field in Expo

Read 2026-12-13.

**Answer.** Yes. `@expo/ui/jetpack-compose` exposes a native Material 3 text field in both variants: filled `TextField` (default) and `OutlinedTextField`. It supports a label slot, a supporting-text slot, an `isError` prop and `keyboardOptions.keyboardType` (`number`, `email`, `phone`, `decimal`, `password`, `uri` and more). It is in Expo Go, and the docs show no alpha/beta label. So the native outlined field is available without hand-styling; RN `TextInput` (EditText) is not needed for the Material look. Caveat: the universal `TextInput` on Android renders an unstyled `BasicTextField` with no label or error prop, so use the Jetpack Compose `OutlinedTextField` directly in Android-specific code.

## Facts
- Variants: `TextField` (filled), `OutlinedTextField`, `BasicTextField` (unstyled). Source: https://docs.expo.dev/versions/latest/sdk/ui/jetpack-compose/textfield/
- Slots: `TextField.Label`, `TextField.SupportingText` (and `OutlinedTextField.Label`); `isError` boolean; error colours via `colors`; `shape` prop. Same page.
- `keyboardType` lives inside `keyboardOptions`; values: text, number, email, phone, decimal, password, ascii, uri, numberPassword. Same page.
- Source: `packages/expo-ui/android/src/main/java/expo/modules/ui/textfield/TextField.kt` (https://github.com/expo/expo/blob/main/packages/expo-ui/android/src/main/java/expo/modules/ui/textfield/TextField.kt) picks `OutlinedTextField` when `variant == OUTLINED`, else `TextField`. It finds `label` and `supportingText` child slots and passes `isError`.
- Stability: the @expo/ui overview (https://docs.expo.dev/versions/latest/sdk/ui/, SDK 58 docs) states no alpha/beta status and says "Included in Expo Go". A resource there calls the package production-ready from SDK 56, which is a demo description, not an official label.
- Universal `TextInput`, Android: unstyled `BasicTextField`, no `label` or `error` prop, `keyboardType` supported. https://docs.expo.dev/versions/latest/sdk/ui/universal/textinput/

## Not confirmed
- The docs page names a separate `OutlinedTextField` component; the source file shows a `variant` prop. The exact JS API shape was not verified; check the installed package's types.
- Did not read reactnative.dev, developer.android.com or m3.material.io; the Material spec was not compared.
- Fetches were summarised by a tool, not read verbatim.
