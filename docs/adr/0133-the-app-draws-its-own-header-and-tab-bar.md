# 0133. Android gets the app's own header and tab bar; iPhone keeps the native ones

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-20 |
| **Ticket** | `DS-13` |
| **Requirements** | Spec D9, §8.1, §8.3, §9.1, §12.1, EXP-01, A11Y-01, A11Y-03, A11Y-05, A11Y-07; supersedes ADR 0031 in part, on Android only |

> Partly superseded by ADR 0137 (2026-12-22): Today has no header on either platform, and Android's tab bar floats. The header on every other screen stands, and so does iPhone's NativeTabs. It takes effect with the ticket that builds the new Today.

## Context

ADR 0031 chose NativeTabs for the tab bar and the native stack's header, because spec D9 and §12.1 put the tab bar and headers in the native chrome. DS-03 drew them that way (16.1, 16.2).

On Android the owner found the result off: the header is a white bar with a drop shadow, and the Material navigation bar does not look like the rest of the app. Their direction of 2026-12-20 asked for a redesign. DS-13 drew the app's own header and tab bar, the same on iPhone and Android ([ds-13-header-and-tab-bar.md](../design/ds-13-header-and-tab-bar.md)), and the owner approved it that day.

Later on 2026-12-20 the owner ruled "iPhone navigation native, Android custom". On iPhone, both the header and the tab bar stay native, with a standard title (no large title) on every screen. Android gets DS-13 as drawn.

## Decision

1. **Android: the header and the tab bar are the app's own, as DS-13 draws them.** On Android they move from §12.1's native column to its branded one. Explore's header search moves with the header: a native text field (ADR 0110) in the app's own container, since a custom header cannot hold the native header search bar (DS-13 decision 10).
2. **iPhone: the header and the tab bar stay native.** The tabs are NativeTabs and the header is the native stack's header, as ADR 0031 chose; ADR 0031 still holds on iOS. Explore's search is the native header search bar (DS-03 16.7). Compete's badge is the system's red badge (the owner's ruling of 2026-12-20), not DS-13's ink badge.
3. **No large title, on either platform.** On iPhone every screen's native header uses the standard title. On Android every header is DS-13's one bar, at least 56 tall. The first card sits higher, so Today's primary keeps its place on the first screen at the largest text (ADR 0115, FE-28). There is also no collapse to animate.
4. **The navigators stay native everywhere.** Pushes use the native stack on both platforms, so iOS's edge swipe, Android's back and predictive back, and each platform's transitions stay. On Android the stack's header is replaced by the app's header component, and the tabs use Expo Router's JavaScript tab navigator with the app's tab bar. The build ticket chooses between `expo-router/ui`'s headless tabs and `Tabs` with a `tabBar`, after checking both in the current docs.
5. **The tab bar is absent from everything presented over the tabs**: the session, Settings, the results and review screens, and every sheet, menu and alert. On Android it also hides while the keyboard is up (DS-13 decision 7). On iPhone the tab bar does whatever NativeTabs does while the keyboard is up; the app adds nothing.
6. **No new tokens.** Android's parts use existing semantic tokens; the selected tab's shape uses the brand's `cutPaperS` radius. The rest of the chrome stays native on both platforms: sheets, menus, pickers, switches, sliders, alerts, text fields, and the push, pop and modal transitions.

## Alternatives considered

| Alternative | Why not |
|---|---|
| The app's own header and tab bar on both platforms (DS-13 as approved) | The owner's ruling: iPhone keeps the platform's own bars, with Liquid Glass, minimise on scroll and the Large Content Viewer, which the app's bars would have to give up or rebuild. |
| Keep NativeTabs and the native header on Android, and restyle them | The shadow can be turned off, but Material's bar keeps its own indicator, sizes and type. The owner asked for a redesign, not a restyle, and the bar cannot carry the brand's cut-paper shape or its display face. |
| A floating tab bar on Android (a capsule over the content) | It hides content under it, needs a blur or shadow to separate it, and moves the targets off the bottom edge. A flush bar is calmer and keeps every target at the bottom. |
| Keep iPhone's large title | At the largest text it pushes Today's primary below the first screen (FE-28, #217). |

## Consequences

- Two chrome implementations, one per platform, to build, test and keep in step. The build ticket (FE-27) picks how to split them, for example platform-specific layout files, after checking the current Expo Router docs.
- iPhone keeps what its system bars give for free: Liquid Glass, minimise on scroll, and the Large Content Viewer.
- Android's bars need their own accessibility: the tab list role, each tab's role, its selected state and its position ("tab, 1 of 3"), checked with TalkBack. Labels scale, capped at 1.6× and wrapping.
- On Android, safe areas come from `react-native-safe-area-context`. The header pads by the top inset and the tab bar by the bottom inset, so the bars' colours run under the status bar and Android's navigation bar.
- ADR 0031's NativeTabs limits still bind on iOS (no change to the tabs while the app runs) and stop binding on Android. Explore's flag is read once at launch on both.
- Amendments, made with the owner's ruling of 2026-12-20:
  - Spec D9 and §12.1: on Android the header and tab bar join the branded column; on iPhone they stay native.
  - §8.3's layout comment and §9.1 item 1: per platform.
  - EXP-01: the native header search bar on iPhone, a search field in the app's header on Android.
  - `docs/design-standards.md` 1.10: per platform.
  - DS-03 16.1, 16.2 and 16.7: stand on iPhone, with a standard title in place of 16.2's large title; replaced by DS-13 on Android.
  - DS-13: its iPhone boards are superseded; its Android boards stand.
- Revisit if Android gains an accessibility feature in its own bars that the app's bars cannot match, or if the two implementations drift.
