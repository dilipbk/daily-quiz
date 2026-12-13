# BE-04. Publish-time rendering: MathJax, Shiki, sharp, ThumbHash and R2

| | |
|---|---|
| **Ticket** | `BE-04`. A research spike: no product code |
| **Date** | 2026-12-13 |
| **Decision record** | None yet. Feeds the BE-04 plan and ADR 0022's open consequences |
| **Read first** | ADR 0022 (Decision 5 and 6, Consequences); `packages/contracts/src/svg.ts`, `src/published.ts`; `apps/api/Dockerfile` |

## Summary

- **Math: MathJax 3, `mathjax-full` 3.2.2.** Its real output passes `svgProblem` with **no change to the grammar's lists**, given `fontCache: 'none'`, a three-line rewrite of table rules, and no `newcommand` package. MathJax 4.1.3 gives the same grammar results but is twice the size, needs an asynchronous font preload, and draws mhchem arrows wrongly without one more font package.
- **Speech text is a few lines and adds nothing to the install:** `speech-rule-engine` is already a dependency of `mathjax-full`. About 30 ms to set up, 3 to 12 ms a formula. Chemistry reads poorly.
- **Code: Shiki 4.6.1**, core API, JavaScript regex engine, ten grammars, and a theme whose colours stand for kinds. All samples pass `codeRenderingSchema`. An unknown language falls back to plain lines.
- **Images: sharp 0.35.6.** No install script, prebuilt binaries for darwin-arm64 and linux-x64 glibc (the API image is Debian trixie, glibc). Six variants of a 1600x1200 picture take 0.3 to 0.6 s. A 150,000-byte cap holds for AVIF at 1200 wide on everything but pure noise; WebP at 1200 wide can pass it on a grainy picture.
- **Placeholder: `thumbhash` 0.1.1.** 28 base64 characters measured; the schema allows 128.
- **Storage: `aws4fetch` 1.0.20** signs for R2 with Node 26's own `fetch` and `crypto.subtle`. R2 documents `If-None-Match: *` on PutObject, answering 412. Signing was run against a local server only: no R2 credentials were used.

## How this was researched

Versions come from `npm view <pkg> version dist-tags time.modified` on 2026-12-13. Behaviour comes from running each library on Node 26.13.1 (`pnpm exec node`, macOS arm64) in a scratch folder, with `svgProblem`, `mathRenderingSchema`, `codeRenderingSchema` and `imageAssetSchema` imported from this worktree. Where a claim was read and not run, it says so. Sizes are `du -sh` of an `npm install` on macOS arm64.

Not run: anything inside the Docker image, anything against a real R2 bucket, a real photograph (fixtures are synthetic), Shiki's `includeExplanation` route, and MathJax 4 with its mhchem font extension.

---

## 1. Math: LaTeX to SVG

### Versions

| Package | Version | Published | Size installed |
|---|---|---|---|
| `mathjax-full` | 3.2.2 (`latest`) | 2022-06-08 | 50 MB with its 7 dependencies (40 MB itself, 8 MB `speech-rule-engine`) |
| `@mathjax/src` | 4.1.3 (`latest`) | 2026-07-03 | 109 MB with 15 dependencies (44 MB itself, 50 MB `@mathjax/mathjax-newcm-font`) |

### Recommended code (MathJax 3, run)

```ts
import { mathjax } from 'mathjax-full/js/mathjax.js';
import { TeX } from 'mathjax-full/js/input/tex.js';
import { SVG } from 'mathjax-full/js/output/svg.js';
import { liteAdaptor } from 'mathjax-full/js/adaptors/liteAdaptor.js';
import { RegisterHTMLHandler } from 'mathjax-full/js/handlers/html.js';
import 'mathjax-full/js/input/tex/base/BaseConfiguration.js';
import 'mathjax-full/js/input/tex/ams/AmsConfiguration.js';
import 'mathjax-full/js/input/tex/mhchem/MhchemConfiguration.js';
import 'mathjax-full/js/input/tex/color/ColorConfiguration.js';

const adaptor = liteAdaptor();
RegisterHTMLHandler(adaptor);
const tex = new TeX({
  // No `newcommand` (a \def would outlive its formula), no `html`, `require` or `autoload`.
  packages: ['base', 'ams', 'mhchem', 'color'],
  formatError: (_jax: unknown, error: Error) => {
    throw error;
  },
});
const doc = mathjax.document('', { InputJax: tex, OutputJax: new SVG({ fontCache: 'none' }) });

/** MathJax styles table rules from a stylesheet that a lone SVG lacks: write them as attributes. */
const tableRule: Record<string, string> = {
  solid: 'stroke-width="70"',
  dashed: 'stroke-width="70" stroke-dasharray="140"',
  dotted: 'stroke-width="70" stroke-dasharray="0,140" stroke-linecap="round"',
};

/** Throws a TexError (`.id`, `.message`) for LaTeX that MathJax refuses. */
export function renderMath(latex: string): { svg: string; widthEx: number; heightEx: number } {
  tex.reset(); // labels and equation numbers are kept between formulas otherwise
  const svg = adaptor.firstChild(doc.convert(latex, { display: true })) as never;
  const ex = (name: string) => Number.parseFloat(adaptor.getAttribute(svg, name));
  return {
    svg: adaptor
      .serializeXML(svg)
      .replace(/ class="mjx-(solid|dashed|dotted)"/g, (_, kind: string) => ` ${tableRule[kind]}`)
      .replace(/ data-frame="true"/g, ' data-frame="true" fill="none"'),
    widthEx: ex('width'),
    heightEx: ex('height'),
  };
}
```

`doc.convert` returns an `<mjx-container>`; its first child is the one `<svg>`. The whole module loads in about 0.3 s including Node's start, and 200 renders of a Gaussian integral took 97 ms. The same LaTeX gives the same string on every call.

### What each choice is for

| Choice | Why | Evidence |
|---|---|---|
| `fontCache: 'none'` | No ids, no `<use>`, no `xlink`. With `'local'` the ids carry a counter (`MJX-8-TEX-N-20`), so the same formula gives a different string on each call. `'local'` with `localID: ''` is also stable (`MJX-TEX-N-20`) and passes. | Run. `svg.js` `OPTIONS`, `svg/FontCache.js` line 25 |
| Not `'global'` | Every `<use>` then points outside the drawing. | Run: `A <use> must point at a shape defined in the drawing, and "#MJX-TEX-I-1D44E" is none.` |
| No `newcommand` | With it, `\def\foo{x}` in one call left `\foo` defined in the next. Without it, `\def` and `\newcommand` throw `Undefined control sequence`. | Run |
| `tex.reset()` | With `ams`, a second `a \tag{1}\label{q}` threw `Label 'q' multiply defined`. | Run |
| `formatError` throws | The default draws an `merror` node into the SVG instead. | Read: `input/tex.js` `OPTIONS` |
| No `html`, `require`, `autoload` | `\href`, `\class`, `\style`, `\cssId` and `\require{html}` all throw `Undefined control sequence`. | Run |
| The two `replace` calls | See "Table rules" below. | Run, and drawn |

### Results through `svgProblem`

37 formulas, MathJax 3 with the code above. "OK" means `svgProblem` returned `null` and `mathRenderingSchema` parsed.

| Formula | Result |
|---|---|
| `\frac`, `\sqrt[3]`, `\sum` and `\int` with limits, `pmatrix`, `aligned`, `cases`, `\text{...}` (with `<`, `&`, `"`), Greek, `\vec`, `\overline`, `\underbrace`, `\binom`, `\boxed`, `\left( \right)`, `\mathbb`, `\mathcal`, `a \\ b`, empty | OK |
| `\ce{H2O}`, `\ce{2H2 + O2 -> 2H2O}`, `\ce{^{14}_{6}C}`, `\ce{A <=> B}` | OK |
| `\color{red}{x}`, `\textcolor{#00ff00}{y}`, `\colorbox{yellow}{a}` | OK |
| `\text{日本語 ünï}` | OK. Characters outside the font become `<text font-family="serif" font-size="884px">`, and their width is a guess |
| `array` with `\|`, `\hline`, `\hdashline`, and a full frame | OK after the rewrite; refused before it |
| `equation` environment, `\label` | OK, unnumbered |
| `\fcolorbox{red}{blue}{b}` | **Refused** |
| `a = b \tag{1}` | **Refused** |
| 40-row `aligned` of sums and fractions | **Refused** with `fontCache: 'none'` (352,526 units); OK with `'local'` (100,374) |
| `\href`, `\class`, `\style`, `\cssId`, `\require{html}`, `\unicode`, `\cancel`, `\bbox`, an unknown macro | Thrown: `TexError`, id `UndefinedControlSequence` |
| `\frac{a}{` | Thrown: id `MissingCloseBrace` |
| `a } b` | Thrown: id `ExtraCloseMissingOpen` |

**Macro loop.** With `newcommand` loaded, `\def\a{\a}\a` and `\def\a{\a\a}\a` threw `TexError` id `MaxMacroSub1` in about 1 ms. The limits are `maxMacros: 1000` (`input/tex/base/BaseConfiguration.js`) and `maxBuffer: 5 * 1024` (`input/tex.js`). Without `newcommand` an author can't define a macro at all.

### Every distinct `svgProblem` message

MathJax 3 and 4 gave the same list.

| Message | Cause | What to do |
|---|---|---|
| `The attribute "class" is not allowed.` | Table rules: `<line data-line="v" class="mjx-solid">`, `class="mjx-dashed"`, and `<rect data-frame="true" class="mjx-solid">` | Rewrite to attributes already in the list (the code above). No grammar change |
| `A style may not set "border".` | `\fcolorbox`: `<g data-mml-node="mpadded" style="border: 2px solid red;">`. The border is also drawn as four `<polygon>`s | Leave refused. An author sees it at publish |
| `A style may not set "min-width".` | `\tag`: the root is `<svg style="…; min-width: 14.587ex;" width="100%">` with no `viewBox`, two nested `<svg>`s and `id="mjx-eqn:1"`. `widthEx` reads as 100 | Leave refused. A tagged equation has no size of its own |
| `A <use> must point at a shape defined in the drawing…` | `fontCache: 'global'` only | Never use `'global'` |
| `It is too long.` | Very long formulas, sooner with `fontCache: 'none'` | Leave refused, or use `'local'` with `localID: ''` |

**Elements seen:** `svg`, `g`, `path`, `rect`, `line`, `polygon`, `text`; with `fontCache: 'local'` also `defs` and `use`. **Attributes seen:** `style` (only `vertical-align`, bar the two refusals), `xmlns`, `xmlns:xlink`, `width`, `height`, `role`, `focusable`, `viewBox`, `stroke`, `fill`, `stroke-width`, `transform`, `d`, `x`, `y`, `x1`, `y1`, `x2`, `y2`, `points`, `font-size`, `font-family`, `id`, `xlink:href`, `preserveAspectRatio`, `data-*`. All are in `allowedElements` and `allowedAttributes` already. **Nothing has to be added.**

### Table rules need the rewrite even where the grammar passes

MathJax draws table rules and frames with no width of their own and sets it from a page stylesheet (`output/svg/Wrappers/mtable.js`, `styles`): `stroke-width: 70px; fill: none` for `line[data-line]` and `rect[data-frame]`, `stroke-dasharray: 140` for `.mjx-dashed`, and `stroke-linecap: round; stroke-dasharray: 0,140` for `.mjx-dotted`. A lone SVG has no stylesheet, so under the root's `stroke-width="0"` a rule is invisible and a frame would fill solid. The rewrite writes the same values as attributes. Checked by drawing the result with librsvg (through sharp): solid and dashed rules and the frame appear. The dotted form was not exercised.

One more stylesheet rule is lost and left alone: `stroke-width: 3` on glyphs (`Wrappers/TextNode.js`), so glyphs are a hair thinner than on a MathJax web page.

### MathJax 4 (run, not recommended)

`@mathjax/src` 4.1.3 with the same packages and `await output.font.loadDynamicFiles()` once at start (81 ms) gave the same passes and the same three refusals. No `tabindex` and no extra `<svg>` appeared on this path; those come from the accessibility and line-breaking components, which a direct `doc.convert` doesn't load. Differences:

- Without the preload, `\text{…}` with unusual characters, `\mathbb` and `\left\{` throw `MathJax retry -- an asynchronous action is required`. So the pure function needs an asynchronous start.
- `\ce{A -> B}` printed `Invalid variant: -mhchem` and drew the arrow as an empty `<text>`. It needs `@mathjax/mathjax-mhchem-font-extension` 4.1.3, which was not tried.
- `a \\ b` breaks the line in 4; MathJax 3 sets it on one line.
- Every group carries `data-latex="…"`, which the grammar allows and which grows the string.
- Ids are `MJX-1-NCM-…` and the font is New Computer Modern, not TeX.

Version 3.2.2 is in maintenance: it was published on 2022-06-08 and is still the `latest` tag of `mathjax-full`. The reasons to take it anyway are the synchronous API, half the size, working mhchem, and that the grammar was written from it.

### Speech text

`speech-rule-engine` 4.1.6 is installed by `mathjax-full` itself (8.0 MB, plus `@xmldom/xmldom` 452 KB, `wicked-good-xpath` 76 KB and `commander` 228 KB), so speech adds nothing to the install. Run:

```ts
import { SerializedMmlVisitor } from 'mathjax-full/js/core/MmlTree/SerializedMmlVisitor.js';
import { STATE } from 'mathjax-full/js/core/MathItem.js';
import sre from 'speech-rule-engine';

const visitor = new SerializedMmlVisitor();
await sre.setupEngine({ locale: 'en', domain: 'clearspeak' });
await sre.engineReady();

export function speak(latex: string): string {
  const mathml = visitor.visitTree(doc.convert(latex, { display: true, end: STATE.CONVERT }));
  return sre.toSpeech(mathml);
}
```

Set-up took 29 to 32 ms; a formula 3 to 12 ms.

| LaTeX | ClearSpeak |
|---|---|
| `\frac{a+b}{c}` | the fraction with numerator a plus b and denominator c |
| `\sum_{i=1}^{n} i^2 = \frac{n(n+1)(2n+1)}{6}` | the sum from i equals 1 to n of i squared equals n times open paren n plus 1 close paren times open paren 2 n plus 1 close paren over 6 |
| `\int_{0}^{\infty} e^{-x^2}\,dx = \frac{\sqrt{\pi}}{2}` | the integral from 0 to normal infinity of e raised to the exponent negative x squared end exponent d x equals the fraction with numerator the square root of pi and denominator 2 |
| `\begin{pmatrix} a & b \\ c & d \end{pmatrix}` | the 2 by 2 matrix Row 1: a b Row 2: c d |
| `\ce{2H2 + O2 -> 2H2O}` | 2 normal H of sub 2 plus normal O sub 2 long right arrow 2 normal H of sub 2 normal O |

**Verdict: a few lines and small.** It needs one asynchronous set-up call. Chemistry is read as math and is poor; MathSpeak (`domain: 'mathspeak'`) is the wordier alternative ("StartFraction a plus b Over c EndFraction"). The registry's `latest` tag for `speech-rule-engine` points at `5.0.0-rc.5`, a release candidate: stay on the 4.x that `mathjax-full` resolves.

---

## 2. Code: Shiki

`shiki` 4.6.1 (published 2026-12-07). The umbrella package is 22 MB with 44 dependencies. Installing only `@shikijs/core`, `@shikijs/engine-javascript` and `@shikijs/langs` at 4.6.1 is 16 MB (11 MB of it every grammar in `@shikijs/langs`) and drops the themes and the Oniguruma wasm.

**Recommended: (b), a theme whose colours stand for kinds.** TextMate's own matching then picks the most specific scope, the table stays short, and neighbouring tokens of one kind arrive merged. Route (a), `includeExplanation`, was read in the types and not run: it returns a scope stack per token, and the specificity rules would be ours to write.

```ts
import { createHighlighterCoreSync } from '@shikijs/core';
import { createJavaScriptRegexEngine } from '@shikijs/engine-javascript';
import bash from '@shikijs/langs/bash';
import c from '@shikijs/langs/c';
import css from '@shikijs/langs/css';
import html from '@shikijs/langs/html';
import java from '@shikijs/langs/java';
import javascript from '@shikijs/langs/javascript';
import json from '@shikijs/langs/json';
import python from '@shikijs/langs/python';
import sql from '@shikijs/langs/sql';
import typescript from '@shikijs/langs/typescript';
import { codeTokenKinds, type CodeTokenKind } from '@repo/contracts';

// TextMate scopes for each kind. A later row wins a tie, and a longer scope always beats a shorter one.
const scopes: Record<Exclude<CodeTokenKind, 'plain'>, string[]> = {
  punctuation: ['punctuation', 'meta.brace'],
  variable: ['variable', 'entity.other.attribute-name', 'support.type.property-name', 'meta.object-literal.key'],
  operator: ['keyword.operator'],
  keyword: ['keyword', 'storage', 'entity.name.tag', 'keyword.operator.new', 'keyword.operator.expression', 'keyword.operator.logical.python', 'keyword.operator.wordlike'],
  type: ['entity.name.type', 'entity.name.class', 'entity.other.inherited-class', 'support.type', 'support.class', 'storage.type.primitive', 'storage.type.built-in'],
  function: ['entity.name.function', 'support.function', 'meta.function-call.generic'],
  constant: ['constant', 'support.constant', 'variable.other.constant', 'variable.other.enummember'],
  number: ['constant.numeric'],
  string: ['string', 'punctuation.definition.string', 'constant.character.escape'],
  comment: ['comment', 'punctuation.definition.comment'],
};

// Shiki speaks colours, so each kind gets a colour of its own and is read back from it.
const colourOf = (kind: CodeTokenKind) => `#0000${codeTokenKinds.indexOf(kind).toString(16).padStart(2, '0')}`;
const kindOf = new Map<string, CodeTokenKind>(codeTokenKinds.map((kind) => [colourOf(kind), kind]));
const theme = {
  name: 'kinds',
  type: 'dark' as const,
  colors: { 'editor.foreground': colourOf('plain'), 'editor.background': '#ffffff' },
  tokenColors: Object.entries(scopes).map(([kind, scope]) => ({
    scope,
    settings: { foreground: colourOf(kind as CodeTokenKind) },
  })),
};

const highlighter = createHighlighterCoreSync({
  themes: [theme],
  langs: [bash, c, css, html, java, javascript, json, python, sql, typescript],
  engine: createJavaScriptRegexEngine(),
});

export type Token = { text: string; kind: CodeTokenKind };

/** A language Shiki has no grammar for comes back as plain lines. */
export function tokenize(language: string, source: string): Token[][] {
  if (!highlighter.getLoadedLanguages().includes(language)) {
    return source.split('\n').map((text) => (text === '' ? [] : [{ text, kind: 'plain' }]));
  }
  // An authored source holds no carriage return (content-blocks refuses it), and Shiki would drop one.
  return highlighter
    .codeToTokensBase(source, { lang: language, theme: 'kinds', tokenizeTimeLimit: 500 })
    .map((line) =>
      line
        .filter((token) => token.content !== '')
        .map((token) => ({ text: token.content, kind: kindOf.get(token.color?.toLowerCase() ?? '') ?? 'plain' })),
    );
}
```

Run results:

- `codeRenderingSchema.parse({ language, source, lines })` passed for samples in all ten languages, for a source of blank lines only, a single space, tabs, a trailing newline, and 3,999 characters on one line.
- All eleven kinds appeared across the samples.
- **Unknown language** (`rust`, and Shiki's own `text`): the guard returns plain lines, and the schema passes. Without the guard `codeToTokensBase` throws for a language that isn't loaded (read, not run).
- Loaded names include the grammars' aliases: `js`, `cjs`, `mjs`, `ts`, `cts`, `mts`, `py`, `sh`, `shell`, `zsh`, `shellscript`.
- **Carriage returns.** Shiki splits on `\r?\n` and drops the `\r`, so a CRLF source fails the schema's exact-match rule. The authored code block already refuses `\r` (checked against `blockSchema`), so nothing more is needed.
- Timing: the first use of a grammar compiles it (TypeScript 85 ms, HTML 70 ms, SQL 32 ms); later calls are well under 1 ms for these sizes. Module load is about 0.3 s including Node's start.
- Kinds are approximate where a grammar is: Java's `String` comes out `keyword`, Python's bare names `plain`, `new Map` a `function`.

The JavaScript engine converts each grammar's Oniguruma patterns to native `RegExp` and by default throws on one it can't convert; Shiki's docs say all built-in languages are supported since 3.9.1.

---

## 3. Images: sharp

`sharp` 0.35.6 (published 2026-11-28), libvips 8.18.8. 28 MB installed on macOS arm64, of which 8.4 MB is a wasm fallback that npm brought along; under pnpm the install is `sharp`, `@img/colour`, `@img/sharp-darwin-arm64` and `@img/sharp-libvips-darwin-arm64` (18 MB) only.

**Build approval.** `sharp`'s `package.json` has no `install` script. `pnpm add sharp@0.35.6` in an empty project printed no ignored-build warning and `require('sharp')` worked (run with pnpm 11.28.12, outside this workspace). No `allowBuilds` entry is needed. The Dockerfile's `--ignore-scripts` is therefore harmless.

**Linux.** `@img/sharp-linux-x64` 0.35.6 declares `libc: glibc` and `glibc >= 2.28` and pulls `@img/sharp-libvips-linux-x64` 1.3.5 (18.9 MB unpacked). The runtime image is `debian:trixie-slim`, which is glibc. Not run in the image.

```ts
import sharp from 'sharp';

const inputFormats = ['png', 'jpeg', 'webp'];
const open = (input: Buffer) => sharp(input, { limitInputPixels: 24_000_000, failOn: 'error' });

/** Throws on a file sharp can't read, on one over the pixel limit, and on any format but PNG, JPEG or WebP. */
export async function readImage(input: Buffer) {
  const { format, width, height, pages } = await open(input).metadata();
  if (!inputFormats.includes(format) || (pages ?? 1) > 1) throw new Error(`Unsupported image: ${format}`);
  return { format, width, height };
}

/** Never larger than the original. Output carries no EXIF, ICC or XMP: sharp drops them unless asked. */
export async function encodeVariant(input: Buffer, width: number, format: 'avif' | 'webp') {
  const resized = open(input).rotate().resize({ width, withoutEnlargement: true });
  const encoded = format === 'avif' ? resized.avif({ quality: 50 }) : resized.webp({ quality: 75 });
  const { data, info } = await encoded.toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height, bytes: info.size };
}
```

Run results:

| Input | Result |
|---|---|
| GIF, AVIF (reported as `heif`), SVG | Thrown by the format check |
| Random bytes | `Input buffer contains unsupported image format` |
| Empty buffer | `Input Buffer is empty` |
| 6000x5000 PNG | `Input image exceeds pixel limit` |
| PNG cut in half | **`metadata()` succeeds**; the encode throws `vipspng: libpng read error`. Only a full decode proves a file is sound |
| 64 px wide, asked for 480 | Stays 64 wide |
| JPEG carrying EXIF (284 bytes) and an ICC profile (480 bytes) | AVIF and WebP outputs report no `exif`, `icc` or `xmp` |

`metadata()` gives the size as stored, before EXIF orientation. `.rotate()` with no argument applies the orientation, so take a rotated picture's width and height from an output's `info`.

### Time and size, 1600x1200 input, AVIF quality 50 and WebP quality 75, effort 4

| Fixture | Six variants in turn | At once | AVIF 480 / 800 / 1200 (bytes) | WebP 480 / 800 / 1200 (bytes) |
|---|---|---|---|---|
| Smooth (grain 0) | 276 ms | 117 ms | 5,334 / 9,298 / 15,337 | 8,520 / 14,814 / 22,606 |
| Photo-like (grain 24) | 368 ms | 192 ms | 5,103 / 9,752 / 18,730 | 8,788 / 16,756 / 37,750 |
| Grainy (grain 60) | 587 ms | 356 ms | 5,913 / 24,179 / 101,691 | 11,834 / 48,416 / **196,324** |
| Noise (grain 255) | 1,479 ms | 1,107 ms | 31,020 / 122,393 / **338,430** | 49,064 / **190,890** / **532,212** |

So a 150,000-byte cap is realistic for AVIF at every width for anything short of noise, and for WebP on ordinary pictures; a grainy picture passes it in WebP at 1200 wide. These are synthetic pictures: a real photograph was not measured. sharp's own defaults are AVIF quality 50 and WebP quality 80.

### Deterministic fixtures

sharp's `create: { noise }` draws fresh random numbers, so build the pixels with a seeded generator instead. The same call gave byte-identical PNGs twice.

```ts
/** A deterministic test picture: soft colour waves, plus `grain` (0 to 255) of seeded noise. */
export function fixture(width: number, height: number, grain: number): Promise<Buffer> {
  let seed = 1;
  const random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  const raw = Buffer.alloc(width * height * 3);
  for (let y = 0, i = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      for (let c = 0; c < 3; c++, i++)
        raw[i] = Math.max(0, Math.min(255, 128 + 100 * Math.sin(x / (40 + 30 * c)) * Math.cos(y / (55 + 20 * c)) + grain * (random() - 0.5)));
  return sharp(raw, { raw: { width, height, channels: 3 } }).png().toBuffer();
}
```

`fixture(1600, 1200, 24)` lands clearly below the cap at 1200 wide (18,730 and 37,750 bytes) and `fixture(1600, 1200, 255)` clearly above (338,430 and 532,212). Avoid grain 60: it straddles the cap. The encoded sizes belong to this libvips build, so a test should assert "under" and "over", never an exact figure.

## 4. Placeholder: ThumbHash

`thumbhash` 0.1.1, MIT, ESM, no dependencies, 24 KB. Published 2023-03-22, with nothing since; the format is fixed, so that reads as finished, not abandoned.

```ts
import { rgbaToThumbHash } from 'thumbhash';

/** At most 100 px a side, as ThumbHash requires. */
export async function thumbhash(input: Buffer): Promise<string> {
  const { data, info } = await open(input).rotate().resize(100, 100, { fit: 'inside' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return Buffer.from(rgbaToThumbHash(info.width, info.height, data)).toString('base64');
}
```

Run: 28 base64 characters for each 4:3 fixture (for example `4AcCBYB3h3eIiIh3d4iIjxeNgA/2`), well inside the schema's 128. A full `imageAssetSchema` object built from six variants and this hash parsed.

## 5. Storage: aws4fetch and R2

`aws4fetch` 1.0.20 (published 2024-08-28), 80 KB, no dependencies. It uses the global `fetch` and `crypto.subtle` and ran on Node 26.13.1 with no polyfill.

```ts
import { AwsClient } from 'aws4fetch';

const r2 = new AwsClient({ accessKeyId, secretAccessKey, service: 's3', region: 'auto' });
const endpoint = `https://${accountId}.r2.cloudflarestorage.com`;

/** Writes the object only if the key is free: R2 answers 412 when it is taken. */
async function putNew(key: string, body: Uint8Array, contentType: string): Promise<boolean> {
  const response = await r2.fetch(`${endpoint}/${bucket}/${key}`, {
    method: 'PUT',
    body,
    headers: { 'Content-Type': contentType, 'Cache-Control': 'public, max-age=31536000, immutable', 'If-None-Match': '*' },
  });
  if (response.status === 412) return false;
  if (!response.ok) throw new Error(`R2 PUT ${response.status}`);
  return true;
}

async function get(key: string): Promise<Uint8Array | null> {
  const response = await r2.fetch(`${endpoint}/${bucket}/${key}`);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`R2 GET ${response.status}`);
  return new Uint8Array(await response.arrayBuffer());
}
```

- **Run against a local HTTP server, not R2.** The request arrived with `Authorization: AWS4-HMAC-SHA256 Credential=…/auto/s3/aws4_request, SignedHeaders=cache-control;host;if-none-match;x-amz-content-sha256;x-amz-date`, `x-amz-content-sha256: UNSIGNED-PAYLOAD` and `if-none-match: *`. `Content-Type` is sent but not signed. Whether R2 accepts the signature was not tested.
- **Conditional write.** Cloudflare's S3 compatibility page marks `If-Match`, `If-Modified-Since`, `If-None-Match` and `If-Unmodified-Since` as supported on PutObject, and says that with `If-None-Match: *` a write evaluated while the object exists "fails with `412 PreconditionFailed`". It also says the region is `auto`.
- The library reads `service` and `region` from an `*.r2.cloudflarestorage.com` host by itself (`dist/aws4fetch.esm.mjs`, line 251); passing them is for clarity and for a test double.
- It retries up to 10 times by default (`retries`, line 39). Pass a buffer, never a stream, so a retry can send the body again.

---

## What did not work, in one place

- MathJax 3 with `newcommand`: macros leak between calls. Fixed by leaving the package out.
- MathJax 3 with `fontCache: 'local'` and no `localID`: output changes from call to call.
- MathJax 3 table rules and frames: invisible or filled without the rewrite.
- `\tag` and `\fcolorbox`: refused by the grammar, and left so.
- MathJax 4: needs an asynchronous preload, and mhchem arrows need a further font package.
- A truncated PNG passes `metadata()`.
- A CRLF source can't round-trip through Shiki. The authored schema already refuses it.

## Sources

- npm registry, `npm view` on 2026-12-13: `mathjax-full`, `mathjax`, `@mathjax/src`, `@mathjax/mathjax-newcm-font`, `@mathjax/mathjax-mhchem-font-extension`, `speech-rule-engine`, `shiki`, `sharp`, `@img/sharp-linux-x64`, `@img/sharp-libvips-linux-x64`, `thumbhash`, `aws4fetch`.
- `mathjax-full` 3.2.2 source: `js/output/svg.js` (options), `js/output/svg/FontCache.js`, `js/output/svg/Wrappers/mtable.js`, `TextNode.js`, `merror.js` (styles), `js/input/tex.js` (`maxBuffer`, `formatError`), `js/input/tex/base/BaseConfiguration.js` (`maxMacros`).
- `@shikijs/types` 4.6.1, `dist/index.d.mts` (`includeExplanation`, `tokenizeTimeLimit`); Shiki, "RegExp Engines": https://shiki.style/guide/regex-engines
- sharp, "Installation": https://sharp.pixelplumbing.com/install and "Output options": https://sharp.pixelplumbing.com/api-output
- `aws4fetch` 1.0.20 source, `dist/aws4fetch.esm.mjs`.
- Cloudflare R2, "S3 API compatibility": https://developers.cloudflare.com/r2/api/s3/api/
- Spike scripts (scratch, not kept): `/private/tmp/claude-501/s/872649695936/scratchpad/spike/` (`mj3/final.ts`, `mj3/speech.ts`, `mj4/mj4.ts`, `shikimin/code.ts`, `sharp/img.ts`, `misc/r2.ts`).
