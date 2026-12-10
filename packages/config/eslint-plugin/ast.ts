import type { Rule } from 'eslint';

/**
 * The few node shapes the app's rules read. ESLint's own types stop at ESTree, which has no
 * JSX, and typescript-eslint's AST types live in a package this one doesn't depend on.
 */
export interface Node {
  type: string;
  range: [number, number];
  loc: { start: Position; end: Position };
  parent?: Node | null;
}

interface Position {
  line: number;
  column: number;
}

interface Shapes {
  Literal: { value: unknown };
  TemplateLiteral: {
    quasis: { value: { cooked: string | null; raw: string } }[];
    expressions: Node[];
  };
  UnaryExpression: { operator: string; argument: Node };
  ConditionalExpression: { consequent: Node; alternate: Node };
  LogicalExpression: { left: Node; right: Node };
  BinaryExpression: { operator: string; left: Node; right: Node };
  TSAsExpression: { expression: Node };
  TSSatisfiesExpression: { expression: Node };
  TSNonNullExpression: { expression: Node };
  CallExpression: { callee: Node; arguments: Node[] };
  MemberExpression: { object: Node; property: Node; computed: boolean };
  Identifier: { name: string };
  ObjectExpression: { properties: Node[] };
  Property: { key: Node; value: Node; computed: boolean };
  ArrayExpression: { elements: (Node | null)[] };
  ArrowFunctionExpression: { body: Node };
  JSXText: { value: string };
  JSXAttribute: { name: Node; value: Node | null };
  JSXExpressionContainer: { expression: Node };
  JSXIdentifier: { name: string };
}

export type NodeOf<T extends keyof Shapes> = Node & { type: T } & Shapes[T];

export function is<T extends keyof Shapes>(
  node: Node | null | undefined,
  type: T,
): node is NodeOf<T> {
  return node?.type === type;
}

/** A listener receives ESLint's node; the rules read it through the shapes above. */
export function asNode(node: Rule.Node): Node {
  return node as unknown as Node;
}

/**
 * The nodes that make up an expression's value: both branches of a condition, both sides of
 * `??`, `||`, `&&` and `+`, through type assertions. `'Score: ' + n` yields the literal and `n`.
 */
export function outcomes(node: Node): Node[] {
  if (is(node, 'ConditionalExpression')) {
    return [...outcomes(node.consequent), ...outcomes(node.alternate)];
  }
  if (is(node, 'LogicalExpression') || (is(node, 'BinaryExpression') && node.operator === '+')) {
    return [...outcomes(node.left), ...outcomes(node.right)];
  }
  if (
    is(node, 'TSAsExpression') ||
    is(node, 'TSSatisfiesExpression') ||
    is(node, 'TSNonNullExpression')
  ) {
    return outcomes(node.expression);
  }
  return [node];
}

/** The static value of a literal (`16`, `-4`, `'#fff'`, `` `#fff` ``), or `undefined` for anything computed. */
export function staticValue(node: Node): string | number | undefined {
  if (is(node, 'Literal')) {
    return typeof node.value === 'string' || typeof node.value === 'number'
      ? node.value
      : undefined;
  }
  if (
    is(node, 'UnaryExpression') &&
    (node.operator === '-' || node.operator === '+') &&
    is(node.argument, 'Literal') &&
    typeof node.argument.value === 'number'
  ) {
    return node.operator === '-' ? -node.argument.value : node.argument.value;
  }
  if (is(node, 'TemplateLiteral') && node.expressions.length === 0) return fixedParts(node);
  return undefined;
}

/** A template's fixed parts, without what its expressions put between them. */
export function fixedParts(template: NodeOf<'TemplateLiteral'>): string {
  return template.quasis.map((quasi) => quasi.value.cooked ?? quasi.value.raw).join('');
}

/** A property's name when it is written out (`padding`, `'padding'`), not computed. */
export function propertyName(property: NodeOf<'Property'>): string | undefined {
  if (property.computed) return undefined;
  if (is(property.key, 'Identifier')) return property.key.name;
  if (is(property.key, 'Literal') && typeof property.key.value === 'string') {
    return property.key.value;
  }
  return undefined;
}

/** A JSX attribute's name (`style`, `aria-label`); namespaced names are not used in the app. */
export function attributeName(attribute: NodeOf<'JSXAttribute'>): string | undefined {
  return is(attribute.name, 'JSXIdentifier') ? attribute.name.name : undefined;
}

/** The expression an attribute's value holds: the literal itself, or what its braces hold. */
export function attributeExpression(attribute: NodeOf<'JSXAttribute'>): Node | undefined {
  if (attribute.value === null) return undefined;
  return is(attribute.value, 'JSXExpressionContainer')
    ? attribute.value.expression
    : attribute.value;
}

/** The name a call goes to: `alert` for `Alert.alert(…)`, `PlatformColor` for `PlatformColor(…)`. */
export function calleeName(call: NodeOf<'CallExpression'>): string | undefined {
  if (is(call.callee, 'Identifier')) return call.callee.name;
  if (
    is(call.callee, 'MemberExpression') &&
    !call.callee.computed &&
    is(call.callee.property, 'Identifier')
  ) {
    return call.callee.property.name;
  }
  return undefined;
}

/** A node as a message shows it: a string in single quotes however it was written, anything else as its source. */
export function quote(context: Rule.RuleContext, node: Node): string {
  if (is(node, 'Literal') && typeof node.value === 'string') return `'${shorten(node.value)}'`;
  return shorten(context.sourceCode.text.slice(node.range[0], node.range[1]));
}

export function shorten(text: string): string {
  const flat = text.replace(/\s+/g, ' ');
  return flat.length > 60 ? `${flat.slice(0, 59)}…` : flat;
}
