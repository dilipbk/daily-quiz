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
