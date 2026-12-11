import tokensOnlyStyles from '../eslint-plugin/tokens-only-styles.ts';
import { ruleTester } from './rule-tester.ts';

// Roadmap §7 and CS-12: colours, spacing, radii and typography come from @repo/design-tokens
// through the Unistyles theme. These cases are the rule's contract (ENG-09).

ruleTester.run('tokens-only-styles', tokensOnlyStyles, {
  valid: [
    // Values from the theme or the runtime: member expressions and calls.
    `StyleSheet.create((theme, rt) => ({ title: { color: theme.colors.text, fontSize: theme.type.title.fontSize, paddingTop: rt.insets.top, gap: theme.space(2) } }))`,
    // Zero, auto and the colour keywords carry no design decision.
    `const s = { padding: 0, margin: 'auto', borderRadius: 0, letterSpacing: 0, backgroundColor: 'transparent', boxShadow: 'none' }`,
    `<Svg><Circle fill="none" stroke={theme.colors.accent} /></Svg>`,
    `<Icon color="currentColor" />`,
    // Layout, opacity and stacking are not token-governed.
    `const s = { flex: 1, width: 48, height: '100%', opacity: 0.6, zIndex: 2, borderWidth: 1 }`,
    `<GestureHandlerRootView style={{ flex: 1 }} />`,
    // A string that only starts with a hash is not a colour.
    `const tag = '#hashtag'`,
    `const s = { [key]: 12 }`,
    // A paint server is not a colour.
    `<Rect fill="url(#gradient)" />`,
    // Sums and templates of theme values hold no literal.
    `const s = { padding: theme.space(2) + theme.space(1) }`,
    'const s = { boxShadow: `${theme.shadows.card} ${theme.shadows.ring}` }',
    'const key = `${prefix}-${id}`',
    // Ungoverned JSX attributes.
    `<SymbolView size={40} name="checkmark" />`,
  ],
  invalid: [
    {
      code: `StyleSheet.create({ screen: { backgroundColor: '#3355D0' } })`,
      errors: [
        {
          message:
            "Raw colour '#3355D0' in `backgroundColor`. Take colours from @repo/design-tokens through the Unistyles theme (theme.colors.*). Roadmap §7, CS-12.",
        },
      ],
    },
    {
      code: `const s = { padding: 16 }`,
      errors: [
        {
          message:
            'Raw spacing 16 in `padding`. Take spacing from @repo/design-tokens through the Unistyles theme. Roadmap §7, CS-12.',
        },
      ],
    },
    {
      code: `const imageStyle = { borderRadius: 10 }`,
      errors: [
        {
          message:
            'Raw radius 10 in `borderRadius`. Take radii from @repo/design-tokens through the Unistyles theme. Roadmap §7, CS-12.',
        },
      ],
    },
    {
      code: `const s = { title: { fontSize: 24 } }`,
      errors: [
        {
          message:
            'Raw typography value 24 in `fontSize`. Take font sizes, line heights, letter spacing, weights and families from @repo/design-tokens through the Unistyles theme. Roadmap §7, CS-12.',
        },
      ],
    },
    {
      code: `const s = { boxShadow: '0 1px 2px rgba(0, 0, 0, 0.05)' }`,
      errors: [
        {
          message:
            "Raw shadow '0 1px 2px rgba(0, 0, 0, 0.05)' in `boxShadow`. Take shadows from @repo/design-tokens through the Unistyles theme. Roadmap §7, CS-12.",
        },
      ],
    },
    {
      code: `const accent = '#fff'`,
      errors: [
        {
          message:
            "Colour literal '#fff'. Colours live only in @repo/design-tokens; read them through the Unistyles theme (theme.colors.*). Roadmap §7, CS-12.",
        },
      ],
    },
    {
      code: `const label = PlatformColor('label')`,
      errors: [
        {
          message:
            "PlatformColor('label') names a platform colour outside the tokens. Put it in @repo/design-tokens and read it through the Unistyles theme. Roadmap §7, CS-12.",
        },
      ],
    },
    // A literal on either side of an arithmetic operator (review of #137, item 1).
    {
      code: `const s = { backgroundColor: theme.colors.text + '80' }`,
      errors: [
        {
          message:
            "Raw colour '80' in `backgroundColor`. Take colours from @repo/design-tokens through the Unistyles theme (theme.colors.*). Roadmap §7, CS-12.",
        },
      ],
    },
    { code: `const s = { padding: theme.space(2) + 4 }`, errors: [{ messageId: 'spacing' }] },
    { code: `const s = { marginTop: rt.insets.top - 8 }`, errors: [{ messageId: 'spacing' }] },
    { code: `const s = { gap: 4 + theme.space(1) }`, errors: [{ messageId: 'spacing' }] },
    // A template whose fixed parts hold a value.
    { code: 'const s = { fontFamily: `${family}-Bold` }', errors: [{ messageId: 'typography' }] },
    {
      code: 'const s = { boxShadow: `0 1px 2px ${theme.colors.shadow}` }',
      errors: [{ messageId: 'shadow' }],
    },
    { code: 'const c = `rgba(0, 0, 0, ${opacity})`', errors: [{ messageId: 'colourLiteral' }] },
    { code: 'const c = `#${hex}`', errors: [{ messageId: 'colourLiteral' }] },
    { code: 'const c = ` hsl(${hue} 50% 50%)`', errors: [{ messageId: 'colourLiteral' }] },
    // Shadow blur is a shadow value, not a corner radius.
    {
      code: `const s = { shadowRadius: 4 }`,
      errors: [
        {
          message:
            'Raw shadow 4 in `shadowRadius`. Take shadows from @repo/design-tokens through the Unistyles theme. Roadmap §7, CS-12.',
        },
      ],
    },
    { code: `const s = { textShadowRadius: 2 }`, errors: [{ messageId: 'shadow' }] },
    // Every governed kind and position.
    { code: `const s = { marginTop: -4 }`, errors: [{ messageId: 'spacing' }] },
    { code: `const s = { paddingHorizontal: '5%' }`, errors: [{ messageId: 'spacing' }] },
    { code: `const s = { gap: 12, rowGap: 4, columnGap: 8 }`, errors: 3 },
    { code: `const s = { borderTopLeftRadius: 8 }`, errors: [{ messageId: 'radius' }] },
    {
      code: `const s = { fontFamily: 'Inter-Bold', fontWeight: '700', lineHeight: 22, letterSpacing: 0.5 }`,
      errors: [
        { messageId: 'typography' },
        { messageId: 'typography' },
        { messageId: 'typography' },
        { messageId: 'typography' },
      ],
    },
    {
      code: `const s = { color: 'red', borderBottomColor: 'rgb(0, 0, 0)', shadowColor: 'hsl(0 0% 0%)' }`,
      errors: [{ messageId: 'colour' }, { messageId: 'colour' }, { messageId: 'colour' }],
    },
    {
      code: `StyleSheet.create({ content: { paddingTop: isWeb ? 72 : 16 } })`,
      errors: [{ messageId: 'spacing' }, { messageId: 'spacing' }],
    },
    { code: `const s = { padding: inset ?? 8 }`, errors: [{ messageId: 'spacing' }] },
    { code: `const s = { fontWeight: '700' as const }`, errors: [{ messageId: 'typography' }] },
    {
      code: `const s = { padding: Platform.select({ ios: 12, default: 16 }) }`,
      errors: [{ messageId: 'spacing' }, { messageId: 'spacing' }],
    },
    { code: 'const s = { color: `#000` }', errors: [{ messageId: 'colour' }] },
    { code: `const s = { 'marginLeft': 4 }`, errors: [{ messageId: 'spacing' }] },
    { code: `<View style={{ padding: 8 }} />`, errors: [{ messageId: 'spacing' }] },
    {
      code: `const animated = useAnimatedStyle(() => ({ backgroundColor: '#FF0000' }))`,
      errors: [{ messageId: 'colour' }],
    },
    // JSX attributes.
    { code: `<Circle stroke="#fff" />`, errors: [{ messageId: 'colour' }] },
    { code: `<SymbolView tintColor={'#000'} />`, errors: [{ messageId: 'colour' }] },
    { code: `<ActivityIndicator color="white" />`, errors: [{ messageId: 'colour' }] },
    { code: `<Label fontSize={14} />`, errors: [{ messageId: 'typography' }] },
    // A colour anywhere, reported once; a platform colour, reported once with what it wraps.
    { code: `const palette = ['#000000', '#ffffffcc']`, errors: 2 },
    { code: 'const c = `rgba(0, 0, 0, 0.5)`', errors: [{ messageId: 'colourLiteral' }] },
    {
      code: `const c = DynamicColorIOS({ light: '#000', dark: '#fff' })`,
      errors: [{ messageId: 'platformColour' }],
    },
    { code: `const c = RN.PlatformColor('systemBlue')`, errors: [{ messageId: 'platformColour' }] },
  ],
});
