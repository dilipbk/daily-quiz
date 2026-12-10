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
  shorten,
  type Node,
  type NodeOf,
} from './ast.ts';

/**
 * Roadmap §7, L10N-01 and CS-12: text that reaches the user comes from i18n. The rule sees
 * literals in JSX text and children, in the text props below, in navigation options, and in
 * the calls below (ENG-09, ADR 0102). Text that arrives through a variable it cannot see.
 */

/** JSX attributes whose value is shown or read aloud, on any component. */
const textAttributes = new Set([
  'accessibilityLabel',
  'accessibilityHint',
  'aria-label',
  'aria-valuetext',
  'aria-placeholder',
  'aria-roledescription',
  'placeholder',
  'title',
  'subtitle',
  'label',
  'description',
  'message',
  'heading',
  'caption',
  'text',
  'children',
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

/** Calls whose leading arguments are shown or read aloud, and how many of them are text. */
const textCalls = new Map([
  ['alert', 1],
  ['window.alert', 1],
  ['Alert.alert', 2],
  ['Alert.prompt', 2],
  ['AccessibilityInfo.announceForAccessibility', 1],
  ['AccessibilityInfo.announceForAccessibilityWithOptions', 1],
  ['ToastAndroid.show', 1],
  ['ToastAndroid.showWithGravity', 1],
  ['ToastAndroid.showWithGravityAndOffset', 1],
]);

/** The text a literal shows: a string, or a template's fixed parts. */
function fixedText(node: Node): string | undefined {
  if (is(node, 'Literal')) return typeof node.value === 'string' ? node.value : undefined;
  if (is(node, 'TemplateLiteral')) return fixedParts(node);
  return undefined;
}

/** A call's target as written: `alert`, `Alert.alert`, `ToastAndroid.show`. */
function calleePath(call: NodeOf<'CallExpression'>): string | undefined {
  if (is(call.callee, 'Identifier')) return call.callee.name;
  if (
    is(call.callee, 'MemberExpression') &&
    !call.callee.computed &&
    is(call.callee.object, 'Identifier') &&
    is(call.callee.property, 'Identifier')
  ) {
    return `${call.callee.object.name}.${call.callee.property.name}`;
  }
  return undefined;
}

/** The objects a value describes: written out, returned by an arrow function, or listed in an array. */
function objectsIn(node: Node): NodeOf<'ObjectExpression'>[] {
  return outcomes(node).flatMap((outcome) => {
    if (is(outcome, 'ObjectExpression')) return [outcome];
    if (is(outcome, 'ArrowFunctionExpression')) return objectsIn(outcome.body);
    if (is(outcome, 'ArrayExpression')) {
      return outcome.elements.flatMap((element) => (element === null ? [] : objectsIn(element)));
    }
    return [];
  });
}

function namedProperties(object: NodeOf<'ObjectExpression'>, names: ReadonlySet<string>) {
  return object.properties.flatMap((property) => {
    if (!is(property, 'Property')) return [];
    const name = propertyName(property);
    return name !== undefined && names.has(name) ? [{ name, value: property.value }] : [];
  });
}

const textKey = new Set(['text']);
const labelKey = new Set(['label']);
const placeholder = new Set(['placeholder']);
const searchBar = new Set(['headerSearchBarOptions']);
const shareText = new Set(['message', 'title']);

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

    /**
     * A literal passed as text. A string is reported whatever it holds, since even '' is read
     * as a label, except an empty `alt`, which marks an image as decorative. A template is
     * reported, as a child is, when its fixed parts hold anything but whitespace.
     */
    function checkText(expression: Node, prop: string) {
      for (const outcome of outcomes(expression)) {
        const text = fixedText(outcome);
        if (text === undefined) continue;
        if (is(outcome, 'TemplateLiteral') && !/\S/.test(text)) continue;
        if (prop === 'alt' && text === '') continue;
        context.report({
          loc: outcome.loc,
          messageId: 'propText',
          data: { text: quote(context, outcome), prop },
        });
      }
    }

    function checkProperties(value: Node, names: ReadonlySet<string>, owner: string) {
      for (const object of objectsIn(value)) {
        for (const { name, value: text } of namedProperties(object, names)) {
          checkText(text, `${owner}.${name}`);
        }
      }
    }

    function checkOptions(value: Node, owner: string) {
      checkProperties(value, navigationText, owner);
      for (const object of objectsIn(value)) {
        for (const { value: search } of namedProperties(object, searchBar)) {
          checkProperties(search, placeholder, `${owner}.headerSearchBarOptions`);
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
        if (textAttributes.has(name)) checkText(value, name);
        else if (name === 'accessibilityValue') checkProperties(value, textKey, name);
        else if (name === 'accessibilityActions') checkProperties(value, labelKey, name);
        else if (navigationAttributes.has(name)) checkOptions(value, name);
      },
      CallExpression(eslintNode) {
        const node = asNode(eslintNode);
        if (!is(node, 'CallExpression')) return;
        if (calleeName(node) === 'setOptions') {
          const [options] = node.arguments;
          if (options !== undefined) checkOptions(options, 'setOptions');
          return;
        }
        const path = calleePath(node);
        if (path === undefined) return;
        if (path === 'Share.share') {
          const [content] = node.arguments;
          if (content !== undefined) checkProperties(content, shareText, path);
          return;
        }
        const count = textCalls.get(path);
        if (count === undefined) return;
        for (const argument of node.arguments.slice(0, count)) checkText(argument, path);
        // Alert's third argument is its buttons, each with its own text.
        const buttons = node.arguments[2];
        if (path.startsWith('Alert.') && buttons !== undefined) {
          checkProperties(buttons, textKey, path);
        }
      },
    };
  },
};

export default rule;
