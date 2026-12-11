import i18nOnlyText from '../eslint-plugin/i18n-only-text.ts';
import { ruleTester } from './rule-tester.ts';

// Roadmap §7, L10N-01 and CS-12: text that reaches the user, accessibility labels and hints
// included (A11Y-01), comes from i18n. These cases are the rule's contract (ENG-09).

const jsxTextMessage = (text: string) =>
  `Literal text ${text} reaches the user. Put it in the i18n catalogue and render t('…'). Roadmap §7, L10N-01, CS-12.`;
const propTextMessage = (text: string, prop: string) =>
  `Literal text ${text} in \`${prop}\` reaches the user. Put it in the i18n catalogue and pass t('…'). Roadmap §7, L10N-01, CS-12.`;

ruleTester.run('i18n-only-text', i18nOnlyText, {
  valid: [
    `<Text>{t('home.title')}</Text>`,
    `<Pressable accessibilityLabel={t('a.label')} accessibilityHint={t('a.hint')} />`,
    `<Text>{count}</Text>`,
    `<Text>{t('a')}{' '}{t('b')}</Text>`,
    `<View>
       <Text>{title}</Text>
     </View>`,
    'const node = <Text>{`${first}${second}`}</Text>',
    `<Trans i18nKey="results.summary" />`,
    // Attributes that never reach the user.
    `<View testID="results" nativeID="list" />`,
    `<html lang="en"><meta name="viewport" content="width=device-width" /></html>`,
    `<NativeTabs.Trigger name="index"><NativeTabs.Trigger.Icon sf="checklist" md="checklist" /></NativeTabs.Trigger>`,
    `<Image contentFit="cover" accessibilityLabel={t('home.icon')} />`,
    `<Stack.Screen options={{ title: t('home.title'), headerShown: false }} />`,
    `navigation.setOptions({ headerTitle: t('x') })`,
    `Alert.alert(t('a.title'), t('a.body'), [{ text: t('ok'), style: 'cancel' }])`,
    // An empty alt marks an image as decorative.
    `<Image alt="" />`,
    // A template with only spaces between expressions is treated alike in children and attributes.
    'const n = <X accessibilityLabel={`${first} ${second}`}>{`${first} ${second}`}</X>',
    `<Text>{count + 1}</Text>`,
    `<View accessibilityActions={[{ name: 'activate', label: t('a.open') }]} />`,
    `Share.share({ message: t('share.message'), url })`,
    `AccessibilityInfo.announceForAccessibility(t('answer.correct'))`,
    `ToastAndroid.show(t('saved'), ToastAndroid.SHORT)`,
    `<Card variant="outlined" size="md" />`,
    // Strings outside the user's view: logs, keys, codes.
    `console.info('[smoke] done')`,
    `const code = 'quiz_not_found'`,
  ],
  invalid: [
    {
      code: `<Text accessibilityRole="header">Native smoke build</Text>`,
      errors: [{ message: jsxTextMessage("'Native smoke build'") }],
    },
    {
      code: `<Image accessibilityLabel="App icon" />`,
      errors: [{ message: propTextMessage("'App icon'", 'accessibilityLabel') }],
    },
    // JSX text: any non-whitespace character, symbols and punctuation included (D4).
    { code: `<Text>✓</Text>`, errors: [{ messageId: 'jsxText' }] },
    { code: `<Text>{t('a')}:</Text>`, errors: [{ messageId: 'jsxText' }] },
    { code: `<NativeTabs.Trigger.Label>Shell</NativeTabs.Trigger.Label>`, errors: 1 },
    { code: `<>Hello</>`, errors: 1 },
    // Literals as children.
    { code: `<Text>{'Done'}</Text>`, errors: [{ messageId: 'jsxText' }] },
    { code: 'const n = <Text>{`${done} of ${total}`}</Text>', errors: [{ messageId: 'jsxText' }] },
    {
      code: 'const n = <Text>{results === null ? `Running ${n} checks…` : summary}</Text>',
      errors: [{ messageId: 'jsxText' }],
    },
    { code: `<Text>{error ?? 'Something went wrong'}</Text>`, errors: [{ messageId: 'jsxText' }] },
    // A literal on either side of `+` (review of #137, item 1).
    {
      code: `<Text>{'Score: ' + n}</Text>`,
      errors: [{ message: jsxTextMessage("'Score: '") }],
    },
    { code: `<Text>{n + ' left'}</Text>`, errors: [{ messageId: 'jsxText' }] },
    { code: `<Text>{t('a') + '!'}</Text>`, errors: [{ messageId: 'jsxText' }] },
    {
      code: `<X accessibilityLabel={'Score: ' + n} />`,
      errors: [{ message: propTextMessage("'Score: '", 'accessibilityLabel') }],
    },
    // Text through calls (review of #137, item 2).
    {
      code: `AccessibilityInfo.announceForAccessibility('Correct. Paris.')`,
      errors: [
        {
          message: propTextMessage(
            "'Correct. Paris.'",
            'AccessibilityInfo.announceForAccessibility',
          ),
        },
      ],
    },
    {
      code: `AccessibilityInfo.announceForAccessibilityWithOptions('Correct', { queue: true })`,
      errors: [{ messageId: 'propText' }],
    },
    {
      code: `Share.share({ message: 'Try today’s quiz', title: 'Share' })`,
      errors: [
        { message: propTextMessage("'Try today’s quiz'", 'Share.share.message') },
        { message: propTextMessage("'Share'", 'Share.share.title') },
      ],
    },
    {
      code: `<View accessibilityActions={[{ name: 'activate', label: 'Open' }]} />`,
      errors: [{ message: propTextMessage("'Open'", 'accessibilityActions.label') }],
    },
    {
      code: `<Stack.Screen options={{ headerSearchBarOptions: { placeholder: 'Search' } }} />`,
      errors: [
        { message: propTextMessage("'Search'", 'options.headerSearchBarOptions.placeholder') },
      ],
    },
    { code: `alert('Saved')`, errors: [{ message: propTextMessage("'Saved'", 'alert') }] },
    { code: `window.alert('Saved')`, errors: [{ messageId: 'propText' }] },
    {
      code: `ToastAndroid.show('Saved', ToastAndroid.SHORT)`,
      errors: [{ message: propTextMessage("'Saved'", 'ToastAndroid.show') }],
    },
    {
      code: `ToastAndroid.showWithGravity('Saved', ToastAndroid.SHORT, ToastAndroid.BOTTOM)`,
      errors: [{ messageId: 'propText' }],
    },
    // Every text-bearing attribute.
    ...[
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
      'subtitle',
      'description',
      'message',
      'heading',
      'caption',
      'text',
      'children',
    ].map((prop) => ({
      code: `<X ${prop}="Words" />`,
      errors: [{ message: propTextMessage("'Words'", prop) }],
    })),
    { code: `<Pressable accessibilityLabel="" />`, errors: [{ messageId: 'propText' }] },
    {
      code: 'const n = <Pressable accessibilityLabel={`${label}: ${status}`} />',
      errors: [{ messageId: 'propText' }],
    },
    {
      code: `<Pressable accessibilityHint={open ? 'Closes the menu' : t('menu.open')} />`,
      errors: [{ messageId: 'propText' }],
    },
    {
      code: `<Slider accessibilityValue={{ min: 0, max: 10, text: 'Seven seconds' }} />`,
      errors: [{ message: propTextMessage("'Seven seconds'", 'accessibilityValue.text') }],
    },
    // Navigation titles and alerts.
    {
      code: `<Stack.Screen options={{ title: 'Home', headerBackTitle: 'Back' }} />`,
      errors: [
        { message: propTextMessage("'Home'", 'options.title') },
        { message: propTextMessage("'Back'", 'options.headerBackTitle') },
      ],
    },
    {
      code: `<Tabs screenOptions={({ route }) => ({ tabBarLabel: 'Today' })} />`,
      errors: [{ messageId: 'propText' }],
    },
    {
      code: `navigation.setOptions({ headerTitle: 'Results' })`,
      errors: [{ message: propTextMessage("'Results'", 'setOptions.headerTitle') }],
    },
    {
      code: `Alert.alert('Delete account?', 'This cannot be undone.', [{ text: 'Delete', style: 'destructive' }])`,
      errors: [
        { message: propTextMessage("'Delete account?'", 'Alert.alert') },
        { message: propTextMessage("'This cannot be undone.'", 'Alert.alert') },
        { message: propTextMessage("'Delete'", 'Alert.alert.text') },
      ],
    },
    { code: `Alert.prompt('Name')`, errors: [{ messageId: 'propText' }] },
  ],
});
