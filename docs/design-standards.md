# Design standards

| | |
|---|---|
| **Status** | Draft. The owner's merge of the pull request that adds it is the approval; from then it binds every DS ticket through `CLAUDE.md`'s loop. |
| **Applies to** | The product designer (`PD`) and the UI designer (`UI`) on every DS ticket; the design critique (§6); engineers building a screen from an artboard |
| **Sources** | Spec §4, §5, §9.2, §12, §13, §14, §15.2; roadmap §5 (G1) and §7; ADR 0078 |
| **Final word** | What people do in the prototype sessions (§7). On how a design looks and behaves, a session finding overrules this file, a critique and a designer; where it contradicts the spec, the spec stands until it is amended. |
| **Changes** | 2026-12-10: first version (pull request 118, ADR 0089). 2026-12-14: rule 4.1 lets "Next question" and "Next quiz" pass (DS-04 ruling 15, pull request 165). 2026-12-15: rule 4.1 lets "Filters" pass (DS-06 critique finding 6, pull request 167). 2026-12-20: rule 1.10, the header and the tab bar leave the native list (the owner's approval of DS-13 on 2026-12-20, pull request 215, ADR 0133). 2026-12-20: rule 1.10 per platform, the header and the tab bar native on iPhone with a standard title, DS-13's on Android (the owner's ruling "iPhone navigation native, Android custom", ADR 0133). |

Each rule is written so a reviewer can say pass or fail by looking at the artboards, their annotations and the tokens. A finding cites the rule by its number (for example "1.4") or the requirement ID it protects. Where this file and the spec disagree, the spec wins: report the conflict to the PM.

A rule marked **team default** sets a number or a scope the spec leaves open. The owner can change it by approving a pull request to this file.

## 1. Done for a screen

A screen is done when every line below passes for every artboard of it. "Screen" means one route or sheet of the experience map; "state" means one condition the spec or the experience map names for it.

1. **States.** Every state the ticket's cited spec sections, the §12.9 component rows and the experience map (DS-02) name for this screen has its own artboard: at least default, loading, empty, error, offline and slow, plus each machine state of §10.2 the screen shows. A state the screen cannot reach is listed as "n/a" with the reason.
2. **Themes.** Every state has a light and a dark artboard. The dark artboard uses the dark tonal surfaces, not inverted light values (§12.2). **Team default:** the default state, and every state that carries correct, incorrect or category colour, also has a high-contrast artboard (A11Y-12); every other state meets A11Y-06 in high contrast through the token check of §2.
3. **Largest text.** The default and the densest state of every screen have an artboard at the largest accessibility text size: iOS AX5 and Android's 200% font scale. This covers G1's line that Today, session and results exist at the largest text size. Nothing clips, truncates or overlaps; content text is not capped (§12.3); long questions step down to `title3` and never below `body`; the primary action stays on screen, with content scrolling above it (§9.2, A11Y-03).
4. **Screen reader.** Every artboard carries an annotation layer with the reading order numbered, and each interactive element's role, label and state (A11Y-01). Decorative images are marked hidden; meaningful ones carry their alt text. Grouped elements, such as a card read as one item, are marked as groups. Where the content changes in place, the annotation says where focus goes and what is announced (A11Y-02).
5. **Reduce Motion.** Every animation on the screen has its Reduce Motion version written beside it, following §3.
6. **Touch and reach.** Every target meets A11Y-07. Where the spec lays a screen out (§9.1 Today, §9.2 the session), its layout stands. **Team default** for every other screen: the primary action sits in the lower half of the screen at the default text size on the current iPhone and the low-end Android of §15.1. **Team default:** two adjacent branded targets are at least `sm` apart (8 pt on iOS, 8 dp on Android); native components (1.10) keep the platform's own spacing.
7. **One primary action.** Each state has at most one primary button. It names what happens next, and it is the action the experience map leads to.
8. **Feedback.** Every tappable element has a pressed state and names its haptic token from §12.6. Nothing the player taps waits on the network before it shows a response (spec §5 principle 2, §15.2).
9. **Flow.** Every way into and out of the screen in the experience map ends on an artboard; there are no dead ends. The number of taps from the screen's entry to its primary task is written on the artboard, and is no higher than the experience map's count.
10. **Native in the chrome.** Sheets, menus, pickers, switches, sliders, alerts and text fields are the native components of §12.1, unstyled beyond what the platform allows. On iPhone the header and the tab bar are native too: NativeTabs and the native stack's header, with a standard title and no large title. On Android they are the app's own and follow DS-13 (ADR 0133). Branded styling appears only on the surfaces §12.1 lists as branded.
11. **Tokens and components.** Every colour, spacing, radius, type size, duration and haptic on the artboard is a token, and every element is a §12.9 component or a native component (roadmap §7). Anything else passes §5 first.
12. **Real copy.** Every string is final copy that passes §4. No placeholder text.
13. **Accessibility targets.** Every line of §2 that applies to the screen passes.
14. **Indexed.** Each artboard is listed in the screen index (`docs/design/screens.md`) with the requirement IDs it covers (DS-09, G1).

## 2. Accessibility targets

The spec's requirements, and the check that proves each one in a design. Prove a line on the artboards unless the "Proof" column says otherwise.

| ID | Target | Proof |
|---|---|---|
| A11Y-01 | Role, label and state on every interactive element | The annotation layer (1.4). Custom components list `selected`, `disabled` and the correct or incorrect result. |
| A11Y-02 | Focus moves to the question text; the result is announced | The session artboards annotate the focus move and the announcement in the form "Correct. Paris." |
| A11Y-03 | No clipping up to the largest text size (at least 200%) | The largest-text artboards (1.3). |
| A11Y-04 | Reduce Motion respected; the timer shows remaining time as text | The Reduce Motion notes (§3) and a timer artboard with Reduce Motion on. |
| A11Y-05 | Colour is never the only signal; palettes checked for colour blindness | Correct and incorrect pair colour with an icon (✓ / ✕), text and a haptic; category hues carry an icon and a label (§12.2). Deuteranopia, protanopia and tritanopia simulations of every theme are attached to DS-03. |
| A11Y-06 | Contrast ≥ 4.5:1 for text, ≥ 3:1 for large text and UI components, in all three themes | A contrast table for every text and component token pair in light, dark and high contrast, attached to DS-03. A pair below the line fails. |
| A11Y-07 | Targets ≥ 44×44 pt (iOS) and ≥ 48×48 dp (Android); answer buttons ≥ 56 pt tall | Target sizes annotated on each component in DS-03; spot-measured on each screen (1.6). |
| A11Y-08 | Untimed and Extended settings; timed-only events say so in advance | The timer settings screen; `TimerRing` / `TimerBar` in the extended and hidden states; the entry screen of every timed-only event says it is timed. |
| A11Y-09 | Every drag has an alternative | Each drag interaction's artboard shows its accessibility actions ("move up", "move down") and the tap-to-select-then-place path. |
| A11Y-10 | Image alt text and audio transcripts | Question image slots annotate where alt text is read; the admin wireframes (DS-08) show the required alt-text and transcript fields. |
| A11Y-11 | Hardware keyboard on tablets and the web | Tablet and web artboards show focus order, the visible focus ring and the key hints of §9.2. |
| A11Y-12 | Dyslexia-friendly font, high-contrast theme and larger answer buttons | The settings screen offers all three; the session has artboards with the dyslexia-friendly font and with the larger answer buttons. |
| A11Y-13 | Sound never carries essential information alone | Every sound token in a motion or feedback note is paired with a visible change. |
| A11Y-14 | A release checklist covering VoiceOver, TalkBack, largest text, Reduce Motion, keyboard and forced RTL (once localized) | Not proven in design. DS-11's handoff lists, per screen, the checks the release checklist runs. |

## 3. Motion

1. Every animation is written as: trigger, properties, motion token from §12.5, and its Reduce Motion version. An animation missing one of the four fails.
2. Animations move transform and opacity only (§12.5).
3. Under Reduce Motion, movement becomes a fade of at most 150 ms; there is no parallax and there are no particles; the mascot is a static image (§12.5, §12.8, A11Y-04).
4. The `celebrate` token, `CelebrationLayer` "full" and the `milestone` haptic appear only on a reward the spec names: the reward step of §6, the STK-06 milestones, a level up and a badge.
5. No animation delays the next tap: a transition into the next question fits within 300 ms (§15.2), and a player can act while a celebration plays.
6. **Team default:** while a screen waits for the player (nothing loading, no answer being revealed, no transition or celebration playing), only a loading skeleton, a running timer and the mascot's idle state (§12.8; a static image at MVP, a Rive state machine in V1) move. Nothing else loops.
7. Haptics come from §12.6, at most one per ~100 ms; sounds come from §12.7 and are at most 400 ms long, except `celebrate`.

## 4. Copy

1. Every button and link names its action with a verb ("Play today's quiz", "Send challenge"). "OK", "Submit" and "Continue" alone fail. Exception: the session's "Next question" (spec §9.2's Next) and the results' "Next quiz" (RES-02) pass as written, and so does the filter button's "Filters" (with its count, "Filters · 2"), Material's own label for the control (EXP-04, DS-06).
2. Copy states facts and the next step. Streak, reminder and loss copy tells the player what is true and what they can do, with no blame, false urgency or invented scarcity (spec §5 principle 5).
3. An error says what happened and what the player can do now, in words; it never shows an error code alone.
4. A screen-reader label names the element without its role ("Settings", not "Settings button"); state is announced separately (A11Y-01).
5. Wherever a count or a date appears, the artboard shows the singular and the plural form, formatted as `Intl` would format it (L10N-09).
6. **Team default:** every string still fits when it is 40% longer, and a label of up to 10 characters when it is twice as long. L10N-02 asks for a pseudo-localization build with longer strings but sets no factor; these are the team's.
7. At handoff, every string has an i18n key in the copy spec (L10N-01, DS-11).
8. Copy follows the voice of the brand direction the owner picked in DS-01.

## 5. When a new token or component is allowed

**A new semantic token** is allowed only when all of these hold:

1. No semantic token of §12.2 already carries the meaning.
2. It points at a primitive ramp and passes A11Y-06 in all three themes.
3. It is used by at least two screens or by a component.
4. It is added to DS-03's token set with a one-line reason.

Screens use semantic tokens. Primitive values never appear on a screen, and component tokens only inside their component.

**A new component** is allowed only when all of these hold:

1. No §12.9 component, no new state or variant of one, and no native component of §12.1 does the job.
2. It is used on at least two screens, or the spec names it.
3. It is drawn in every state × light, dark and high contrast × default and largest text, as the gallery will show it (§12.9).
4. The ticket report lists it under "Decisions", so the PM can decide whether §12.9 needs it.

A one-off arrangement of existing components on one screen is a layout, not a component.

## 6. The critique

Before the PM passes a design to the owner, an independent critique checks it against this file. `CLAUDE.md`'s ticket loop sets when it runs.

**The critic** is a fresh session or subagent on a stronger model than the designer's, one tier up (for example Opus to Fable); a designer already on the strongest model gets a critic on the same model in a fresh context. It loads `design:design-critique` and `design:accessibility-review`.

**The brief** holds only: the ticket's roadmap row, the spec sections it cites, this file, the experience map, the screen index and the links to the artboards. It never holds the designer's report, plan, reasoning or open questions, so the critic reaches its own reading. The brief is copied verbatim into the critique file.

**The critique file** is `docs/design/<ticket-id>-critique.md` (for example `ds-04-critique.md`). It holds:

1. The brief.
2. The critic's model, and its session id or the subagent that ran it.
3. A verdict on every numbered rule of §1 to §5, per screen: pass, fail or n/a. A rule left without a verdict means the critique is not finished.
4. The checklist below, answered.
5. A findings table: number, artboard, rule or requirement ID, what fails, severity, and the designer's answer.

The ticket report's Verification line links the critique file.

**Severity.** A **blocker** fails a numbered rule or a requirement. A **major** is a checklist line that fails. A **minor** is the critic's opinion; it must cite a principle of spec §5 or a persona of spec §4, or it is dropped.

**The checklist** (pass or fail for each screen):

- Within five seconds, the artboard shows what the screen is for and what to do next.
- The primary action is the most prominent element, and nothing competes with it (1.7).
- The screen matches its sibling screens: the same component does the same job everywhere, at the same size and in the same place.
- Each persona of spec §4, the accessibility-reliant one included, can complete the screen's task from these artboards alone.
- The session stays within three minutes for a daily (spec §5 principle 1): nothing on the path adds a wait or a tap the experience map doesn't have.
- No state is designed only for the happy path: the empty, error, offline and slow states give the player a way forward.

**The designer's answer.** Each finding is either **fixed**, with a link to the changed artboard, or **answered**, with the reason and its evidence (a spec section, a rule of this file or a session finding). The PM does not pass the design to the owner while a blocker is open. A disagreement the two can't settle goes to the PM; a question of taste goes into the next prototype session's script (§7) when one is due before the decision is needed, and to the owner otherwise.

A revision that changes artboards gets a new critique of the changed screens.

## 7. Real users have the final word

1. The prototype sessions of ADR 0078 (DS-10, at least five people across the personas before G1, one of them relying on a screen reader or large text) and the sessions on real builds in Phase 2 decide design questions. A session finding overrules this file, a critique finding and a designer's choice. Where a finding contradicts the spec, the designer reports it to the PM and the spec stands until the PM and the owner amend it.
2. The DS-10 write-up records what people did: whether they finished the task, the time to the first question against the 30-second target of DS-02, and where they hesitated or tapped the wrong thing. What they said they liked is noted, but it does not overrule a rule.
3. When a session finding contradicts a rule of this file, the screens change, and the rule is amended in a pull request that cites the finding.

## Changing this file

A change goes through a pull request that the owner approves, with a dated entry in the Changes row at the top. A rule that a critique or a session shows to be wrong or unclear is fixed here, not worked around in a ticket.
