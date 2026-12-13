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
  ])('refuses %s', (latex) => {
    expect(() => renderMath(latex)).toThrow(ContentRefusal);
  });

  it('keeps nothing from one formula to the next', () => {
    renderMath(String.raw`x \label{q}`);
    expect(renderMath(String.raw`x \label{q}`)).toBeDefined();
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
