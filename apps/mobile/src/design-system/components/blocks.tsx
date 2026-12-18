import { isHttpsUrl, type Block, type Inline, type TextSpan } from '@repo/content-blocks';
import { codeRenderingOf, mathRenderingOf, type Renderings } from '@repo/contracts';
import { openBrowserAsync } from 'expo-web-browser';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { reportError } from '../../lib/reporter';
import { useLargeText } from '../use-large-text';
import { Tappable } from './tappable';
import { Text, type TextVariant } from './text';

type Code = Extract<Block, { type: 'code' }>;
type Inlines = readonly Inline[];

const textOf = (inlines: Inlines): string =>
  inlines
    .map((inline) => (inline.type === 'text' ? inline.text : textOf(inline.children)))
    .join('');

function wordsOfBlock(block: Block, renderings: Renderings): string {
  switch (block.type) {
    case 'paragraph':
    case 'quote':
      return textOf(block.children);
    case 'list':
      return block.items.map((item) => textOf(item.children)).join('\n');
    case 'math':
      return mathRenderingOf(block, renderings)?.speech ?? block.latex;
    case 'code':
      return block.source;
    case 'image':
      return block.alt;
    case 'audio':
      return block.transcript;
  }
}

/** A zero-width space. */
const mayBreak = String.fromCodePoint(0x200b);

/** Content as plain words: what a label says. */
export const wordsOf = (blocks: readonly Block[], renderings: Renderings) =>
  blocks.map((block) => wordsOfBlock(block, renderings)).join(' ');

interface CodeListingProps {
  block: Code;
  renderings: Renderings;
  outset: number;
}

/** A listing in the platform's monospace. Its colours are never the only sign of a token's role. */
function CodeListing({ block, renderings, outset }: CodeListingProps) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const large = useLargeText();
  const language = block.language.charAt(0).toUpperCase() + block.language.slice(1);
  const lines =
    codeRenderingOf(block, renderings)?.lines ??
    block.source.split('\n').map((text) => [{ text, kind: 'plain' }]);
  const roles: Partial<Record<string, object>> = {
    keyword: styles.keyword,
    string: styles.string,
    number: styles.number,
    comment: styles.comment,
  };
  const listing = (
    <View>
      {lines.map((tokens, index) => (
        <Text key={index} variant="code" android_hyphenationFrequency="none">
          {tokens.map(({ text, kind }, at) => (
            <Text key={at} style={roles[kind]}>
              {/* At the accessibility sizes a line may break here, and not inside a token. */}
              {large && at > 0 && mayBreak}
              {text}
            </Text>
          ))}
        </Text>
      ))}
    </View>
  );
  return (
    <View style={styles.code(large, outset)}>
      <Text
        variant="caption"
        color={theme.colors.textSecondary}
        accessibilityLabel={t('code.label', { language })}
      >
        {language}
      </Text>
      {large ? listing : <ScrollView horizontal>{listing}</ScrollView>}
    </View>
  );
}

/** Each character and the one made for it as a script. */
const scriptTable = (plain: string, script: string) => {
  const marks = Array.from(script);
  return new Map(Array.from(plain, (c, i) => [c, marks[i] ?? c]));
};
const raised = scriptTable('0123456789+-−=()ni', '⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁻⁼⁽⁾ⁿⁱ');
const lowered = scriptTable('0123456789+-−=()aeoxhklmnpst', '₀₁₂₃₄₅₆₇₈₉₊₋₋₌₍₎ₐₑₒₓₕₖₗₘₙₚₛₜ');

/** A script in the characters made for it, or undefined when one character has none. */
function scripted(text: string, table: Map<string, string>) {
  const chars = Array.from(text, (c) => table.get(c));
  return chars.every(Boolean) ? chars.join('') : undefined;
}

interface InlineProps {
  inlines: Inlines;
  color?: string;
  variant: TextVariant;
}

function Span({ span: { text, marks = [] }, variant }: { span: TextSpan; variant: TextVariant }) {
  const { theme } = useUnistyles();
  const script = marks.includes('superscript')
    ? raised
    : marks.includes('subscript')
      ? lowered
      : undefined;
  const asScript = script && scripted(text, script);
  return (
    <Text
      weight={marks.includes('bold') ? 700 : undefined}
      style={[
        marks.includes('italic') && styles.italic,
        marks.includes('code') && styles.inlineCode,
        // Text has no baseline shift: a script with no characters of its own is only smaller.
        script && !asScript && { fontSize: theme.type[variant].fontSize * 0.75 },
      ]}
    >
      {asScript ?? text}
    </Text>
  );
}

/** One line of its own, and its own stop (DS-03 8.5). Only https opens (SEC-08). */
function LinkLine({ href, words, color }: { href: string; words: string; color?: string }) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const ink = color ?? theme.colors.textPrimary;
  const slop = theme.space.md;
  if (!isHttpsUrl(href)) return <Text color={color}>{words}</Text>;
  return (
    <Tappable
      role="link"
      label={words}
      hint={t('explanation.opensInBrowser')}
      ink={ink}
      ring={color}
      hug
      hitSlop={{ top: slop, bottom: slop, left: slop, right: slop }}
      onPress={() => {
        openBrowserAsync(href).catch(reportError);
      }}
    >
      <Text color={ink} style={styles.link}>
        {words}
      </Text>
    </Tappable>
  );
}

/** Text spans in place; each link breaks out onto its own line. */
function InlineContent({ inlines, color, variant }: InlineProps) {
  const runs: (TextSpan[] | Extract<Inline, { type: 'link' }>)[] = [];
  for (const inline of inlines) {
    const last = runs.at(-1);
    if (inline.type === 'link') runs.push(inline);
    else if (Array.isArray(last)) last.push(inline);
    else runs.push([inline]);
  }
  const lines = runs.map((run, index) =>
    Array.isArray(run) ? (
      <Text key={index} variant={variant} color={color}>
        {run.map((span, at) => (
          <Span key={at} span={span} variant={variant} />
        ))}
      </Text>
    ) : (
      <Text key={index} variant={variant}>
        <LinkLine href={run.href} words={textOf(run.children)} color={color} />
      </Text>
    ),
  );
  return lines.length === 1 ? lines[0] : <View style={styles.lines}>{lines}</View>;
}

function Quote({ inlines, color, variant }: InlineProps) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  return (
    <View
      accessible
      accessibilityLabel={t('blocks.quote', { text: textOf(inlines) })}
      style={styles.quote(color ?? theme.colors.textPrimary)}
    >
      <InlineContent inlines={inlines} color={color} variant={variant} />
    </View>
  );
}

function List({
  block,
  color,
  variant,
}: { block: Extract<Block, { type: 'list' }> } & Omit<InlineProps, 'inlines'>) {
  const { t } = useTranslation();
  return (
    <View role="list" style={styles.lines}>
      {block.items.map(({ children }, index) => (
        <View
          key={index}
          role="listitem"
          accessible
          accessibilityLabel={textOf(children)}
          style={styles.item}
        >
          <Text variant={variant} color={color}>
            {block.ordered ? t('blocks.number', { n: index + 1 }) : t('blocks.bullet')}
          </Text>
          <View style={styles.itemWords}>
            <InlineContent inlines={children} color={color} variant={variant} />
          </View>
        </View>
      ))}
    </View>
  );
}

export interface BlocksProps {
  blocks: readonly Block[];
  renderings: Renderings;
  color?: string;
  variant?: TextVariant;
  /** The padding around the blocks, which code takes back at the accessibility text sizes (DS-03 8.5). */
  outset?: number;
}

/**
 * Authored content (§11.3), drawn from its blocks and never from markup (SEC-08).
 * shortcut: maths, pictures and audio draw as their words, until FE-04a draws them.
 */
export function Blocks({ blocks, renderings, color, variant = 'body', outset = 0 }: BlocksProps) {
  return blocks.map((block, index) => {
    switch (block.type) {
      case 'code':
        return <CodeListing key={index} block={block} renderings={renderings} outset={outset} />;
      case 'paragraph':
        return (
          <InlineContent key={index} inlines={block.children} color={color} variant={variant} />
        );
      case 'quote':
        return <Quote key={index} inlines={block.children} color={color} variant={variant} />;
      case 'list':
        return <List key={index} block={block} color={color} variant={variant} />;
      default:
        return (
          <Text key={index} variant={variant} color={color}>
            {wordsOfBlock(block, renderings)}
          </Text>
        );
    }
  });
}

const styles = StyleSheet.create((theme) => ({
  code: (large: boolean, outset: number) => ({
    marginHorizontal: large ? -outset : 0,
    gap: theme.space.xs,
    paddingVertical: theme.space.md,
    paddingHorizontal: large ? theme.space.md : theme.space.lg,
    borderRadius: large && outset ? 0 : theme.radius.md,
    backgroundColor: theme.colors.surfaceSunken,
    ...(theme.highContrast && { borderWidth: 2, borderColor: theme.colors.borderStrong }),
  }),
  // eslint-disable-next-line repo/tokens-only-styles -- the platform's monospace has no family per weight
  keyword: { color: theme.colors.codeKeyword, fontWeight: 700 },
  string: { color: theme.colors.codeString },
  number: { color: theme.colors.codeNumber },
  comment: { color: theme.colors.textSecondary, fontStyle: 'italic' },
  italic: { fontStyle: 'italic' },
  inlineCode: {
    fontFamily: theme.type.code.fontFamily,
    color: theme.colors.textPrimary,
    backgroundColor: theme.colors.surfaceSunken,
  },
  link: { textDecorationLine: 'underline' },
  lines: { gap: theme.space.sm },
  quote: (rule: string) => ({
    borderStartWidth: 4,
    borderStartColor: rule,
    paddingStart: theme.space.md,
  }),
  item: { flexDirection: 'row', gap: theme.space.sm },
  itemWords: { flex: 1 },
}));
