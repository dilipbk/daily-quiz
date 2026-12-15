import type { Rule } from 'eslint';

import { asNode, calleeName, is, propertyName, type Node } from './ast.ts';

/** Inside `StyleSheet.create(…)`, whatever name the import gave `StyleSheet`. */
function inStyleSheet(node: Node): boolean {
  for (let at = node.parent; at; at = at.parent) {
    if (is(at, 'CallExpression') && calleeName(at) === 'create') return true;
  }
  return false;
}

const rule: Rule.RuleModule = {
  meta: {
    type: 'problem',
    docs: {
      description: 'CSS animations and transitions stay out of Unistyles styles.',
    },
    schema: [],
    messages: {
      motion:
        'Reanimated never sees `{{name}}` inside a Unistyles style: put it in a plain object beside the style, as design-system/motion.ts does.',
    },
  },
  create(context) {
    function check(node: Node, name: string) {
      if (inStyleSheet(node)) {
        context.report({ loc: node.loc, messageId: 'motion', data: { name } });
      }
    }
    return {
      Property(eslintNode) {
        const node = asNode(eslintNode);
        if (!is(node, 'Property')) return;
        const name = propertyName(node);
        if (name !== undefined && /^(animation|transition)[A-Z]/.test(name)) check(node, name);
      },
      ImportDeclaration(node) {
        if (!/(^|\/)motion$/.test(String(node.source.value))) return;
        for (const variable of context.sourceCode.getDeclaredVariables(node)) {
          for (const { identifier } of variable.references) {
            check(asNode(identifier as Rule.Node), identifier.name);
          }
        }
      },
    };
  },
};

export default rule;
