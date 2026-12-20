# FE-04a device evidence (fix round, 2026-12-18)

The done-when line "`true_false` and `image_choice` can be completed by keyboard alone and by screen reader alone" (plan §5), as far as a simulator and an emulator prove it. Development build, the fake server's New player and Frozen streak scenarios, Metro from this branch.

## Android emulator (Medium_Phone, API 36), hardware keyboard: done

Driven with `adb shell input keyevent` only (Tab, Shift+Tab, Enter, arrow keys). After each key, the focused node was read from `uiautomator dump`.

| Step | Keys | Result | Capture |
|---|---|---|---|
| Today: start the quiz | Tab to "Play today's quiz", Enter | Question 1 opens | |
| Question 1 (single_choice) | 3 × Tab, Enter; Tab, Enter on Next question | Answered, Question 2 opens | |
| Question 2, `true_false` | Tab to "True" | Focus ring on the tile | `android-kbd-02-true-focused.jpg` |
| | Enter | Heading "Correct. True."; explanation; Read more | `android-kbd-03-true-false-answered.jpg` |
| | Tab to Read more, Enter | Becomes "Show less", focus stays on it | |
| Question 3, `image_choice` (pictures fail on the fake server) | Tab to "Reload pictures", Enter | Pictures load again, then fail again at 5 s | `android-kbd-04-image-choice.jpg` |
| | Tab to "Picture 2. Picture not loaded. A dolphin …" | Focus ring on the tile | `android-kbd-05-picture-focused.jpg` |
| | Enter | Heading "Correct. Picture 2. A dolphin leaping out of the sea" | `android-kbd-06-image-choice-answered.jpg` |
| Questions 4 and 5, See results | Tab, Enter | Result screen | `android-kbd-07-result.jpg` |
| S5: a code row wider than the card (gallery, code) | Tab to the row, then → → | The row scrolls and its indicator moves | `android-s5-arrows-scroll-focused-row.jpg` |

Found on the way: after Enter on "Reload pictures", the button disappears while the pictures load, so the focus falls back to "Leave quiz". This is proposed as a ticket.

On S5: Android gives the row the focus and scrolls it with the arrow keys natively, and draws its own grey focus highlight. It sends no `onFocus` to a React Native ScrollView, so DS-03 8.5's 3 pt ring can't be drawn from JavaScript. That ring and iOS are proposed for FE-04b.

## Android emulator, TalkBack: partial

TalkBack 15 was turned on with `settings put secure enabled_accessibility_services`. After an answer, its focus landed on the result heading "Correct. True." (`android-tb-02-focus-lands-on-result.jpg`). Swipes and double taps can't be sent to TalkBack from here: `adb input` events bypass touch exploration, and console touch events don't reach the emulator's touchscreen. TalkBack plays by what `uiautomator` lists, which is the same set of labels and clickable nodes as in the table above.

## iOS simulator (iPhone 17, iOS 26.5): what a screen reader reads, done; keyboard not proven

The accessibility tree (what VoiceOver reads), read after each step. Each answer was then activated as its own element:

- Question 2: heading "Question 2 of 5. Science. Sound travels faster in water than in air.", buttons "True" and "False". After True: heading "Correct. True.", the explanation as one element (read whole while clamped, S4), "Read more", link "Source: Speed of sound", "Next question".
- Question 3: four buttons "Picture N. Picture not loaded. <alt>", "Reload pictures". After Picture 2: heading "Correct. Picture 2. A dolphin leaping out of the sea".

Full Keyboard Access was turned on in Settings. Keys sent from macOS to the Simulator window moved the FKA cursor unreliably, and Space never pressed the focused button. This is not proven either way here; it goes to the owner's device pass.

## Owner's device pass (needs a real phone)

Build: any development build of `main` once this fix round merges.

1. **VoiceOver (iPhone):** play Today's quiz by swipes and double taps only. On question 2 (true or false) and question 3 (pictures), check:
   - The question's heading is read first.
   - Each tile's label is read ("True"; "Picture 2. Picture not loaded. A dolphin …").
   - A double tap answers.
   - Focus lands on "Correct. …" or "Incorrect. …".
   - The explanation is read whole, then "Read more, collapsed".
2. **Full Keyboard Access (iPhone with a keyboard):** on the same questions:
   - Tab reaches each tile, the focus ring shows, and Space answers.
   - Tab reaches Reload pictures.
   - On a code question with a wide line, note whether the row can be scrolled.
3. **TalkBack (Android phone):** as 1, with swipe right and double tap. Also open the TalkBack menu on a tile and check that no stray actions are listed.
4. **Android with a keyboard:** repeat the table above. This should match the emulator.

## Themes and the largest text

`apps/mobile/scripts/capture-gallery.sh` ran on both devices against this branch: 492 captures each, in four themes at the default and the largest text size. Three montages are kept here:

- `gallery-blocks-themes.jpg`: inline marks, a link on a paper, quote and list, maths on a paper and wider than its row (iOS light, dark and high-contrast dark at AX5; Android light and dark).
- `gallery-s7-picture-largest-text.jpg`: at the largest text, the question picture, its failed state, and Still loading run to the card's edges (S7).
- `gallery-read-more-and-answer-picture.jpg`: Read more clamped and short, and the answer picture's states (iOS light, dark and high-contrast dark; Android light; Android dark at the largest text).

# FE-04b device evidence (2026-12-19)

Development builds of `feat/FE-04b-typed-and-ordering`: iPhone 17 Pro simulator (iOS 26.5) and a fresh Android emulator (`FE04b_Phone`, API 36, 8 GB data, hardware keyboard on). The fake server ran the New player scenario with the `globalDaily` flag on. Its daily holds all eight questions, including `type_answer` (questions 4 and 7) and `ordering` (question 6).

## iOS simulator: done

- All eight questions played by tap and typing. The result read "Global Daily. 7 of 8. 88% correct."
- Question 4: Return in the field sends the answer ("Correct. 7.", `ios-type-answer-correct.jpg`). Question 7: "garcia marquez" is accepted as "Correct. Gabriel García Márquez."
- The field stops at 256. After 162 typed characters, typing 100 more added 94. The line "0 characters left. An answer can be up to 256 characters." showed (`ios-type-answer-256-cap.jpg`).
- Ordering:
  - A tap selects a row ("…, 1 of 4, Selected to move"), and the hint becomes "Now tap the place for …". A tap on another row places it there, and a tap on the selected row deselects it.
  - A drag lifts the row, moves it and settles it (`ios-ordering-dragged.jpg`).
  - Check answer with a wrong order shows "Incorrect" and "The answer is …" (`ios-ordering-incorrect.jpg`).
- Dark mode at the largest text size:
  - The field and Check answer fit, and with the on-screen keyboard the field sits above it (`ios-type-answer-dark-largest*.jpg`).
  - Check answer scrolls under the keyboard; the keyboard's Done key sends the answer.
  - On the ordering question, a swipe that starts on a row scrolls the page and moves nothing (`ios-ordering-dark-largest-scrolled.jpg`).
  - Holding a row for 300 ms and then dragging moves it (`ios-ordering-dark-largest-long-press-drag.jpg`).
- Not proven on iOS: hardware keys. The simulator tool's typing is not a hardware key event, so `expo-key-event` hears nothing. Full Keyboard Access behaved as in FE-04a.
- Question 4's formula shows only "2". The fixture's maths SVG draws only that one glyph; the app is not at fault.

## Android emulator, hardware keyboard: done, with one defect

Driven with `adb shell input keyevent`. The focused node was read from `uiautomator dump` after each key.

| Step | Keys | Result |
|---|---|---|
| Question 1 | `3` | Pacific Ocean `selected`; the hint "Press 1 to 4 to choose, Enter to answer, Esc to leave." shows (`android-kbd-b01-digit-selects.jpg`) |
| | Enter, Enter | "Correct. Pacific Ocean.", then Question 2 opens |
| Questions 2 and 3 | `1` Enter Enter; `2` Enter Enter | "Correct. True."; "Correct. Picture 2. …" |
| Question 4 (`type_answer`) | the field has focus; type `7`, Enter | "Correct. 7." |
| | 7 × Tab to Next question, Enter | Question 5 opens |
| Question 6 (`ordering`) | 3 × Tab to the first row, Enter | "The Berlin Wall falls, 1 of 4, Selected to move" |
| | 3 × Tab to the last row, Enter | The Berlin Wall moves to 4 of 4 |

**Defect: focus falls to "Leave quiz", and the next Enter leaves the quiz.** It happens when the focused view unmounts (the field after it sends) or moves (a row after a keyboard place). Android then focuses the first focusable view, the Leave quiz button. From there:

- The digit and arrow keys no longer reach `expo-key-event`, which hears keys only while nothing has focus.
- Enter presses Leave quiz.

This happened three times in this pass. It is fixed below, without `enableImperativeFocus` (ADR 0127).

## PR #206 review fixes: device evidence (2026-12-20)

Same builds and fake server, Metro reloaded with the fixes. Each run started from a fresh launch.

**Focus after a view goes (S1): fixed.** Android emulator with the hardware keyboard on, keys sent with `adb shell input keyevent`:

| Case | Keys | Focus afterwards | Next Enter |
|---|---|---|---|
| Question 1, a tile reached by Tab | Tab to Pacific Ocean, Enter | the listener's view | opens Question 2 |
| Questions 2 and 3 | `1` Enter Enter; `2` Enter Enter | the listener's view | open Questions 3 and 4 |
| Question 4, the typed field | `7`, Enter | the listener's view | opens Question 5 |
| Question 6, a keyboard place | Tab to The Berlin Wall falls, Enter; Tab to row 4, Enter | "The Berlin Wall falls, 4 of 4", the moved row (`android-ordering-keyboard-place-keeps-focus.jpg`) | — |

- A second place of the same row from the keyboard kept the focus on it again ("3 of 4").
- A place by touch draws no focus ring on the row.
- After a tap selects a row, the arrow keys move it: Apollo 11 went from 3 to 1, and a third ArrowUp did nothing.

**The listener and TalkBack (S2): fixed.** Without a screen reader, `uiautomator dump` shows the listener's view as a full-screen focusable `LinearLayout` under `android:id/content`. With TalkBack on and the app relaunched, `dumpsys activity top` shows no such view. The one full-screen focusable left is the development client's tools overlay, which a release build does not have.

**TalkBack, as far as it could be driven.** TalkBack's own gestures and actions menu can't be sent from `adb`, whose touches skip explore-by-touch.

- The ordering hint reads "Use the actions Move up and Move down to change the order."
- After a move, TalkBack's focus is on the moved row (`android-talkback-ordering-after-move.jpg`).
- Arriving at Question 6 after a tap on Next question, TalkBack's focus was on Leave quiz. This was seen once and not looked into.

**The keyboard through the reveal (S4).** The keyboard stays up through `locked` and `revealing` and closes as the explanation shows:

- Android, dark mode, the largest text (font scale 2.0), on-screen keyboard (`android-type-answer-dark-largest-keyboard-reveal-explaining.jpg`): typing, then the reveal with the keyboard up, then the explanation with it down. `dumpsys input_method` reads `mInputShown=false` at the explanation.
- iOS simulator, Question 7, on-screen keyboard: `explaining` at 1797707908479 ms, `keyboardWillHide` 5 ms later. No hide before it.
- Two defects found and fixed on the way. At the largest text, the first tap on Check answer only closed the keyboard (now `keyboardShouldPersistTaps="handled"`). And on Android the keyboard stayed up over the explanation, because React Native's `blur` reached the field after it was deleted (`Unable to find viewState for tag 824 for commandId blur`). It now closes with `KeyboardController.dismiss()` as `revealing` exits.

**Dark mode and the largest text on ordering (B1).** Tap to select and tap to place work, and the rows wrap (`android-ordering-dark-largest-tap-place.jpg`).

**iOS accessibility tree (B1).**

- Question 4: a TextField "Your answer", and Check answer disabled while the field is empty.
- Ordering rows read "The Berlin Wall falls, 1 of 4"; a selected row reads "…, Selected to move" with the Selected trait. After a place the labels follow the new order.
- A wrong order's heading reads "Incorrect. The answer is …".
- The simulator tool does not list custom actions, so Move up and Move down were not seen there.

**Departures from DS-04 4.2, listed for the PM.**

- No dashed drop target while a row is dragged.
- Under Reduce Motion, rows move with no 150 ms fade.
- No selection haptic when a row is picked up or moved by an action, so no 100 ms haptic limit either.
- The scroll row's focus shows the platform's highlight, not the 3 pt brand ring (ADR 0127).

**Not done or not verified.**

- Hardware keys on iOS: the simulator tool's typing is not a hardware key event.
- VoiceOver; TalkBack's gestures and actions menu.
- Full Keyboard Access on iOS, and the arrow keys scrolling the scroll row on iOS.
- Esc in the typed field on the web: changed, not run.

## Owner's device pass (FE-04b)

1. **VoiceOver and TalkBack:** play a daily with a `type_answer` and an `ordering` question.
   - The field is read as "Your answer, text field".
   - Near the limit, the count is announced at 20 left and at 0.
   - Each row is read as "{item}, {n} of {count}". The rotor or TalkBack actions list "Move up" and "Move down", and each move is announced ("…, moved up. Now 1 of 4.").
2. **Hardware keyboard, iPhone and Android:**
   - On a choice question, keys 1 to n select a tile, Enter answers, Enter goes on and Esc leaves.
   - On an ordering question, select a row with Space or Enter. Then check whether the arrow keys move it, and whether Tab reaches Check answer.
   - Check the defect above on a real phone.
3. **true_false and image_choice (carried from FE-04a):** as FE-04a's owner pass, steps 1 to 4.
