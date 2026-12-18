import { isHttpsUrl, type Block, type Inline, type TextSpan } from '@repo/content-blocks';
import { mathRenderingOf, type Renderings } from '@repo/contracts';
import { openBrowserAsync } from 'expo-web-browser';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import type { Category } from '../../lib/domains';
import { reportError } from '../../lib/reporter';
import { CodeListing } from './code-listing';
import { Formula } from './math';
import { PictureBlock } from './picture';
import { Tappable } from './tappable';
import { Text, type TextProps, type TextVariant } from './text';

type Inlines = readonly Inline[];

// Read as one stop, unless that would swallow a link's own stop.
const hasLink = (inlines: Inlines) => inlines.some(({ type }) => type === 'link');

/** Links that can open stay links; the rest are their words. An answer opens none: a tap answers. */
const withOpenableLinks = (inlines: Inlines, interactive: boolean): Inlines =>
  inlines.flatMap((inline) =>
    inline.type === 'link' && (!interactive || !isHttpsUrl(inline.href))
      ? inline.children
      : [inline],
  );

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

/** Content as plain words: what a label says. */
export const wordsOf = (blocks: readonly Block[], renderings: Renderings) =>
  blocks.map((block) => wordsOfBlock(block, renderings)).join(' ');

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
  /** A clamp for text with no link. */
  clamp?: Pick<TextProps, 'numberOfLines' | 'onTextLayout'>;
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

/** One line of its own, and its own stop (DS-03 8.5). Only https reaches here (SEC-08). */
interface LinkLineProps {
  href: string;
  words: string;
  color?: string;
  variant: TextVariant;
}

function LinkLine({ href, words, color, variant }: LinkLineProps) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const ink = color ?? theme.colors.textPrimary;
  const slop = theme.space.md;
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
      <Text variant={variant} color={ink} style={styles.link}>
        {words}
      </Text>
    </Tappable>
  );
}

interface LinkRun {
  link: Extract<Inline, { type: 'link' }>;
  after: TextSpan[];
}

const closing = /^[\p{Po}\p{Pe}\p{Pf}]+$/u;

/** Text spans in place; each link breaks out onto its own line, keeping the punctuation after it. */
function InlineContent({ inlines, color, variant, clamp }: InlineProps) {
  const runs: (TextSpan[] | LinkRun)[] = [];
  for (const inline of inlines) {
    const last = runs.at(-1);
    if (inline.type === 'link') runs.push({ link: inline, after: [] });
    else if (Array.isArray(last)) last.push(inline);
    else if (last?.after.length === 0 && closing.test(inline.text)) last.after.push(inline);
    else runs.push([inline]);
  }
  const lines = runs.map((run, index) =>
    Array.isArray(run) ? (
      <Text key={index} variant={variant} color={color} {...clamp}>
        {run.map((span, at) => (
          <Span key={at} span={span} variant={variant} />
        ))}
      </Text>
    ) : (
      <View key={index} style={styles.linkLine}>
        <LinkLine
          href={run.link.href}
          words={textOf(run.link.children)}
          color={color}
          variant={variant}
        />
        {run.after.length > 0 && (
          <Text variant={variant} color={color}>
            {run.after.map((span, at) => (
              <Span key={at} span={span} variant={variant} />
            ))}
          </Text>
        )}
      </View>
    ),
  );
  return lines.length === 1 ? lines[0] : <View style={styles.lines}>{lines}</View>;
}

function Quote({ inlines, color, variant }: InlineProps) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  return (
    <View
      accessible={!hasLink(inlines)}
      accessibilityLabel={
        hasLink(inlines) ? undefined : t('blocks.quote', { text: textOf(inlines) })
      }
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
  interactive,
}: { block: Extract<Block, { type: 'list' }>; interactive: boolean } & Omit<
  InlineProps,
  'inlines'
>) {
  const { t } = useTranslation();
  return (
    <View role="list" style={styles.lines}>
      {block.items.map((item, index) => {
        const children = withOpenableLinks(item.children, interactive);
        const number = t('blocks.number', { n: index + 1 });
        // React Native's list role says no count on iOS, so the first item says it (DS-03 8.5).
        const spoken = [
          index === 0 && t('blocks.items', { count: block.items.length }),
          block.ordered && number,
        ]
          .filter(Boolean)
          .join(' ');
        return (
          <View
            key={index}
            role="listitem"
            accessible={!hasLink(children)}
            accessibilityLabel={
              hasLink(children) ? undefined : `${spoken} ${textOf(children)}`.trim()
            }
            style={styles.item}
          >
            {/* Beside a link the marker is its own stop, so it says the count and number or nothing. */}
            <Text
              variant={variant}
              color={color}
              accessibilityLabel={spoken || undefined}
              accessibilityElementsHidden={!spoken}
              importantForAccessibility={spoken ? 'auto' : 'no'}
            >
              {block.ordered ? number : t('blocks.bullet')}
            </Text>
            <View style={styles.itemWords}>
              <InlineContent inlines={children} color={color} variant={variant} />
            </View>
          </View>
        );
      })}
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
  /** The category paper the blocks lie on, if any. */
  paper?: Category;
  clamp?: InlineProps['clamp'];
  /** False inside an answer: maths, links and pictures are drawn, not their own targets. */
  interactive?: boolean;
}

/**
 * Authored content (§11.3), drawn from its blocks and never from markup (SEC-08).
 * Audio draws as its transcript: no audio block reaches a device before V1 (DS-03 8.5).
 */
export function Blocks({
  blocks,
  renderings,
  color,
  variant = 'body',
  outset = 0,
  paper,
  clamp,
  interactive = true,
}: BlocksProps) {
  return blocks.map((block, index) => {
    switch (block.type) {
      case 'code':
        return <CodeListing key={index} block={block} renderings={renderings} outset={outset} />;
      case 'paragraph':
        return (
          <InlineContent
            key={index}
            inlines={withOpenableLinks(block.children, interactive)}
            color={color}
            variant={variant}
            clamp={clamp}
          />
        );
      case 'quote':
        return (
          <Quote
            key={index}
            inlines={withOpenableLinks(block.children, interactive)}
            color={color}
            variant={variant}
          />
        );
      case 'list':
        return (
          <List
            key={index}
            block={block}
            color={color}
            variant={variant}
            interactive={interactive}
          />
        );
      case 'math':
        return (
          <Formula
            key={index}
            block={block}
            renderings={renderings}
            color={color}
            variant={variant}
            onPaper={paper !== undefined}
            interactive={interactive}
          />
        );
      case 'image':
        return (
          <PictureBlock
            key={index}
            block={block}
            renderings={renderings}
            paper={paper}
            color={color}
            outset={outset}
            interactive={interactive}
          />
        );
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
  italic: { fontStyle: 'italic' },
  inlineCode: {
    fontFamily: theme.type.code.fontFamily,
    color: theme.colors.textPrimary,
    backgroundColor: theme.colors.surfaceSunken,
  },
  linkLine: { flexDirection: 'row', alignItems: 'baseline' },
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
