import { blockLimits } from '@repo/content-blocks';
import { codeRenderingSchema, mathRenderingSchema } from '@repo/contracts';
import { describe, expect, it } from 'vitest';
import { ContentRefusal } from '../src/content/refusal.ts';
import { renderCode } from '../src/content/render-code.ts';
import { renderMath } from '../src/content/render-math.ts';

describe('renderMath (spec §11.3, ADR 0022)', () => {
  it.each([
    String.raw`\frac{a+b}{c}`,
    String.raw`\sum_{i=1}^{n} i^2`,
    String.raw`\begin{pmatrix} a & b \\ c & d \end{pmatrix}`,
    String.raw`\ce{2H2 + O2 -> 2H2O}`,
    String.raw`\begin{array}{|c|c|} \hline a & b \\ \hline \end{array}`,
    String.raw`\text{a < b & "c"}`,
  ])('renders %s inside the SVG grammar', (latex) => {
    const rendering = renderMath(latex);
    expect(mathRenderingSchema.parse(rendering)).toEqual(rendering);
    expect(rendering.latex).toBe(latex);
  });

  it('says a formula in words for a screen reader', () => {
    const { speech } = renderMath(String.raw`\frac{a+b}{c}`);
    expect(speech).toBe('the fraction with numerator a plus b and denominator c');
  });

  it('gives table rules a stroke of their own, since a lone SVG has no stylesheet', () => {
    const { svg } = renderMath(String.raw`\begin{array}{c} a \\ \hline b \end{array}`);
    expect(svg).toContain('stroke-width="70"');
  });

  it('renders the same formula to the same string', () => {
    expect(renderMath('x^2')).toEqual(renderMath('x^2'));
  });

  it.each([
    String.raw`\href{https://example.com}{x}`,
    String.raw`\frac{a}{`,
    String.raw`\def\a{\a}\a`,
    String.raw`x \tag{1}`,
    String.raw`\definecolor{zz}{RGB}{255,0,0} x`,
  ])('refuses %s', (latex) => {
    expect(() => renderMath(latex)).toThrow(ContentRefusal);
  });

  it('keeps nothing from one formula to the next', () => {
    renderMath(String.raw`x \label{q}`);
    expect(renderMath(String.raw`x \label{q}`)).toBeDefined();
    expect(() => renderMath(String.raw`\definecolor{zz}{RGB}{255,0,0} x`)).toThrow(ContentRefusal);
    expect(renderMath(String.raw`\color{zz}{x}`).svg).not.toContain('#ff0000');
  });

  it('leaves out speech the contract has no room for, and still draws the formula', () => {
    const rendering = renderMath(String.raw`a\ne `.repeat(140) + 'b');
    expect(mathRenderingSchema.safeParse(rendering).success).toBe(true);
    expect(rendering.speech).toBeUndefined();
  });

  it('refuses the longest formula a block may hold when its drawing is too big, naming the field', () => {
    const latex = String.raw`\frac{a}{b}+`.repeat(166) + 'x';
    expect(latex.length).toBeLessThanOrEqual(blockLimits.latexLength);
    expect(() => renderMath(latex)).toThrow(/svg: Too big/);
  });
});

describe('renderCode (spec §11.3, ADR 0022)', () => {
  it('tokenizes a listing into kinds that spell the source', () => {
    const source = 'const n = 1;\n\n// done\n';
    const rendering = renderCode({ language: 'typescript', source });
    expect(codeRenderingSchema.parse(rendering)).toEqual(rendering);
    expect(rendering.lines[0]?.[0]).toEqual({ text: 'const', kind: 'keyword' });
    expect(rendering.lines[1]).toEqual([]);
    expect(rendering.lines[2]?.[0]?.kind).toBe('comment');
  });

  it('refuses a language it has no grammar for, and names the ones it has', () => {
    expect(() => renderCode({ language: 'cobol', source: 'x' })).toThrow(ContentRefusal);
    expect(() => renderCode({ language: 'cobol', source: 'x' })).toThrow(/python/);
  });
});
