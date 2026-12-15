# 0120. Component icons are SVG paths; native chrome keeps platform symbols

| | |
|---|---|
| **Status** | Proposed |
| **Date** | 2026-12-15 |
| **Ticket** | `FE-02a` (issue #63) |
| **Requirements** | Spec §12.1, §12.8; A11Y-06 |

## Context

The design system's components carry small marks: a tick, a cross, an offline sign, a spinner. Spec §12.1 puts these components in the branded column, so a mark must look the same on iPhone, Android and the web. The platform symbol sets can't promise that: SF Symbols exist only on Apple's systems, and Material Symbols are a font. FE-01 found on the tab bar that Android's high-contrast text setting outlines every glyph of a font, which turns a Material Symbol into a blob.

## Decision

A design-system component draws its icons as SVG paths with `react-native-svg`, from one map in `apps/mobile/src/design-system/components/icon.tsx`. The paths are the ones the design checks draw (`IC` in `docs/design/checks/ds-04/lib.mjs`), on a 24-unit grid with a 2.4-unit round stroke. An icon is decorative: it is hidden from the screen reader, and the words beside it are the label.

Native chrome (tab bars, headers, menus and system sheets) keeps SF Symbols on iOS and Material Symbols on Android, as spec §12.8 says.

## Alternatives considered

- **`expo-symbols` everywhere.** One API, but two different drawings of each mark, and the Android set stays a font.
- **An icon font of our own.** Any font meets the same high-contrast text problem on Android.
- **Pictures (PNG or `expo-image` SVG).** They can't take a theme colour without a tint pass, and they add an asset for each mark.

## Consequences

- A new mark is one line in the map, copied from the design checks. The map grows with FE-02b and FE-02c.
- Icons take any theme colour and survive Android's high-contrast text and iOS Increase Contrast.
- The app draws two icon families: its own inside components and the platform's in native chrome. The designs already draw them that way.
- Android's tab icons are still Material Symbols and still blur in high contrast; that is native chrome, and goes to the proposed shell ticket.
