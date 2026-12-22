# 0134. Android's tabs are Expo Router's JavaScript tabs with the app's own bar, chosen by a platform layout file

| | |
|---|---|
| **Status** | Proposed |
| **Date** | 2026-12-20 |
| **Ticket** | `FE-27` (issue #216) |
| **Requirements** | Spec D9, §8.1, §8.3, §9.1, §12.1, EXP-01, CHL-03, A11Y-01, A11Y-03, A11Y-05, A11Y-07; ADRs 0031, 0110, 0133 |

## Context

ADR 0133 gives Android the app's own header and tab bar (DS-13) and keeps NativeTabs and the native header on iPhone, with a standard title on both. It left two choices to this ticket: how to split the platforms, and which JavaScript tab navigator carries Android's bar. Both were checked against the installed expo-router 58.0.32.

## Decision

1. **A platform layout file splits the tabs.** `(tabs)/_layout.android.tsx` holds Android's tabs. `(tabs)/_layout.tsx` stays NativeTabs: it serves iOS and is the fallback the router requires beside a platform file. `_layout.web.tsx` is unchanged.
2. **Android uses `Tabs` from `expo-router/js-tabs` with a custom `tabBar`.** The bar emits `tabPress` as the default bar does, so a tap on the selected tab pops its stack to the root and `useScrollToTop` scrolls the root. `href: null` hides Explore while its flag is off. Each tab keeps its stack and its deep link.
3. **One set of screen options, two renderers.** Stacks set the standard options (`title`, `headerRight`, `headerSearchBarOptions`). On Android a shared `header` renders them in the app's header; on iPhone the native header does. No screen asks for a large title.
4. **Explore's search on Android is a mode of the app's header**, a native text field (ADR 0110) fed by the same `headerSearchBarOptions` callbacks as iPhone's native search bar. No route is added.
5. **The scrolled divider is a screen option** set when the scroll offset crosses 0, so the header renders once per crossing.
6. **Compete's badge counts the first page of `to_play` challenges at a limit of 10**: 1 to 9, then "9+". On iPhone it is NativeTabs' badge, the system red; on Android DS-13's ink badge.
7. **Android's bar hides itself on the keyboard** with `react-native-keyboard-controller`'s events, because `tabBarHideOnKeyboard` works only in the default bar.

## Alternatives considered

| Alternative | Why not |
|---|---|
| `expo-router/ui` headless `Tabs`, `TabList`, `TabTrigger`, `TabSlot` | It sets no tab role or selected state, and its triggers leave the re-tap to us. `Tabs` with a `tabBar` draws as freely with less code. |
| One layout with `Platform.OS` branches | Two navigators in one file, and NativeTabs' Android props kept alive for nothing. |
| A search route on Android | A second screen for what iPhone does in the header, and two APIs for Explore. |
| A shared store for the scroll offset | A render per frame or a new store; the option changes only at 0. |

## Consequences

- Android's tab bar and header are components in the design system (`TabBar`, `AppHeader`, `HeaderButton`) and shown in the gallery.
- NativeTabs' limits (ADR 0031) no longer bind on Android; Explore's flag is still read once at launch on both.
- The PNG tab icons go; iPhone uses SF Symbols, Android the design system's icons.
- Revisit if expo-router's JavaScript tabs drop the custom `tabBar`, or if NativeTabs gains a way to draw DS-13 on Android.
