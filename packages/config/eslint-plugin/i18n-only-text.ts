import type { Rule } from 'eslint';

import {
  asNode,
  attributeExpression,
  attributeName,
  calleeName,
  is,
  outcomes,
  propertyName,
  quote,
  shorten,
  type Node,
  type NodeOf,
} from './ast.ts';

/**
 * Roadmap §7, L10N-01 and CS-12: text that reaches the user comes from i18n. That covers JSX
 * text, accessibility labels and hints (A11Y-01), navigation titles and alerts (ENG-09, ADR 0102).
 */

/** JSX attributes whose value is shown or read aloud. */
const textAttributes = new Set([
  'accessibilityLabel',
  'accessibilityHint',
  'aria-label',
  'aria-valuetext',
  'aria-placeholder',
  'aria-roledescription',
  'placeholder',
  'title',
  'label',
  'alt',
]);

/** Navigation options that put text in a header, a tab or the screen reader. */
const navigationText = new Set([
  'title',
  'headerTitle',
  'headerBackTitle',
  'tabBarLabel',
  'tabBarAccessibilityLabel',
]);

const navigationAttributes = new Set(['options', 'screenOptions']);

/** The text a literal shows: a string, or a template's fixed parts. */
function fixedText(node: Node): string | undefined {
  if (is(node, 'Literal')) return typeof node.value === 'string' ? node.value : undefined;
  if (is(node, 'TemplateLiteral')) {
    return node.quasis.map((quasi) => quasi.value.cooked ?? quasi.value.raw).join('');
  }
  return undefined;
}

/** The object an options value describes: written out, or returned by an arrow function. */
function optionObjects(node: Node): NodeOf<'ObjectExpression'>[] {
  return outcomes(node).flatMap((outcome) => {
    if (is(outcome, 'ObjectExpression')) return [outcome];
    if (is(outcome, 'ArrowFunctionExpression')) return optionObjects(outcome.body);
    return [];
  });
}

function namedProperties(object: NodeOf<'ObjectExpression'>, names: Set<string>) {
  return object.properties.flatMap((property) => {
    if (!is(property, 'Property')) return [];
    const name = propertyName(property);
    return name !== undefined && names.has(name) ? [{ name, value: property.value }] : [];
  });
}

const rule: Rule.RuleModule = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Text that reaches the user comes from i18n, never a literal.',
    },
    schema: [],
    messages: {
      jsxText:
        "Literal text {{text}} reaches the user. Put it in the i18n catalogue and render t('…'). Roadmap §7, L10N-01, CS-12.",
      propText:
        "Literal text {{text}} in `{{prop}}` reaches the user. Put it in the i18n catalogue and pass t('…'). Roadmap §7, L10N-01, CS-12.",
    },
  },
  create(context) {
    /** A literal shown as a child: reported when it has anything but whitespace. */
    function checkChild(expression: Node) {
      for (const outcome of outcomes(expression)) {
        const text = fixedText(outcome);
        if (text === undefined || !/\S/.test(text)) continue;
        context.report({
          loc: outcome.loc,
          messageId: 'jsxText',
          data: { text: quote(context, outcome) },
        });
      }
    }

    /** A literal passed as text: reported whatever it holds, since even '' is read as a label. */
    function checkText(expression: Node, prop: string) {
      for (const outcome of outcomes(expression)) {
        const text = fixedText(outcome);
        if (text === undefined) continue;
        if (is(outcome, 'TemplateLiteral') && text === '') continue;
        context.report({
          loc: outcome.loc,
          messageId: 'propText',
          data: { text: quote(context, outcome), prop },
        });
      }
    }

    function checkOptions(value: Node, owner: string) {
      for (const object of optionObjects(value)) {
        for (const { name, value: text } of namedProperties(object, navigationText)) {
          checkText(text, `${owner}.${name}`);
        }
      }
    }

    return {
      JSXText(eslintNode: Rule.Node) {
        const node = asNode(eslintNode);
        if (!is(node, 'JSXText') || !/\S/.test(node.value)) return;
        context.report({
          loc: node.loc,
          messageId: 'jsxText',
          data: { text: `'${shorten(node.value.trim())}'` },
        });
      },
      JSXExpressionContainer(eslintNode: Rule.Node) {
        const node = asNode(eslintNode);
        if (!is(node, 'JSXExpressionContainer')) return;
        const parent = node.parent?.type;
        if (parent === 'JSXElement' || parent === 'JSXFragment') checkChild(node.expression);
      },
      JSXAttribute(eslintNode: Rule.Node) {
        const node = asNode(eslintNode);
        if (!is(node, 'JSXAttribute')) return;
        const name = attributeName(node);
        const value = attributeExpression(node);
        if (name === undefined || value === undefined) return;
        if (textAttributes.has(name)) {
          checkText(value, name);
        } else if (name === 'accessibilityValue') {
          for (const object of optionObjects(value)) {
            for (const { value: text } of namedProperties(object, new Set(['text']))) {
              checkText(text, 'accessibilityValue.text');
            }
          }
        } else if (navigationAttributes.has(name)) {
          checkOptions(value, name);
        }
      },
      CallExpression(eslintNode) {
        const node = asNode(eslintNode);
        if (!is(node, 'CallExpression')) return;
        const name = calleeName(node);
        if (name === 'setOptions') {
          const [options] = node.arguments;
          if (options !== undefined) checkOptions(options, 'setOptions');
          return;
        }
        const isAlert =
          (name === 'alert' || name === 'prompt') &&
          is(node.callee, 'MemberExpression') &&
          is(node.callee.object, 'Identifier') &&
          node.callee.object.name === 'Alert';
        if (!isAlert) return;
        const label = `Alert.${name}`;
        const [title, message, buttons] = node.arguments;
        if (title !== undefined) checkText(title, label);
        if (message !== undefined) checkText(message, label);
        if (is(buttons, 'ArrayExpression')) {
          for (const button of buttons.elements) {
            if (!is(button, 'ObjectExpression')) continue;
            for (const { value: text } of namedProperties(button, new Set(['text']))) {
              checkText(text, `${label}.text`);
            }
          }
        }
      },
    };
  },
};

export default rule;
