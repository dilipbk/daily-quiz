# DS-13: the header and the tab bar

Ticket DS-13, issue #213. UI designer, 2026-12-20. Direction A, "Cut paper", from DS-01. Decision record: [ADR 0133](../adr/0133-the-app-draws-its-own-header-and-tab-bar.md) (Proposed). The owner approved the design on 2026-12-20 ("approve the design with F1 fix"). FE-27 (#216) builds it; FE-28 (#217) fixes F1 in Today's layout.

**Amended 2026-12-20: Android only.** Later that day the owner ruled "iPhone navigation native, Android custom" (ADR 0133, amended). The Android frames stand as approved. The iPhone frames are superseded: iPhone keeps NativeTabs and the native header as DS-03 16.1, 16.2 and 16.7 draw them, with a standard title and no large title. Where a section below says "both platforms" or describes iPhone, read it as Android only. The design sections are left as drawn. On iPhone, Compete's badge is the system's red badge (the owner's ruling of 2026-12-20); decision 6's ink badge is Android only.

This is the handoff for the frontend ticket that builds the app's own header and tab bar on Android. On Android it replaces DS-03 16.1 (tab bar) and 16.2 (navigation header). Everything else in DS-03 board 16 stays native.

The artboards are on the design canvas (https://claude.ai/artifact/SEaVL7SF6RDY9AsFAEK8F6, version 1797759366-4f97), page **Header and tab bar (DS-13)**: 4 boards in 7 files, 173 frames. The generator is [`checks/ds-13/`](checks/ds-13/README.md). The independent critique is in [ds-13-critique.md](ds-13-critique.md).

## 1. The artboards

One board per subject, one row per state, one frame per platform × theme or text size. Frame `1.1f` is board 1, state 1, sixth frame. iPhone frames are 402 × 874 pt (iPhone 17: status bar 62, home indicator 34). Android frames are 412 × 915 dp (status bar 24, gesture handle 24, three-button bar 48). Every row has light, dark and high contrast frames on both platforms; the default rows also have high contrast dark and the largest text.

| Board (canvas file) | Rows and frames | Requirements |
|---|---|---|
| 1 Header: the tab roots (`ds13-01-header-tab-roots.dc.html`) | 1.1 Today at rest: 1.1a–j<br>1.2 Today scrolled: 1.2a–f<br>1.3 Compete, a labelled action: 1.3a–h<br>1.4 Profile scrolled, an icon action: 1.4a–h<br>1.5 Today, the streak button's states (12, 13 played, 1 played, 0): 1.5a–f | §8.1, §9.1, §9.5, §9.6, §12.1, A11Y-01, A11Y-03, A11Y-05, A11Y-07 |
| 2 Header: pushed screens, pressed and focus (`ds13-02-header-pushed-1.dc.html`, `-2.dc.html`, `-3.dc.html`) | 2.1 Settings, pushed over the tabs: 2.1a–j<br>2.2 Badges, pushed inside Profile, scrolled: 2.2a–h<br>2.3 A long title: 2.3a–f<br>2.4 Back pressed: 2.4a–h<br>2.5 Keyboard focus: 2.5a–h<br>2.6 Pressed: the streak button: 2.6a–h<br>2.7 Pressed: Enter a code: 2.7a–h<br>2.8 Pressed: Explore's search button: 2.8a–h<br>2.9 Pressed: the avatar: 2.9a–h | §8.2, §8.3, §12.1, A11Y-01, A11Y-03, A11Y-07, A11Y-11 |
| 3 Tab bar (`ds13-03-tab-bar-1.dc.html`, `-2.dc.html`) | 3.1 Today selected, a badge on Compete: 3.1a–j<br>3.2 Pressed: 3.2a–h<br>3.3 Keyboard focus: 3.3a–h<br>3.4 Compete selected, badge 1 and 9+: 3.4a–h<br>3.5 Four tabs, Explore on: 3.5a–h<br>3.6 The densest bar: German, four tabs, 9+: 3.6a–e | §8.1, §9.1, CHL-03, §12.1, §12.5, §12.6, A11Y-01, A11Y-03, A11Y-04, A11Y-05, A11Y-07, A11Y-11, L10N-02 |
| 4 Tab bar: hidden, kept and the system bars (`ds13-04-tab-bar-hidden.dc.html`) | 4.1 Keyboard up, Explore's search view: 4.1a–f<br>4.2 The session, no tab bar: 4.2a–f<br>4.3 Android three-button navigation: 4.3a–c | §8.2, §9.2, §12.1, EXP-02, A11Y-01, A11Y-07 |

Each row's notes beside the frames give the reading order, roles and labels, targets, thumb reach, largest text, motion with its Reduce Motion version, haptics and tokens. The orange discs on light frames number the reading order.

## 2. Decisions for the owner

The owner approved items 1 to 10 as drawn on 2026-12-20. Item 11 is fixed in Today's own layout by FE-28 (#217), not in the chrome.

1. **One design on both platforms.** The header and the tab bar are the app's own and look the same on iPhone and Android. Only system behaviour differs: iOS's edge swipe and Android's back, the status bar, and the home indicator or navigation bar.
2. **The header is part of the page.** It uses the page's `bg`, with no shadow and no tint. A hairline divider shows only once the content scrolls under it; high contrast always shows it. This answers the owner's finding about the white bar with a shadow.
3. **No large title.** Every header is one bar, at least 56 tall. The title is Figtree (the brand's display face) at title2 on tab roots and title3 on pushed screens, left aligned. The reasons:
   - The first card sits about 40 pt higher.
   - Less chrome over Today's primary at the largest text (ADR 0115); FE-28 makes it fit on iPhone (item 11).
   - Android has no large-title idiom to match.
   - Nothing collapses, so there is no scroll-linked motion to get wrong.
4. **The tab bar is a flush shelf, not a floating capsule.** It is `surface`, one tonal step from the page, running under the home indicator or the gesture handle. There is no shadow, no blur and no glass.
5. **The selected tab is a piece of cut ink paper.** The shape behind the icon uses the brand's `cutPaperS` radius, filled with `brand`, with the icon in `brand.contrast`. The label is bold. This is the one branded mark in the chrome; it reads in greyscale.
6. **The badge counts Your turn challenges on Compete.** It shows the number, then "9+" above 9. It is ink (`brand`) with a `surface` ring, not red: red means a wrong answer in this app.
7. **The tab bar hides while the keyboard is up.** It never rides above the keyboard.
8. **The Today header keeps the avatar** (§9.1), although Profile is also a tab. Dropping it would amend §9.1; the PM can raise it with the owner.
9. **No new tokens.** Every part maps to an existing semantic token (section 5).
10. **Explore's search field moves with the header.** A custom header cannot hold the native header search bar, so Explore's search is a native text field (ADR 0110) in the app's own container, as drawn on 3.5 and 4.1. ADR 0133 lists it.
11. **F1, Today at the largest text on iPhone: fixed by FE-28 (#217).** On an 874 pt iPhone at AX5 the status bar, header, tab bar and home indicator take 252 pt (62 + 82 + 74 + 34), and Today's daily card runs under the tab bar (1.1e, 3.1e). The card itself is DS-04's layout, drawn and measured for Android, where it fits (1.1j). The native chrome would take about the same, with a larger title. The fix belongs to Today's content: proposed ticket, an iPhone largest-text pass of Today (for example, pinning the daily's primary above the tab bar at accessibility sizes, as Compete does).

## 3. The header

### Anatomy and sizes

| Part | Size | Notes |
|---|---|---|
| Top inset | the safe-area top inset (62 pt on an iPhone 17, 24 dp on the A14 class) | The header's `bg` fills it. Never a fixed number. |
| Bar | min 56 tall, Today's with its date included | Grows when the title wraps or the buttons move to a second line. |
| Padding | 16 at the start (4 when Back leads), 8 at the end when there are buttons, 16 without; 4 top and bottom | |
| Back | 48 × 48 target, 24 icon, 40 pressed veil disc | The brand's left arrow on both platforms. |
| Title | title2 (22/28) on tab roots, title3 (20/25) on pushed screens; Figtree 800; `text.primary` | Left aligned. Wraps; never truncates. |
| Date line (Today) | footnote 13/18, 500, `text.secondary` | Under the title. |
| Icon button | 48 × 48 target, 24 icon, 40 pressed veil disc | Settings (gear), More options (dots). |
| Labelled button | min 48 tall; 40 tall capsule, radius 20, no padding round it; 1 outline in `border.strong` (2 in high contrast); 20 icon, gap 8; callout 16/21 600; padding 12 start, 16 end | Enter a code. |
| Streak button | min 48 tall; 32 tall chip, radius 8, 1 outline in `border.strong` (2 in high contrast); 18 flame, gap 4; footnote 13/18 600, Inter tabular figures; padding 8 start, 12 end | Solid flame in `streak` once today's session counts, outline in `text.secondary` before (DS-03 12.1). |
| Avatar | 48 × 48 target; 36 disc, `surface.sunken`, 2 outline in `border.strong` | |
| Gap between buttons | 8 | `targetGap`. |
| Divider | 1 `border` (2 in high contrast) at the bar's bottom edge | Scrolled only; always in high contrast. |

At most two buttons. A third action goes into a More options menu (the native menu, DS-03 16.4), which takes the second button's place.

### Variants

- **Tab root.** Title and up to two buttons: Today (streak, avatar), Compete (Enter a code), Profile (Settings).
- **Pushed.** Back, the title, and up to two buttons.
- **With search (Explore, behind its flag).** The tab root's bar, then a 48 tall search button under it (16 side padding, 8 under), `surface.sunken`, radius 24, a 1 outline in `border.strong` (2 in high contrast), a search icon, gap 8, and "Search quizzes and topics". A tap opens the search view (DS-06 board 7). There the header is Back and the focused field (4.1).

### States

| State | Look | Motion | Reduce Motion |
|---|---|---|---|
| At rest | No divider | none | none |
| Scrolled (offset > 0) | Divider | Opacity 0 to 1, `fast` (150 ms); back at offset 0 | Unchanged: an opacity change of 150 ms |
| Button pressed | The 12% veil of its own ink (`text.primary`) over it, as every button in DS-03 13.1: on a 40 disc behind an icon button, on the avatar's own disc, on the chip, the capsule and the search button; 0.98 scale. The search button's icon, placeholder and outline turn `text.primary` while pressed. In high contrast also a 2 inner outline of `text.primary` (2.4, 2.6 to 2.9) | Veil and scale in at press (`instant`), out at lift (`fast`) | The veil only, no scale |
| Button focused (hardware keyboard) | 2 outline of `focus.ring` inside the 48 target, radius 14 | none | none |

Push and pop use the native stack's own transitions; the header moves with its screen.

### Behaviour

- **Back** pops the stack. iOS's edge swipe, Android's back gesture and button, and predictive back (Android 14+) stay, because the stack is native.
- **Focus.** After a push, focus goes to the new title. After a pop, it goes back to the control that opened the screen.
- **Today's avatar** selects the Profile tab. The streak chip opens the streak (STK-01, as DS-04).
- **The header's `bg` runs under the status bar.** The app asks for dark status bar content on light and high contrast light, and light content on dark and high contrast dark. In the session, the status bar follows the question's ground.

### Largest text

The title, date and button labels scale with the system text size, capped at 1.6× as chrome (DS-03 decision 7). Icons keep their size (24 in icon buttons, 20 in the capsule and the search button) and targets stay 48; the flame grows with the count, 18 to 29. A title wraps. When the title and the buttons don't fit on one line, the buttons move to a second line, aligned to the end (1.3d, 1.3h).

### Screen reader

- Reading order: Back, the title (heading level 1), the date, the buttons from start to end, then the content, then the tab bar.
- Labels name the element without its role: "Back", "Settings", "Enter a code", "Profile", and the streak chip's DS-04 label ("Streak: 12 days. Not played yet today.").
- Android: the same label "Back", not "Navigate up".

### Haptics and sound

Header buttons play `selection`. No sound.

## 4. The tab bar

### Anatomy and sizes

| Part | Size | Notes |
|---|---|---|
| Bar | 64 tall plus the bottom inset; side padding 8; 8 between tabs (rule 1.6) | `surface`. In high contrast, a 2 top edge in `border`. |
| Tab | its share of the width × 64: about 123 wide with three tabs on a 402 iPhone, 90 with four | The whole tab is the target. |
| Tab padding | 8 top, 4 bottom, 0 sides; 4 between shape and label (8 + 32 + 4 + 16 + 4 = 64) | |
| Shape | 56 × 32, radius `cutPaperS` (17 13 18 12) | Selected: `brand`. Pressed: the 12% veil of `text.primary`. Otherwise none. |
| Icon | 24; stroke 2.2 selected, 1.9 otherwise | Today `sun`, Explore `compass`, Compete `trophy`, Profile `user`. iOS: SF Symbols `sun.max`, `safari`, `trophy`, `person`; Android: the matching Material Symbols (as the app's current tab icons). |
| Label | caption 12/16, Inter; 700 selected, 600 otherwise | Selected `text.primary`; otherwise `text.secondary`. Always shown. |
| Badge | 20 tall, min 20 wide, padding 0 4, pill; top −4 and left 38 inside the shape | `brand` fill, `brand.contrast` figures (caption 700, tabular), a 2 ring of `surface`. |
| Bottom inset | the safe-area bottom inset (34 pt iPhone; 24 dp gesture, 48 dp three-button on Android) | The bar's `surface` fills it. |

### States

| State | Look | Motion | Reduce Motion |
|---|---|---|---|
| Selected | Ink shape, icon in `brand.contrast`, label 700 `text.primary` | On selection the shape fades in (opacity, `fast`) and scales from 0.9 to 1 (`snappy`); the old shape fades out (`fast`). No shape slides between tabs. | Fades only, at most 150 ms |
| Unselected | No shape, icon and label `text.secondary` | | |
| Pressed | The 12% veil of `text.primary` in the shape behind an unselected icon, icon `text.primary`, scale 0.98, as DS-03 13.1; in high contrast also a 2 outline of `text.primary` | Veil and scale in at press (`instant`), out at lift (`snappy`) | No scale; the veil only |
| Focused (hardware keyboard) | 2 outline of `focus.ring` round the whole tab, radius 12 | none | none |
| With a badge | As above, plus the count | The count changes in place, no motion | |

The screens swap at once on a tab change, as both platforms do.

### Behaviour

- **Tap another tab:** shows that tab's stack where the player left it.
- **Tap the selected tab:** pops its stack to the root; at the root, scrolls to the top. The scroll is the platform's own animated scroll of the list's offset (no token of ours); under Reduce Motion the offset jumps to 0 without animation, and focus stays on the tab.
- **On scroll:** the bar never hides or shrinks.
- **Shown** on every tab root and every screen pushed inside a tab's stack (Badges). The tab that owns the stack stays selected.
- **Absent** from everything presented over the tabs: the session (full-screen modal, §8.2), the results and review, Settings and its screens (§8.3), and every sheet, menu and alert.
- **Hidden while the keyboard is up** on any screen under the tabs. It goes when the keyboard starts to show and returns when it has gone, with no motion of its own.
- **The badge** shows the number of Compete challenges that are the player's turn (CHL-03): 1 to 9, then "9+". At 0 it goes. No dot without a number.
- **Tabs:** three at MVP (Today, Compete, Profile); four when the Explore flag is on, read once at launch.

### Largest text

Labels scale, capped at 1.6× (12 to 19), and wrap to a second line, breaking between words or at a hyphenation point ("Entde-cken", "Wettbe-werb"), never elsewhere inside a word while it fits (`overflow-wrap: break-word`, the last resort for a word wider than its tab). Translators mark the break points of long one-word labels with soft hyphens. They are never cut, and the bar grows. Icons stay 24; the badge grows to 32 tall. There is no Large Content Viewer: at 1.6× the labels are readable, and the full name is in the accessibility label.

### Screen reader

- **The container** has the tab bar trait on iOS and the tab list role on Android. Each tab has the tab role and its selected state, so VoiceOver and TalkBack say "Today, tab, 1 of 3, selected".
- **A badge** is read after the label: "Compete, tab, 2 of 3, 2 challenges for you to play" ("1 challenge for you to play"). Icons are hidden from the screen reader.
- **Reading order:** the tab bar is read after the content, from start to end.
- **Hardware keyboard:** Tab moves into the bar after the content; the arrow keys move along it; Enter or Space selects.

### Haptics and sound

`selection` when the selected tab changes. None when the player taps the tab that is already selected. No sound.

## 5. Tokens

No new tokens. Every pair below passes A11Y-06 in all four themes (`checks/ds-13/contrast.mjs`, output in `checks/ds-13/contrast.txt`).

| Part | Token |
|---|---|
| Header background, under the status bar | `bg` |
| Header title, buttons' icons and labels | `text.primary` |
| Today's date | `text.secondary` |
| Divider; high contrast tab bar edge | `border` |
| Outlines of the streak chip, the labelled button and the search button | `border.strong` |
| Played and unplayed flame | `streak.lit`, `streak.inactive` |
| Pressed veil, every control | `text.primary` at 12% (DS-03 13.1); no new token |
| Pressed search button's icon, placeholder and outline | `text.primary` |
| High contrast pressed outline | `text.primary` |
| Focus ring | `focus.ring` (= `brand`) |
| Tab bar and the area under the home indicator or navigation bar | `surface` |
| Selected tab shape, badge | `brand` |
| Icon on the selected shape, badge figures | `brand.contrast` |
| Labels and icons of unselected tabs | `text.secondary` |
| Selected label | `text.primary` |
| Radius of the tab shape | `cutPaperS` |
| Type | title2, title3, footnote, callout (header); caption (tab bar); all capped at 1.6× |
| Motion | `instant`, `fast`, `snappy` |
| Haptic | `selection` |

## 6. Copy

| Key | String | Forms |
|---|---|---|
| `tabs.today`, `tabs.explore`, `tabs.compete`, `tabs.profile` | Today, Explore, Compete, Profile | existing keys |
| `header.back` | Back | accessibility label |
| `tabs.compete.badge` | {count} challenge for you to play / {count} challenges for you to play | ICU plural; accessibility value. The visible count is the number, or "9+" |
| `today.header.date` | Sunday, December 20 | `Intl.DateTimeFormat` with weekday, month and day in the player's locale |
| `explore.search.placeholder` | Search quizzes and topics | DS-06's string |

Every other header string is already a key in the screens it belongs to (DS-04, DS-06, DS-07).

## 7. For the build ticket (FE-27, #216)

- **Per platform (ADR 0133, amended 2026-12-20).** Android gets this design. iPhone keeps NativeTabs and the native stack header, with a standard title on every screen (no large title) and the native header search bar on Explore. Choose how to split the two, for example platform-specific layout files, after checking the current Expo Router docs. Check Today at the largest text on iPhone with the standard title (ADR 0115, FE-28).
- **Navigators stay native; on Android only the bars change.** Pushes stay on the native stack, with `header` set to the app's header component on Android. On Android the tabs move from NativeTabs to Expo Router's JavaScript tabs with the app's bar. Choose between `expo-router/ui`'s headless `Tabs` / `TabList` / `TabTrigger` / `TabSlot` and `Tabs` with a `tabBar` after checking both in the current docs (`mattpocock-skills:research`). Check that the choice keeps each tab's stack, deep links (`/compete`) and the re-tap behaviour.
- **Insets** (Android) come from `react-native-safe-area-context`. Android is edge to edge, so the status bar and navigation bar contents are set per theme.
- **Hiding on the keyboard.** Check how the chosen navigator does it. On Android, with `adjustResize`, the bar must not jump above the keyboard.
- **Font scaling.** Chrome text uses `maxFontSizeMultiplier={1.6}`. Content text is not capped.
- **Accessibility.** Check on device that TalkBack says the tab, its position and its selected state. If a role does not give the position, add it to the label.
- **Motion** runs on the UI thread with Reanimated (§12.5), reading `useReducedMotion`.
- **Do not change** sheets, menus, alerts or the session header.

## 8. Verification

- **Layout.** All four boards were rendered in headless Chrome and probed for text outside the phone and clipped text: 0 issues on 173 frames (`checks/ds-13/out/*.json`). Every board is under the canvas's 8000 px limit.
- **Contrast.** 16 pairs × 4 themes, all pass, the flames, the search outline and every pressed state under its veil included (`checks/ds-13/contrast.txt`).
- **By eye.** Each board was looked at in screenshots during the build (rows 1.1, 1.3, 1.5, 2.3, 2.4, 2.5, 2.6, 3.1, 3.6 and board 4 closely).
- **Critique.** [ds-13-critique.md](ds-13-critique.md): 11 blockers, 2 majors and 2 minors in round 1, each fixed or answered in its table; round 2 ([ds-13-critique-round-2.md](ds-13-critique-round-2.md)) found 4 blockers, 1 major and 3 minors; R1 to R7 are fixed. F1 is fixed by FE-28 (#217). R8 got no ruling: the title stays as drawn, open for the next prototype session. Round 3 ([ds-13-critique-round-3.md](ds-13-critique-round-3.md)), on the changed frames, found 2 blockers and 2 minors, all fixed.
- **Not provable here.** How the chosen navigator hides the bar on the keyboard; what VoiceOver and TalkBack actually say for a JavaScript tab bar; and whether the Android hyphenation points ("Wettbe-werb") are those the platform picks. The build ticket proves each on device.

## 9. Amendments made on the owner's yes

Made in this pull request after the owner's approval of DS-13 on 2026-12-20, each with an Amended line:

- **Spec version 1.11** (Appendix D lists each change).
- **Spec D9 and §12.1:** the header and tab bar move to the branded column. The stack table's Navigation row names JavaScript tabs.
- **§8.1's title:** "(NativeTabs)" goes.
- **§8.3:** the comment on `(tabs)/_layout.tsx` reads "the app's tab bar".
- **§9.1 item 1:** "the app's header".
- **EXP-01:** "a search field in the header".
- **`docs/design-standards.md` 1.10:** the tab bar and headers leave the native list.
- **DS-03 16.1, 16.2 and 16.7:** each gets a line that DS-13 replaces it (16.7, the header search bar, by decision 10).
- **ADR 0031:** its status reads "Partly superseded by 0133". Left to the PM's fold-in, which accepts ADR 0133.

Amended again on the owner's ruling of 2026-12-20, "iPhone navigation native, Android custom" (spec version 1.12):

- **ADR 0133** is amended in place: Android only; iPhone keeps NativeTabs and the native header with a standard title. Custom chrome on both platforms becomes a rejected alternative.
- **Spec D9, EXP-01, §8.3, §9.1 item 1, §12.1 and the stack table:** stated per platform.
- **`docs/design-standards.md` 1.10:** per platform.
- **DS-03 16.1, 16.2 and 16.7:** stand on iPhone, with the standard title in place of 16.2's large title; replaced by DS-13 on Android.
- **ADR 0031:** "Partly superseded by 0133" now means on Android only. Still left to the PM's fold-in.
