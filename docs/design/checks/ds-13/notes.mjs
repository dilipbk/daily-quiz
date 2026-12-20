// Notes shared by the DS-13 boards.
export const HEAD = {
  'Role, label, state': 'The title is a heading, level 1 (“Today, heading”). Today’s date is plain text read after it. Header buttons have a label without their role (4.4): “Streak: 12 days. Not played yet today.”, “Profile”, “Enter a code”, “Settings”.',
  'Targets': 'Every header button is 48 × 48 on both platforms (above 44 pt and 48 dp), 8 apart. The bar is at least 56 tall under the status bar, Today’s with its date line too.',
  'Thumb reach': 'The header holds no primary action: the primary of every screen stays in the lower half, in the content or pinned above the tab bar (1.6). Profile is also a tab, and Enter a code is also on the empty Inbox; Settings and the streak are reached only from the header, a 48 target at the top. Both platforms’ one-handed modes (iOS Reachability, Android one-handed mode) bring it down.',
  'Largest text': 'Title, date and button labels grow with the text, capped at 1.6× as chrome (DS-03 decision 7); icons keep their size (24 in icon buttons, 20 in the capsule and the field); the flame grows with the count, 18 to 29. A title wraps, never truncates, and the bar grows. When the title and the buttons do not fit on one line the buttons move to a second line, at the end (1.3d).',
  'Status bar': 'The header’s `bg` runs up under the status bar (edge to edge on both). The app asks for dark status bar content on light and high contrast light, light content on dark and high contrast dark.',
  'Motion': 'None at rest. Scrolling past 0: the divider fades in (opacity, `fast`); back to 0: it fades out.',
  'Reduce Motion': 'The divider’s fade is already 150 ms and only opacity: unchanged.',
  'Pressed': 'Every header button, as every button in DS-03 (13.1): a 12% veil of its own ink (text.primary) over it (a 40 disc behind an icon, the avatar’s own disc, the chip, the capsule, the search button) and 0.98 scale, in at press (`instant`), out at lift (`fast`). In high contrast also a 2 inner outline of text.primary. Reduce Motion: the veil only (2.4, 2.6 to 2.9).',
  'Haptics and sound': 'Header buttons: `selection`. No sound.',
  'Tokens': 'bg, text.primary (also the 12% pressed veil), text.secondary, border (divider: 1, 2 in high contrast), border.strong (outlines of the chip, the capsule and the search field: 1, 2 in high contrast), surface.sunken (the search field and the avatar), focus.ring, streak.lit and streak.inactive (the flame); type title2 and footnote, capped 1.6×.',
};
export const TABN = {
  'Tab bar': 'Read last: “Today, tab, 1 of 3, selected”, “Compete, tab, 2 of 3”, “Profile, tab, 3 of 3” (iOS adds “tab” and the position from the tab bar trait; Android from the tab role). Detail on board 3.',
};
export const TAB = {
  'Role, label, state': 'The bar is a tab bar (iOS tab bar trait, Android tab list); each item a tab with its selected state: “Today, tab, 1 of 3, selected”. A badge is read after the label: “Compete, tab, 2 of 3, 2 challenges for you to play” (“1 challenge for you to play”). The icon is hidden.',
  'Selected': 'The ink cut-paper shape behind the icon (56 × 32, radius cutPaperS 17 13 18 12), the icon in brand.contrast, the label in text.primary at 700. Unselected: outline icon and label in text.secondary at 600. Selection reads in greyscale by shape and weight, not colour (A11Y-05).',
  'Targets': 'Each tab is its whole share of the bar × 64: about 123 × 64 with three tabs on a 402 iPhone, 90 × 64 with four. Above 44 pt and 48 dp. 8 between tabs (1.6, `sm`).',
  'Thumb reach': 'The bar is the bottom of the screen, in the natural thumb zone on both phones; nothing in it needs a stretch.',
  'Behaviour': 'Tap another tab: shows its stack where the player left it. Tap the selected tab: pops its stack to the root; at the root, scrolls to the top. The bar never hides on scroll.',
  'Scroll to the top': 'Trigger: a tap on the selected tab at its root. Property: the list’s scroll offset, by the platform’s own animated scroll (iOS scroll-to-top, Android smooth scroll), no token of ours. Reduce Motion: the offset jumps to 0 with no animation, and focus stays on the tab.',
  'Largest text': 'Labels grow with the text, capped at 1.6× (12 to 19) as chrome, and wrap to a second line, breaking between words or at a hyphenation point (soft hyphens in the strings), never cut; a word wider than its tab breaks as a last resort (`overflow-wrap: break-word`). The bar grows. Icons stay 24; the badge grows to 32. No Large Content Viewer: the labels are readable at 1.6× and the full name is in the label.',
  'Motion': 'Selecting a tab: the new shape fades in (opacity, `fast`) and scales from 0.9 to 1 (`snappy` spring); the old one fades out (`fast`). No shape slides between tabs. The screens swap at once, as both platforms do. Pressed: the 12% veil of text.primary in the shape behind an unselected icon and 0.98 scale (`instant` in, `snappy` out), as DS-03 13.1; in high contrast the shape also gets a 2 outline of text.primary. Reduce Motion: the veil only.',
  'Reduce Motion': 'Fades only, at most 150 ms; no scale on press or selection.',
  'Haptics and sound': '`selection` when the selected tab changes; none on a tap of the selected tab. No sound.',
  'Tokens': 'surface (bar), brand (selected shape and badge), brand.contrast (icon on the shape, badge figures), text.primary (also the 12% pressed veil), text.secondary, border (2 top edge in high contrast only), focus.ring; radius cutPaperS; type caption, capped 1.6×.',
};
