import { mathRenderingSchema } from '@repo/contracts';
import type { MathRendering } from '@repo/contracts';
import type { LiteElement } from 'mathjax-full/js/adaptors/lite/Element.js';
import { liteAdaptor } from 'mathjax-full/js/adaptors/liteAdaptor.js';
import { STATE } from 'mathjax-full/js/core/MathItem.js';
import type { MmlNode } from 'mathjax-full/js/core/MmlTree/MmlNode.js';
import { SerializedMmlVisitor } from 'mathjax-full/js/core/MmlTree/SerializedMmlVisitor.js';
import { RegisterHTMLHandler } from 'mathjax-full/js/handlers/html.js';
import { TeX } from 'mathjax-full/js/input/tex.js';
import 'mathjax-full/js/input/tex/ams/AmsConfiguration.js';
import 'mathjax-full/js/input/tex/base/BaseConfiguration.js';
import 'mathjax-full/js/input/tex/color/ColorConfiguration.js';
import 'mathjax-full/js/input/tex/mhchem/MhchemConfiguration.js';
import { mathjax } from 'mathjax-full/js/mathjax.js';
import { SVG } from 'mathjax-full/js/output/svg.js';
import sre from 'speech-rule-engine';
import { ContentRefusal } from './refusal.ts';

const adaptor = liteAdaptor();
RegisterHTMLHandler(adaptor);

const tex = new TeX({
  // No `newcommand`: a \def would outlive its formula. No `html`: \href draws a link (ADR 0022).
  packages: ['base', 'ams', 'mhchem', 'color'],
  formatError: (_jax: unknown, error: Error) => {
    throw error;
  },
});
// fontCache `none` puts every glyph's path in its own drawing, so the same formula is the same string.
const document = mathjax.document('', { InputJax: tex, OutputJax: new SVG({ fontCache: 'none' }) });
const mathml = new SerializedMmlVisitor();

await sre.setupEngine({ locale: 'en', domain: 'clearspeak' });
await sre.engineReady();

// MathJax styles table rules from a page stylesheet, which a lone SVG lacks.
const tableRules: Record<string, string> = {
  solid: 'stroke-width="70"',
  dashed: 'stroke-width="70" stroke-dasharray="140"',
  dotted: 'stroke-width="70" stroke-dasharray="0,140" stroke-linecap="round"',
};

/** A `math` block's LaTeX as the SVG a device draws and the words a screen reader says. */
export function renderMath(latex: string): MathRendering {
  const refusal = (reason: unknown): ContentRefusal =>
    new ContentRefusal(`The formula "${latex}" can't be rendered: ${String(reason)}`);
  // tex.reset() doesn't forget a colour, so a name defined here would colour a later formula.
  if (latex.includes(String.raw`\definecolor`)) throw refusal('it defines a colour.');
  let drawn: MathRendering;
  let speech: string;
  try {
    tex.reset(); // labels are kept between conversions otherwise
    const svg = adaptor.firstChild(
      document.convert(latex, { display: true }) as LiteElement,
    ) as LiteElement;
    const ex = (name: string): number =>
      Number.parseFloat(adaptor.getAttribute(svg, name) as string);
    tex.reset();
    drawn = {
      latex,
      svg: adaptor
        .serializeXML(svg)
        .replace(
          / class="mjx-(solid|dashed|dotted)"/g,
          (_, rule: string) => ` ${tableRules[rule] ?? ''}`,
        )
        .replace(/ data-frame="true"/g, ' data-frame="true" fill="none"'),
      widthEx: ex('width'),
      heightEx: ex('height'),
    };
    speech = sre.toSpeech(
      mathml.visitTree(document.convert(latex, { display: true, end: STATE.CONVERT }) as MmlNode),
    );
  } catch (error) {
    // MathJax's TexError is not an Error, so its message is read by shape.
    throw refusal((error as { message?: unknown }).message);
  }
  // MathJax can draw what the grammar refuses, such as a \tag: the grammar decides (ADR 0022).
  const parsed = mathRenderingSchema.safeParse(drawn);
  if (!parsed.success) {
    const [issue] = parsed.error.issues;
    throw refusal(`${issue?.path.join('.') ?? ''}: ${issue?.message ?? ''}`);
  }
  // Speech the contract has no room for is left out, and a device reads the LaTeX.
  const spoken = mathRenderingSchema.safeParse({ ...drawn, speech });
  return spoken.success ? spoken.data : parsed.data;
}
