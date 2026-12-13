# 0110. The platform text field is a native component

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-13 |
| **Ticket** | `DS-05` (issue #51) |
| **Requirements** | ONB-04, ONB-06, ONB-07, §12.1, §12.9; design standards 1.10, 1.11 and §5; DS-03 open point 12 |

## Context

Onboarding and accounts need typed text in three places: the birth year (ONB-06), the email for a magic link (ONB-04) and a chosen username (ONB-07). Spec §12.9 lists no text input, and §12.1's native list (tab bar, headers, sheets, menus, pickers, switches, sliders, alerts, search bar) names none. Design standards 1.11 allows only §12.9 components and native components, and §5 asks a new component to be drawn in every state, theme and text size first. DS-03 found the same gap for the `type_answer` question type (open point 12). The owner accepted the proposal in DS-05's plan on 2026-12-13.

## Decision

**The platform's own single-line text field counts as a native component under §12.1: `@expo/ui`'s field (on Android, its Jetpack Compose `OutlinedTextField`), or React Native's `TextInput` where `@expo/ui` has none, styled no further than the platform allows.** The app passes its label, keyboard type, autofill hint and error text; the platform keeps its look, caret, selection and keyboard.

## Alternatives considered

| Alternative | Why not |
|---|---|
| A branded `TextField` component in §12.9 | Text entry is chrome, not content (§12.1). A branded field would have to be drawn in every state, theme and size in DS-03 first, and it would still fight each platform's autofill, selection and keyboard behaviour |
| A birth-year wheel picker, and no typed text in onboarding | A wheel always shows a year, which breaks the neutral age screen (ONB-06), and email and username still need a field |

## Consequences

- §12.9's list of native components gains a line for the text field at the PM's fold-in. DS-05 draws it on Android only, as Material's outlined field. On Android that field is `@expo/ui`'s Jetpack Compose `OutlinedTextField`, which has a label, supporting and error text and a keyboard type; React Native's `TextInput` is a plain underlined field there and would need hand styling ([research](../research/ds-05-android-text-field.md)). The iPhone look comes with the iOS phase.
- Its label sits above the field, never only as placeholder text, and an error is written below it in words that say what to change (design standards 4.3).
- `type_answer` (§7.4) can use the same field when DS-04 draws it.
- Revisit if the prototype sessions (ADR 0078) show players missing the field, or if a branded surface ever needs typed text.
