import type { CodeBlock } from '@repo/content-blocks';
import { themes } from '@repo/design-tokens';
import { codeRenderingOf, type Renderings } from '@repo/contracts';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { useLargeText } from '../use-large-text';
import { ScrollRow } from './scroll-row';
import { Text } from './text';

interface Token {
  readonly text: string;
  readonly kind: string;
}

/** A zero-width space: at the accessibility sizes a line may break here, and not inside a token. */
const mayBreak = String.fromCodePoint(0x200b);

/** A continuation hangs by four characters (DS-03 8.5); a monospace advance is about 0.6 of its size. */
const hangWidth = 4 * 0.6 * themes.light.type.code.fontSize;

/** The tokens of one line cut into the platform's visual lines, by their lengths in characters. */
function cut(tokens: readonly Token[], lengths: readonly number[]): Token[][] {
  const rows: Token[][] = [];
  let rest = [...tokens];
  for (const length of lengths) {
    const row: Token[] = [];
    let room = length;
    while (room > 0 && rest[0]) {
      const [token, ...others] = rest;
      const taken = token.text.slice(0, room);
      row.push({ ...token, text: taken });
      room -= taken.length;
      rest =
        taken === token.text
          ? others
          : [{ ...token, text: token.text.slice(taken.length) }, ...others];
    }
    rows.push(row);
  }
  return rows;
}

function Tokens({ tokens }: { tokens: readonly Token[] }) {
  const roles: Partial<Record<string, object>> = {
    keyword: styles.keyword,
    string: styles.string,
    number: styles.number,
    comment: styles.comment,
  };
  return tokens.map(({ text, kind }, at) => (
    <Text key={at} style={roles[kind]}>
      {text}
    </Text>
  ));
}

/**
 * One line of source at the accessibility sizes: it wraps between tokens, and each continuation
 * hangs and starts with ↪, so it can't be read as the language's own indent. Read as one line.
 */
function WrappedLine({ tokens, index }: { tokens: readonly Token[]; index: number }) {
  const { fontScale } = useWindowDimensions();
  // Measured again when the text size changes.
  const [measured, setMeasured] = useState<{ fontScale: number; rows: Token[][] }>();
  const rows = measured?.fontScale === fontScale ? measured.rows : undefined;
  const indent = fontScale * hangWidth;
  const words = tokens.map(({ text }) => text).join('');
  const spaced = tokens.map((token, at) => ({
    ...token,
    text: at > 0 ? mayBreak + token.text : token.text,
  }));
  return (
    <View accessible accessibilityLabel={words}>
      {rows && rows.length > 1 ? (
        rows.map((row, at) => (
          <View key={at} style={at > 0 && { paddingStart: indent }}>
            {at > 0 && <Continued />}
            <Text variant="code" android_hyphenationFrequency="none">
              <Tokens
                tokens={row.map((token) => ({
                  ...token,
                  text: token.text.replaceAll(mayBreak, ''),
                }))}
              />
            </Text>
          </View>
        ))
      ) : (
        // Measured in the width a continuation has, so no piece wraps again once it hangs.
        <View style={{ paddingStart: indent }}>
          <Text
            testID={`code-line-${String(index)}`}
            variant="code"
            android_hyphenationFrequency="none"
            onTextLayout={({ nativeEvent }) => {
              if (nativeEvent.lines.length > 1) {
                setMeasured({
                  fontScale,
                  rows: cut(
                    spaced,
                    nativeEvent.lines.map((line) => line.text.length),
                  ),
                });
              }
            }}
          >
            <Tokens tokens={spaced} />
          </Text>
        </View>
      )}
    </View>
  );
}

export interface CodeListingProps {
  block: CodeBlock;
  renderings: Renderings;
  outset: number;
}

/** A listing in the platform's monospace. Its colours are never the only sign of a token's role. */
export function CodeListing({ block, renderings, outset }: CodeListingProps) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const large = useLargeText();
  const language = block.language.charAt(0).toUpperCase() + block.language.slice(1);
  const lines: readonly (readonly Token[])[] =
    codeRenderingOf(block, renderings)?.lines ??
    block.source.split('\n').map((text) => [{ text, kind: 'plain' }]);
  return (
    <View style={styles.code(large, outset)}>
      <Text
        variant="caption"
        color={theme.colors.textSecondary}
        accessibilityLabel={t('code.label', { language })}
      >
        {language}
      </Text>
      {large ? (
        lines.map((tokens, index) => <WrappedLine key={index} tokens={tokens} index={index} />)
      ) : (
        <ScrollRow>
          <View>
            {lines.map((tokens, index) => (
              <Text key={index} variant="code" android_hyphenationFrequency="none">
                <Tokens tokens={tokens} />
              </Text>
            ))}
          </View>
        </ScrollRow>
      )}
    </View>
  );
}

// Its own component, so it takes the current theme when it appears.
function Continued() {
  const { t } = useTranslation();
  return (
    <Text variant="code" style={[styles.comment, styles.mark]}>
      {t('code.continued')}
    </Text>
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
  mark: { position: 'absolute', start: 0 },
}));
