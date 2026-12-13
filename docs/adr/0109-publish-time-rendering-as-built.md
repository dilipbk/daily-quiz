# 0109. Publish-time rendering as built: MathJax 3 with speech, Shiki, sharp and R2

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-13 |
| **Ticket** | `BE-04` |
| **Requirements** | Spec §11.3, §15.2 (question image payload), A11Y-10; ADRs 0022, 0059, 0063, 0090; `docs/plans/BE-04.md` D5 to D8; `docs/research/BE-04-publish-rendering-spike.md` |

## Context

ADR 0063 chose MathJax, Shiki and `sharp`. ADR 0022 wrote the SVG grammar from MathJax 3's documentation and asked BE-04 to run real output through it first. ADRs 0022 and 0063 left open what a screen reader reads for a formula, and the owner ruled on 2026-12-13: include MathJax's own speech if it is cheap, otherwise read the LaTeX. The spike's measurements and sources are in the research note; versions were checked on npm on 2026-12-13.

## Decision

1. **Math is `mathjax-full` 3.2.2,** with the `base`, `ams`, `mhchem` and `color` packages, display mode and `fontCache: 'none'`.
   - Real output passes the grammar with no change to its lists. Two string rewrites are needed: a table rule's `class` becomes the stroke attributes MathJax would otherwise take from a page stylesheet, and a frame gets `fill="none"`.
   - `newcommand` is not loaded, so `\def` is refused: a macro would outlive its formula. `html` is not loaded, so `\href` is refused. `\definecolor` is refused for the same reason as `\def`: the reset below doesn't forget a colour.
   - A drawing over the contract's 200,000 characters is refused, and the refusal names `svg`. Every glyph is its own path, so a dense formula reaches that well inside the 2,000 characters of LaTeX a block may hold: 166 fractions do.
   - The TeX state is reset before each conversion, so a label or a number never carries over.
   - The grammar has the last word: `\tag` and `\fcolorbox` draw markup it refuses, and the formula is refused at publish.
   - MathJax 4.1.3 was run and not chosen: twice the size, an asynchronous font load, and `mhchem` arrows that need a further font package. npm marks 3.2.2 deprecated in favour of 4.
2. **Math carries speech.** `speech-rule-engine` 4.1.6 is already a dependency of `mathjax-full`, so it adds nothing to the image. A math rendering gains an optional `speech` field in `contracts`: ClearSpeak, in English. A device reads it, and falls back to the LaTeX when it is absent. Speech over the field's 2,000 characters is left out rather than refusing the formula. Chemistry reads poorly ("normal H sub 2").
3. **Code is Shiki 4.6.1's tokenizer (`@shikijs/primitive`) with the JavaScript regex engine** and ten grammars: bash, c, css, html, java, javascript, json, python, sql and typescript. A theme gives each of `contracts`' token kinds a colour of its own, and the kind is read back from the colour. A language with no grammar refuses the publish and names the ten. `@shikijs/core` is not used: it also builds HTML, and its tree packages brought `@types/*` into the production image, which ADR 0090 forbids. The `.pnpmfile.cjs` hook strips `@types/hast` from `@shikijs/primitive` and `@shikijs/types` 4.6.1 for the same reason.
4. **Images are `sharp` 0.35.6:** AVIF at quality 50 and WebP at quality 75, at 480, 800 and 1200 pixels, with a `thumbhash` placeholder.
   - An original must be a still PNG, JPEG or WebP, at least 1,200 pixels wide and at most 24 million pixels. Output carries no EXIF, ICC or XMP.
   - **The gate:** a variant over 150,000 bytes refuses the publish, and nothing of that image is uploaded or stored. All of a question's math and code, its explanation's included, render before any image, and images go one at a time, so an image that passed before a later one was refused stays in the bucket under its hash, where the next publish finds it. "150 KB" is read as the smaller of its two meanings. There is one quality per format and no ladder.
5. **R2 through `aws4fetch` 1.0.20,** behind a `MediaStore` of `get` and `put` with a memory twin for tests and the seed.
   - A variant's key is `images/<assetId>/<sha256 of the original>/<width>.<format>`, so what is at a key never changes and a changed original is a new set of files. A publication keeps the addresses it was published with.
   - An original is read from `originals/<assetId>`. Nothing puts one there yet: a question with an image stays a draft until P4 records its licence (ADR 0082).
   - No retries and a 15 s timeout: a failed publish is refused, and its reviewer runs it again.
   - Tests never reach a bucket. The signed request is checked against a local server, and `media:probe` proves real settings on the day a bucket exists (FND-07b). Each run of the probe leaves one `probe/<timestamp>` object behind.
6. **The renderers load on first use,** by dynamic import, so the API's start loads none of them.
7. **Audio is refused at publish** until a ticket builds it.

## Alternatives considered

| Alternative | Why not |
|---|---|
| MathJax 4 | See decision 1. Revisit when 3 stops installing or a formula needs 4. |
| An author's own description on the math block | A change to `content-blocks`, which is stored for years, for text a tool writes well enough for most formulas. |
| Shiki's scope explanations mapped by a prefix table | The theme does the same matching inside Shiki, with its own precedence rules. |
| The AWS SDK | Tens of megabytes in the image for two requests. |
| A quality ladder that retries a heavy variant | A picture that only fits when degraded should be replaced by its author. |
| MinIO in the test run | A second container on every `pnpm verify`. |

## Consequences

- Rendered output is part of a publication. Upgrading a library changes only what is published afterwards.
- The image grows by 43 MB. The Dockerfile removes what is never loaded: `mathjax-full`'s `es5`, `ts` and `components` folders and the speech rules of every language but English, about 31 MB. An amd64 build measured 373 MB on 2026-12-13, up from 330, and CI measured 372 MB on the merged head, so the accepted size (ADR 0090) is 372 MB and the image budget 397 MB. The owner ruled on 2026-12-13: trim first, then raise the budget to the measured size. The smoke renders a formula and loads `sharp` inside the image, so a file removed in error fails there.
- WebP at 1,200 pixels passed the limit on a grainy synthetic picture in the spike, so some photographs will be refused. The limit was measured on synthetic pictures only.
- R2 has not accepted a signed request from this code: that is proven in FND-07b.
- FE-04 reads `speech` for a formula and confirms the three widths against the question card.
- Token kinds are approximate: the grammars decide, and a kind the app doesn't know draws as plain.
