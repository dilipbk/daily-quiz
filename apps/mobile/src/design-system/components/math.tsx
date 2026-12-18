import type { MathBlock } from '@repo/content-blocks';
import { mathRenderingOf, type Renderings } from '@repo/contracts';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { useUnistyles } from 'react-native-unistyles';

import { ScrollRow } from './scroll-row';
import { Tappable } from './tappable';
import { Text, type TextVariant } from './text';
import { ZoomView } from './zoom-view';

/** MathJax measures in ex; Inter's x-height is about 0.55 of its size, so a formula sits with the text. */
const emPerEx = 0.55;

export interface MathProps {
  block: MathBlock;
  renderings: Renderings;
  color?: string;
  variant: TextVariant;
  /** On a category paper: the scroll indicator takes the paper's ink. */
  onPaper?: boolean;
  /** False inside an answer: the formula is drawn, and the answer takes the tap. */
  interactive?: boolean;
}

/**
 * A formula rendered when it was published, in the ink of what holds it. It grows with the text
 * and scrolls sideways when wider than its row (DS-03 8.5).
 */
export function Formula({
  block,
  renderings,
  color,
  variant,
  onPaper,
  interactive = true,
}: MathProps) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const { fontScale } = useWindowDimensions();
  const [room, setRoom] = useState<number>();
  const [zooming, setZooming] = useState(false);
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
  const label = rendering.speech ?? block.latex;
  const svg = (
    <View testID="formula" style={{ width, height: rendering.heightEx * ex }}>
      <SvgXml xml={rendering.svg} width="100%" height="100%" color={ink} />
    </View>
  );
  const picture = interactive ? (
    <Tappable
      role="imagebutton"
      label={label}
      hint={t(wide ? 'blocks.swipeOrZoom' : 'zoom.hint')}
      ink={ink}
      ring={color}
      hug
      onPress={() => {
        setZooming(true);
      }}
    >
      {svg}
    </Tappable>
  ) : (
    svg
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
      {zooming && (
        <ZoomView
          label={label}
          onClose={() => {
            setZooming(false);
          }}
        >
          <View style={{ width: '100%', aspectRatio: rendering.widthEx / rendering.heightEx }}>
            <SvgXml
              xml={rendering.svg}
              width="100%"
              height="100%"
              color={theme.colors.textPrimary}
            />
          </View>
        </ZoomView>
      )}
    </View>
  );
}
