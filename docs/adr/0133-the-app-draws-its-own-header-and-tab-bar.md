# 0133. The app draws its own header and tab bar

| | |
|---|---|
| **Status** | Proposed |
| **Date** | 2026-12-20 |
| **Ticket** | `DS-13` |
| **Requirements** | Spec D9, §8.1, §8.3, §9.1, §12.1, EXP-01, A11Y-01, A11Y-03, A11Y-05, A11Y-07; supersedes in part ADR 0031 |

## Context

ADR 0031 chose NativeTabs for the tab bar and the native stack's header, because spec D9 and §12.1 put the tab bar and headers in the native chrome. DS-03 drew them that way (16.1, 16.2).

On Android the owner found the result off: the header is a white bar with a drop shadow, and the Material navigation bar does not look like the rest of the app. Their direction of 2026-12-20 is a complete redesign: the app's own header and tab bar on iPhone and Android, designed and approved before it is built. DS-13 is that design ([ds-13-header-and-tab-bar.md](../design/ds-13-header-and-tab-bar.md)).

## Decision

1. **The header and the tab bar are branded components, the same on both platforms.** They move from §12.1's native column to its branded one. Explore's header search moves with the header: a native text field (ADR 0110) in the app's own container, since a custom header cannot hold the native header search bar. The rest of the chrome stays native: sheets, menus, pickers, switches, sliders, alerts, text fields, and the push, pop and modal transitions.
2. **The navigators stay native; only their bars change.** Pushes use the native stack, so iOS's edge swipe, Android's back and predictive back, and each platform's transitions stay. Its header is replaced by the app's header component. The tabs use Expo Router's JavaScript tab navigator with the app's tab bar. The build ticket chooses between `expo-router/ui`'s headless tabs and `Tabs` with a `tabBar`, after checking both in the current docs.
3. **No large title.** Every screen's header is one 56 bar. The first card sits higher, so Today's primary keeps its place on the first screen at the largest text (ADR 0115). There is also no collapse to animate.
4. **The tab bar hides while the keyboard is up.** It is absent from everything presented over the tabs: the session, Settings, the results and review screens, and every sheet, menu and alert.
5. **No new tokens.** The parts use existing semantic tokens. The selected tab's shape uses the brand's `cutPaperS` radius.

## Alternatives considered

| Alternative | Why not |
|---|---|
| Keep NativeTabs and the native header, and restyle them | The shadow can be turned off, but Material's bar keeps its own indicator, sizes and type, and iOS 26's bar keeps its glass. The owner asked for a redesign, not a restyle, and neither bar can carry the brand's cut-paper shape or its display face. |
| Custom chrome on Android only, native on iPhone | It means two designs to build, test and keep in step, and the owner asked for both platforms. |
| A floating tab bar (a capsule over the content) | It hides content under it, needs a blur or shadow to separate it, and moves the targets off the bottom edge. A flush bar is calmer and keeps every target at the bottom. |

## Consequences

- iOS loses what its system tab bar gives for free: Liquid Glass, minimise on scroll, and the Large Content Viewer. The labels scale instead, capped at 1.6× and wrapping.
- The build must give the bar its accessibility: the tab bar trait or role, each tab's role, its selected state and its position ("tab, 1 of 3"). Each must be checked with VoiceOver and TalkBack.
- Safe areas come from `react-native-safe-area-context`. The header pads by the top inset and the tab bar by the bottom inset, so the bars' colours run under the status bar, the home indicator and Android's navigation bar.
- ADR 0031's NativeTabs limits no longer bind (five tabs on Android, no change while the app runs). Explore's flag is still read once at launch.
- Amendments, made once the owner approves this design:
  - Spec D9 and §12.1: the header and tab bar join the branded column.
  - §8.1's title: drop "(NativeTabs)".
  - §8.3's layout comment: "the app's tab bar".
  - §9.1 item 1: "the app's header".
  - EXP-01: "a search field in the header"; §12.1's "search bar" leaves the native list.
  - `docs/design-standards.md` 1.10: the tab bar and headers leave the native list.
  - DS-03 16.1 and 16.2: marked as replaced by DS-13.
- Revisit if a platform release adds an accessibility feature to its own bars that the app's bars cannot match.
