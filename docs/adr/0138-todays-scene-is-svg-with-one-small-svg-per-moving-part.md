# 0138. Today's scene is drawn with SVG, one small `Svg` for each part that moves

| | |
|---|---|
| **Status** | Proposed |
| **Date** | 2026-12-23 |
| **Ticket** | `FE-30` (issue #227) |
| **Requirements** | §9.1, §12.5, §12.8, §15.1, §15.2, A11Y-04; ADRs 0035, 0137 |

**No real phone has been measured.** This decision rests on reading the library's source and on simulators, which use the Mac's processor. The plan put a test on a cheap Android phone first. On 2026-12-23 the owner said "dont worry about real phone test now", so the scene is built without it.

## Context

Today is one full-page picture (ADR 0137), and Octo will breathe, blink and sway in it. On Android, `react-native-svg` 15.16 paints a whole `Svg` into one bitmap again whenever anything inside it changes, and iPhone redraws the whole view too. One big `Svg` with moving parts would repaint the full page on every frame.

## Decision

1. We draw the scene with `react-native-svg`. Each part that will move is its own small `Svg` inside an animated view: the eight arms, the eight held things, the body, the eyes and the sea. Only the view moves, by transform and opacity, so nothing inside an `Svg` changes while Today waits. The parts that never move share one `Svg`.
2. The art stays data, apart from the drawing: `today-art.ts` holds paths with colour names, `armGeo` gives an arm's outlines, and `placeScene` says where the picture goes. None of them imports a renderer. Parts can then be joined, or the renderer changed, without touching the art.

## Alternatives considered

| Alternative | Why not |
|---|---|
| One `Svg` for the whole scene | It repaints the full page on every frame of movement |
| Skia, already installed | ADR 0035 keeps it for confetti and share cards. It is the second fallback |
| A picture file for each state | 11 subjects, four themes and many states, and nothing in it could move |
| Rive | V1 (§12.8) |

## Consequences

- **Numbers still owed,** from a release build on a phone of the Galaxy A14 class (§15.1), over 60 seconds:
  - 60 frames a second while Octo idles, and no frame over 50 ms;
  - Today can be tapped within 2.0 s of a cold start, for 3 starts in 4 (§15.2);
  - memory under 300 MB.
- **If a number is missed,** in this order: join parts so that fewer move; draw the scene with Skia, which amends ADR 0035; keep Octo still on slow phones. The PM brings the owner the measured numbers before the last one.
- The still scene is whole without movement, so each fallback changes how it moves, not what it shows.

### Revisit if

- the phone test misses a number, or an update of `react-native-svg` repaints only what changed.
