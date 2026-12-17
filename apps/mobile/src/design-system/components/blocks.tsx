import type { Block } from '@repo/content-blocks';
import { codeRenderingOf, mathRenderingOf, type Renderings } from '@repo/contracts';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { useLargeText } from '../use-large-text';
import { Text, type TextVariant } from './text';

type Code = Extract<Block, { type: 'code' }>;
type Inlines = Extract<Block, { type: 'paragraph' }>['children'];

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

export interface BlocksProps {
  blocks: readonly Block[];
  renderings: Renderings;
  color?: string;
  variant?: TextVariant;
  /** The padding around the blocks, which code takes back at the accessibility text sizes (DS-03 8.5). */
  outset?: number;
}

/**
 * Authored content (§11.3).
 * shortcut: text and code only; any other block, and a mark or a link, draws as its words, until a quiz shows one.
 */
export function Blocks({ blocks, renderings, color, variant, outset = 0 }: BlocksProps) {
  return blocks.map((block, index) =>
    block.type === 'code' ? (
      <CodeListing key={index} block={block} renderings={renderings} outset={outset} />
    ) : (
      <Text key={index} variant={variant} color={color}>
        {wordsOfBlock(block, renderings)}
      </Text>
    ),
  );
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
}));
