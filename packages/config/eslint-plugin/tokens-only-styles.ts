import type { Rule } from 'eslint';

import {
  asNode,
  attributeExpression,
  attributeName,
  calleeName,
  fixedParts,
  is,
  outcomes,
  propertyName,
  quote,
  staticValue,
  type Node,
} from './ast.ts';

/**
 * Roadmap §7 and CS-12: colours, spacing, radii and typography come from `@repo/design-tokens`
 * through the Unistyles theme. A governed style property may hold a theme value, never a
 * literal; a colour literal may appear nowhere in app code (ENG-09, ADR 0102).
 */

type Kind = 'colour' | 'spacing' | 'radius' | 'typography' | 'shadow';

const typography = new Set(['fontSize', 'lineHeight', 'letterSpacing', 'fontFamily', 'fontWeight']);
const gaps = new Set(['gap', 'rowGap', 'columnGap']);
const shadows = new Set(['boxShadow', 'shadowRadius', 'textShadowRadius']);

function kindOf(name: string): Kind | undefined {
  if (/color$/i.test(name) || name === 'stroke' || name === 'fill') return 'colour';
  if (/^(padding|margin)/.test(name) || gaps.has(name)) return 'spacing';
  // A shadow's blur is a shadow value, not a corner radius.
  if (shadows.has(name)) return 'shadow';
  if (name.endsWith('Radius')) return 'radius';
  if (typography.has(name)) return 'typography';
  return undefined;
}

/** Literals that carry no design decision: nothing, auto, the colour keywords, an SVG paint server. */
function isNeutral(kind: Kind, name: string, value: string | number): boolean {
  switch (kind) {
    case 'colour':
      return (
        value === 'transparent' ||
        value === 'currentColor' ||
        value === 'none' ||
        (typeof value === 'string' && /^\s*url\(/i.test(value))
      );
    case 'spacing':
      return value === 0 || value === 'auto';
    case 'radius':
      return value === 0;
    case 'typography':
      return name === 'letterSpacing' && value === 0;
    case 'shadow':
      return value === 'none';
  }
}

/** `#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa`, `rgb()`, `rgba()`, `hsl()`, `hsla()`. */
const colourLiteral =
  /^\s*(?:#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})|(?:rgba?|hsla?)\([^)]*\))\s*$/i;

/** A template that builds a colour: `` `#${hex}` ``, `` `rgba(0, 0, 0, ${opacity})` ``. */
const colourTemplateStart = /^\s*(?:#[\da-f]*|(?:rgba?|hsla?)\(.*)$/i;

const platformColours = new Set(['PlatformColor', 'DynamicColorIOS']);

/**
 * What a style value is made of: its outcomes, both sides of a subtraction, and each branch of
 * a `Platform.select({ … })`. `theme.space(2) + 4` yields the 4.
 */
function styleValues(node: Node): Node[] {
  return outcomes(node).flatMap((outcome) => {
    if (is(outcome, 'BinaryExpression') && outcome.operator === '-') {
      return [...styleValues(outcome.left), ...styleValues(outcome.right)];
    }
    if (is(outcome, 'CallExpression') && calleeName(outcome) === 'select') {
      const [branches] = outcome.arguments;
      if (is(branches, 'ObjectExpression')) {
        return branches.properties.flatMap((branch) =>
          is(branch, 'Property') ? styleValues(branch.value) : [],
        );
      }
    }
    return [outcome];
  });
}

/** The value a style writes out: a literal, or a template's fixed text when it holds any. */
function writtenValue(node: Node): string | number | undefined {
  const value = staticValue(node);
  if (value !== undefined || !is(node, 'TemplateLiteral')) return value;
  const fixed = fixedParts(node);
  return /\S/.test(fixed) ? fixed : undefined;
}

/** A colour written out (`'#fff'`) or built in a template (`` `#${hex}` ``). */
function isColour(node: Node): boolean {
  const value = staticValue(node);
  if (typeof value === 'string') return colourLiteral.test(value);
  if (!is(node, 'TemplateLiteral')) return false;
  const [first] = node.quasis;
  return first !== undefined && colourTemplateStart.test(first.value.cooked ?? first.value.raw);
}

const rule: Rule.RuleModule = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Style colours, spacing, radii, typography and shadows come from @repo/design-tokens, never literals.',
    },
    schema: [],
    messages: {
      colour:
        'Raw colour {{value}} in `{{property}}`. Take colours from @repo/design-tokens through the Unistyles theme (theme.colors.*). Roadmap §7, CS-12.',
      spacing:
        'Raw spacing {{value}} in `{{property}}`. Take spacing from @repo/design-tokens through the Unistyles theme. Roadmap §7, CS-12.',
      radius:
        'Raw radius {{value}} in `{{property}}`. Take radii from @repo/design-tokens through the Unistyles theme. Roadmap §7, CS-12.',
      typography:
        'Raw typography value {{value}} in `{{property}}`. Take font sizes, line heights, letter spacing, weights and families from @repo/design-tokens through the Unistyles theme. Roadmap §7, CS-12.',
      shadow:
        'Raw shadow {{value}} in `{{property}}`. Take shadows from @repo/design-tokens through the Unistyles theme. Roadmap §7, CS-12.',
      colourLiteral:
        'Colour literal {{value}}. Colours live only in @repo/design-tokens; read them through the Unistyles theme (theme.colors.*). Roadmap §7, CS-12.',
      platformColour:
        '{{value}} names a platform colour outside the tokens. Put it in @repo/design-tokens and read it through the Unistyles theme. Roadmap §7, CS-12.',
    },
  },
  create(context) {
    // Literals already reported against their property, and platform-colour calls being
    // reported whole, so the colour check below doesn't report the same text twice.
    const claimed = new Set<Node>();
    let platformColourDepth = 0;

    function checkStyleValue(name: string, value: Node) {
      const kind = kindOf(name);
      if (kind === undefined) return;
      for (const candidate of styleValues(value)) {
        const literal = writtenValue(candidate);
        if (literal === undefined || isNeutral(kind, name, literal)) continue;
        claimed.add(candidate);
        context.report({
          loc: candidate.loc,
          messageId: kind,
          data: { value: quote(context, candidate), property: name },
        });
      }
    }

    function checkColourLiteral(node: Node) {
      if (claimed.has(node) || platformColourDepth > 0 || !isColour(node)) return;
      context.report({
        loc: node.loc,
        messageId: 'colourLiteral',
        data: { value: quote(context, node) },
      });
    }

    function isPlatformColour(node: Node): boolean {
      if (!is(node, 'CallExpression')) return false;
      const name = calleeName(node);
      return name !== undefined && platformColours.has(name);
    }

    return {
      Property(eslintNode) {
        const node = asNode(eslintNode);
        if (!is(node, 'Property')) return;
        const name = propertyName(node);
        if (name !== undefined) checkStyleValue(name, node.value);
      },
      JSXAttribute(eslintNode: Rule.Node) {
        const node = asNode(eslintNode);
        if (!is(node, 'JSXAttribute')) return;
        const name = attributeName(node);
        const value = attributeExpression(node);
        if (name !== undefined && value !== undefined) checkStyleValue(name, value);
      },
      CallExpression(eslintNode) {
        const node = asNode(eslintNode);
        if (!isPlatformColour(node)) return;
        platformColourDepth += 1;
        context.report({
          loc: node.loc,
          messageId: 'platformColour',
          data: { value: quote(context, node) },
        });
      },
      'CallExpression:exit'(eslintNode: Rule.Node) {
        if (isPlatformColour(asNode(eslintNode))) platformColourDepth -= 1;
      },
      Literal(eslintNode) {
        checkColourLiteral(asNode(eslintNode));
      },
      TemplateLiteral(eslintNode) {
        checkColourLiteral(asNode(eslintNode));
      },
    };
  },
};

export default rule;
