# 0127. Hardware keys and the on-screen keyboard in the session

| | |
|---|---|
| **Status** | Proposed |
| **Date** | 2026-12-19 |
| **Ticket** | `FE-04b` (issue #65) |
| **Requirements** | `QT-05`, `A11Y-09`, `A11Y-11`, `§9.2`; ADR 0021, ADR 0110; DS-04 decisions 13, 19, 32 to 36, 43 |

## Context

FE-04b adds the two question types a player types or arranges: `type_answer` and `ordering`. Two things are not in the app yet.

- **The keyboard over the answers.** The `type_answer` field and Check answer are pinned at the bottom of the screen. The on-screen keyboard would cover them. DS-04's handoff names `react-native-keyboard-controller` to keep the pinned button above it.
- **Hardware keys.** Spec §9.2 and A11Y-11 ask for these keys:
  - 1 to 4 choose an answer.
  - Enter answers or goes on.
  - Esc leaves.
  - On an ordering question, the arrow keys move a row.

  React Native 0.88 types `onKeyDown`, but its native side is off. No key reaches JavaScript.

Tab and Enter or Space already move focus and press, on Android and on iOS with Full Keyboard Access. FE-04a's evidence shows this. So a player can finish every type by keyboard alone without a key library. The library adds only the §9.2 shortcuts.

The research is in [`docs/research/FE-04b-keyboard-libraries.md`](../research/FE-04b-keyboard-libraries.md).

## Decision

1. **`react-native-keyboard-controller` (1.22.7, the version Expo SDK 58 installs).** `KeyboardProvider` wraps the app in the root layout. The question screen is a `KeyboardAvoidingView` with `behavior="padding"`. The pinned zone rises with the keyboard, and the question above it stays scrollable.
2. **`expo-key-event` (1.9.0) for the §9.2 keys.** The library's listener is global: when any one listener unmounts, all of them stop. So the question screen holds the only one (`useKeyListener` in `apps/mobile/src/lib/keys.ts`). Parts subscribe with `useKey` while they are mounted.
   - Choices: keys 1 to n select a tile in its `selected` state, and Enter answers it. `selected` exists only on this path (DS-04 decision 13). The key hint line shows from the first hardware key in the session, because iOS gives no reliable signal that a keyboard is attached (plan question 5).
   - The screen: Enter goes on in `explaining`, and Esc leaves.
   - Ordering: the arrow keys move the selected row. Space and Enter press the focused row natively, to select it or to put the selected row there.
   - Ordering's Enter does **not** check the answer from the listener. On the web the listener also hears an Enter that presses a focused row, and that Enter would select the row and check the answer at once. Check answer is reached with Tab, as every other button is.
   - Pressing a key twice is safe. The session machine takes `SUBMIT` only in `open` and `NEXT` only in `explaining`. Saving a finished daily replaces any earlier save for the same session.
3. **The typed answer uses React Native's `TextInput` on both platforms.** ADR 0110 names `@expo/ui`'s Compose `OutlinedTextField` on Android. That field has none of these, and `TextInput` has all of them:
   - a `maxLength` in UTF-16 units, the unit `maxResponseLength` counts (ADR 0021);
   - `autoCorrect`, `spellCheck` and `autoComplete` switches (DS-04 decision 36);
   - `onSubmitEditing` for the Done key;
   - a frame that `react-native-keyboard-controller` tracks;
   - a test renderer in Jest.

   ADR 0110 allows `TextInput` "where `@expo/ui` has none". `@expo/ui` has no field in its universal layer for SDK 58. The field keeps the platform's caret, selection and keyboard. It draws the outlined look from tokens, with the label above it.
4. **At the accessibility text sizes, a drag starts after a 300 ms press.** At those sizes the question page is one scroll. A row that lifted at the first movement would take every swipe that starts on it, and the page could not scroll. At the default sizes the answers are pinned and do not scroll, so a row lifts at once (DS-04 decision 43). Tap-to-place and the accessibility actions are the same at every size.

## Alternatives considered

| Alternative | Why not |
|---|---|
| `react-native-external-keyboard` | It runs on iOS and Android only, with no web. Its keys reach only the focused component, so it is a focus system rather than a listener. It would also change how every button takes focus |
| React Native's own `onKeyDown` | Typed, but the native side is off in 0.88 |
| `KeyboardStickyView` for the pinned zone | It moves the zone without resizing the screen, so the end of the scrolling question stays under the keyboard |
| One `useKeyEventListener` per renderer | When a renderer unmounts, its listener stops the screen's Enter and Esc too |
| `@expo/ui` Compose field on Android, `TextInput` on iOS | It has no UTF-16 `maxLength` and no keyboard-help switches. It would mean two fields to test, and the keyboard controller has not been checked with it |

## Consequences

- Two native modules are added, so a new development build is needed. Expo Go was already unusable.
- `jest-setup.ts` mocks both libraries. A test presses a key by calling the mocked listener.
- The scroll row (DS-03 8.5) becomes `focusable` when it scrolls, so it is a keyboard stop. React Native 0.88 reports no focus for a scroll view on either platform, so the 3 pt brand ring cannot be drawn from JavaScript. The platform's own focus highlight shows instead. The PM ruled this a departure from DS-03 8.5, kept until React Native turns imperative focus on by default.
- **Focus after a view goes (PR #206 review).** On Android, when the focused view unmounts or moves, focus falls to the first focusable view, Leave quiz, and the next Enter left the quiz. The listener's view hears keys only while it holds the focus. The app now does three things:
  - The question screen restarts the listener (`stopListening`, then `startListening`) each time the explanation shows. The new view takes the focus. Stop comes first, because a second start leaves the first view behind.
  - A row placed from the keyboard takes the focus back with `hasTVPreferredFocus`. A row placed by touch does not, because on Android that prop also draws the focus ring in touch mode.
  - After every move, the moved row takes the screen reader's focus (`focusOn`).
- **`enableImperativeFocus` declined.** This decision's revisit trigger fired: the device pass showed lost keys after a focused view went. React Native 0.88 can move focus from JavaScript only behind that feature flag. The PM said no, for three reasons:
  - Its release stage is `none`.
  - It needs native setup.
  - It changes `focus()` and `blur()` for every view in the app.
- **No listener while a screen reader runs.** On Android the listener's view is a full-screen focusable `LinearLayout`, which TalkBack would stop on as an empty element. The question screen does not listen while a screen reader runs. A screen reader user moves with the screen reader's own keys.
- **The re-arm waits for `explaining`, not `revealing`.** Through `revealing` the field still holds the focus, so that the keyboard stays up (DS-04 decision 32). Taking the focus then would close the keyboard.
- **The keyboard through the reveal (DS-04 decision 32).** The field stays mounted, out of sight, until the explanation. On Android, `editable={false}` and a disabled accessibility state on a focused field each close the keyboard. So while the answer is checked, the field hides its caret and ignores typing in JavaScript instead.
- **The keyboard closes in the session machine.** `KeyboardController.dismiss()` runs as `revealing` exits. React Native's `Keyboard.dismiss()` does not work here on Android: its `blur` command reaches the field after Fabric has deleted it, and the keyboard stays up over the explanation.
- **Scrolling answers take taps.** At the accessibility text sizes the answers scroll with the question, so the scroll view uses `keyboardShouldPersistTaps="handled"`. Without it, the first tap on Check answer only closed the keyboard.
- **The web listener hears the whole page.** On the web, keys are ignored while a text field has the focus, so Esc in the typed field does not leave the quiz.
- `expo-key-event` is pinned at exactly 1.9.0. The restart depends on how its native `startListening` and `stopListening` add and remove the view.
- Revisit:
  - if React Native turns on its own key events;
  - if React Native turns imperative focus on by default: then drop the listener restart and `hasTVPreferredFocus`, and draw the scroll row's 3 pt ring;
  - if `@expo/ui` gains a universal field with a length cap.
