# 0126. Durations are written by messages, not `Intl` units

| | |
|---|---|
| **Status** | Proposed |
| **Date** | 2026-12-18 |
| **Ticket** | `FE-02c` |
| **Requirements** | `L10N-09`, `DLY-04` |

## Context

Today's countdown ("7 hr, 42 min") and the result's time ("1 min, 40 sec", spoken "1 minute, 40 seconds") are durations. The design system and the DS-04 copy table name `Intl.DurationFormat` for them.

A probe on React Native 0.88.1's Hermes (hermes-engine 260318099.0.5), in the iOS 26 simulator runtime on 2026-12-18, found:

- `Intl.DurationFormat` and `Intl.ListFormat` are missing.
- `Intl.NumberFormat` with `style: 'unit'` ignores the unit: 7 hours comes out as "25,200s", 42 minutes as "2,520 seconds".
- Numbers, percents, plurals and dates are right.

A polyfill for `Intl.DurationFormat` (FormatJS) needs `Intl.ListFormat` and a working unit `Intl.NumberFormat`, so it brings two more polyfills and their locale data.

## Decision

A duration is one ICU message per form, in the locale files: `duration.shown.hours`, `duration.shown.minutes`, `duration.spoken.hours` and `duration.spoken.minutes`. `formatDuration` in `apps/mobile/src/lib/i18n/duration.ts` splits the milliseconds into two whole units and passes them to the message. `Intl` still writes each number and picks each plural, so this meets `L10N-09`. The notes on the DS-03 boards and in `docs/design/checks/ds-04/copy.tsv` that name `Intl.DurationFormat` are superseded on this point; the words they show stay.

## Alternatives considered

| Alternative | Why not |
|---|---|
| FormatJS polyfills for `DurationFormat`, `ListFormat` and unit `NumberFormat` | Three polyfills and their locale data for two strings, loaded before the first screen |
| `Intl.NumberFormat` units joined by hand | Wrong on iOS Hermes today, as the probe shows |
| Fixed English strings | Fails `L10N-09`, and every locale would need code |

## Consequences

- A translator writes each duration form as a whole message, with the order and separators the language needs.
- A new duration form, such as days, is a new message, not a new option.
- Revisit when Hermes ships `Intl.DurationFormat` on both platforms: the four messages can then give way to it, and the tests in `duration.test.ts` still state the wanted output.
