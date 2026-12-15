import noMotionInStylesheet from '../eslint-plugin/no-motion-in-stylesheet.ts';
import { ruleTester } from './rule-tester.ts';

// Reanimated can't see a CSS animation or transition kept in a Unistyles style, so it never
// moves. FE-02a shipped that bug once; these cases are the ways it could come back.

const motion = `import { pulse } from '../motion';`;
const refused = (name: string) => [{ messageId: 'motion', data: { name } }];

ruleTester.run('no-motion-in-stylesheet', noMotionInStylesheet, {
  valid: [
    `export const pulse = { animationName: { from: { opacity: 0.6 } }, animationDuration: 400 }`,
    `${motion} const styles = StyleSheet.create({ fill: { opacity: 1 } }); <View style={[styles.fill, pulse]} />`,
    // Another module's export of the same name, and a style that only shares the name.
    `import { pulse } from './colours'; StyleSheet.create({ fill: { ...pulse } })`,
    `${motion} StyleSheet.create({ pulse: { opacity: 1 } })`,
  ],
  invalid: [
    {
      code: `StyleSheet.create({ fill: { animationDuration: 400 } })`,
      errors: refused('animationDuration'),
    },
    {
      code: `StyleSheet.create((theme) => ({ fill: () => ({ 'transitionProperty': 'transform' }) }))`,
      errors: refused('transitionProperty'),
    },
    {
      code: `import { StyleSheet as Sheet } from 'react-native-unistyles'; Sheet.create({ fill: { animationDuration: 400 } })`,
      errors: refused('animationDuration'),
    },
    {
      code: `${motion} StyleSheet.create((theme) => ({ fill: { ...pulse } }))`,
      errors: refused('pulse'),
    },
    { code: `${motion} StyleSheet.create({ fill: pulse })`, errors: refused('pulse') },
    {
      code: `import { pulse as beat } from '../design-system/motion'; StyleSheet.create({ fill: beat })`,
      errors: refused('beat'),
    },
    {
      code: `import * as motion from '../motion'; StyleSheet.create({ fill: { ...motion.pulse } })`,
      errors: refused('motion'),
    },
  ],
});
