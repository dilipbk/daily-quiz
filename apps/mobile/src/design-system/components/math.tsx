import type { MathBlock } from '@repo/content-blocks';
import { mathRenderingOf, type Renderings } from '@repo/contracts';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { useUnistyles } from 'react-native-unistyles';

import { ScrollRow } from './scroll-row';
import { Text, type TextVariant } from './text';

/** MathJax measures in ex; Inter's x-height is about 0.55 of its size, so a formula sits with the text. */
const emPerEx = 0.55;

export interface MathProps {
  block: MathBlock;
  renderings: Renderings;
  color?: string;
  variant: TextVariant;
  /** On a category paper: the scroll indicator takes the paper's ink. */
  onPaper?: boolean;
}

/**
 * A formula rendered when it was published, in the ink of what holds it. It grows with the text
 * and scrolls sideways when wider than its row (DS-03 8.5).
 */
export function Formula({ block, renderings, color, variant, onPaper }: MathProps) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const { fontScale } = useWindowDimensions();
  const [room, setRoom] = useState<number>();
  const rendering = mathRenderingOf(block, renderings);
  const ink = color ?? theme.colors.textPrimary;
  if (!rendering) {
    return (
      <Text variant={variant} color={color}>
        {block.latex}
      </Text>
    );
  }
  const ex = theme.type[variant].fontSize * fontScale * emPerEx;
  const width = rendering.widthEx * ex;
  const wide = room !== undefined && width > room;
  const picture = (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={rendering.speech ?? block.latex}
      accessibilityHint={wide ? t('blocks.swipe') : undefined}
      style={{ width, height: rendering.heightEx * ex }}
    >
      <SvgXml xml={rendering.svg} width="100%" height="100%" color={ink} />
    </View>
  );
  return (
    <View
      testID="math-row"
      onLayout={({ nativeEvent }) => {
        setRoom(nativeEvent.layout.width);
      }}
    >
      {wide ? (
        <ScrollRow ink={onPaper ? ink : undefined} contentWidth={width}>
          {picture}
        </ScrollRow>
      ) : (
        picture
      )}
    </View>
  );
}
