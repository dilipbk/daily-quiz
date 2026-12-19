import type { ImageBlock } from '@repo/content-blocks';
import { assetOf, type ImageAsset, type Renderings } from '@repo/contracts';
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { useLargeText } from '../use-large-text';
import { Button, type ButtonProps } from './button';
import { Tappable } from './tappable';
import { Text } from './text';
import { ZoomView } from './zoom-view';

export type PictureStatus = 'loading' | 'slow' | 'loaded' | 'failed';

/** "Still loading" at 2 s; past 5 s a picture counts as failed */
const slowAfter = 2000;
const failAfter = 5000;

/**
 * Where a picture stands. Count `attempt` up to load it again; a failed picture is only tried
 * again that way.
 */
export function usePictureStatus(assetFound: boolean, attempt: number) {
  const [status, setStatus] = useState<PictureStatus>(assetFound ? 'loading' : 'failed');
  useEffect(() => {
    if (!assetFound) return;
    setStatus('loading');
    const slow = setTimeout(() => {
      setStatus((now) => (now === 'loading' ? 'slow' : now));
    }, slowAfter);
    const failed = setTimeout(() => {
      setStatus((now) => (now === 'slow' ? 'failed' : now));
    }, failAfter);
    return () => {
      clearTimeout(slow);
      clearTimeout(failed);
    };
  }, [assetFound, attempt]);
  return [status, setStatus] as const;
}

/** The image asset a block names, if the renderings hold one. */
export function imageOf(assetId: string, renderings: Renderings) {
  const asset = assetOf(assetId, renderings);
  return asset?.kind === 'image' ? asset : undefined;
}

/** Every file of a picture with its size, so expo-image picks the one that fits its box. */
const sourcesOf = (image: ImageAsset) =>
  image.sources.map(({ url, width }) => ({
    uri: url,
    width,
    height: Math.round((width * image.height) / image.width),
  }));

export interface PictureProps {
  block: ImageBlock;
  renderings: Renderings;
  status: PictureStatus;
  onStatus: (status: 'loaded' | 'failed') => void;
  attempt: number;
  /** Width over height of the box; the picture's own shape when left out. */
  aspectRatio?: number;
  /** Square corners, for a picture that runs to the card's edges. */
  flush?: boolean;
}

/**
 * A published picture in a box of its own shape, sized before it loads so nothing moves when it
 * lands. Slow says so; failed shows the alt text, which is never cut (DS-03 8.2, 8.3).
 */
export function Picture({
  block,
  renderings,
  status,
  onStatus,
  attempt,
  aspectRatio,
  flush = false,
}: PictureProps) {
  const { theme } = useUnistyles();
  const image = imageOf(block.assetId, renderings);
  const ratio = aspectRatio ?? (image ? image.width / image.height : 4 / 3);
  const [width, setWidth] = useState(0);
  return (
    <View
      onLayout={({ nativeEvent }) => {
        setWidth(nativeEvent.layout.width);
      }}
      style={styles.box(ratio, flush, status === 'failed' ? width / ratio : undefined)}
    >
      {image && status !== 'failed' && (
        <Image
          key={attempt}
          testID={`picture-${block.assetId}`}
          source={sourcesOf(image)}
          placeholder={image.placeholder && { [image.placeholder.kind]: image.placeholder.hash }}
          contentFit="cover"
          // Only opacity, so it stays under Reduce Motion (DS-03 8.3).
          transition={theme.motion.fast.ms}
          accessible={false}
          style={StyleSheet.absoluteFill}
          onLoad={() => {
            onStatus('loaded');
          }}
          onError={() => {
            onStatus('failed');
          }}
        />
      )}
      {status === 'slow' && <SlowChip />}
      {status === 'failed' && (
        <Text variant="footnote" color={theme.colors.textSecondary}>
          {block.alt}
        </Text>
      )}
    </View>
  );
}

// Its own component, so it takes the current theme when it appears.
function SlowChip() {
  const { t } = useTranslation();
  return (
    <View style={styles.chip}>
      <Text variant="caption" weight={700}>
        {t('picture.slow')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  block: { gap: theme.space.sm, alignItems: 'flex-start' },
  // At the largest text the picture runs to the card's edges, so it grows with the card (DS-03 8.3).
  edge: (outset: number) => ({ alignSelf: 'stretch', marginHorizontal: -outset }),
  opener: (flush: boolean) => ({
    alignSelf: 'stretch',
    borderRadius: flush ? 0 : theme.radius.md,
  }),
  // On a surface of its own: the placeholder under it can be any colour.
  chip: {
    paddingHorizontal: theme.space.sm,
    paddingVertical: theme.space.xs,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.surfaceRaised,
  },
  // Failed keeps at least the picture's height, and grows if its alt text needs more.
  box: (aspectRatio: number, flush: boolean, failedHeight?: number) => ({
    ...(failedHeight === undefined ? { aspectRatio } : { minHeight: failedHeight }),
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    padding: theme.space.md,
    overflow: 'hidden',
    borderRadius: flush ? 0 : theme.radius.md,
    backgroundColor: theme.colors.surfaceSunken,
  }),
}));

export interface PictureBlockProps {
  block: ImageBlock;
  renderings: Renderings;
  /** On a category paper, Reload picture takes the paper's ink. */
  paper?: ButtonProps['paper'];
  color?: string;
  /** The padding around the blocks, which the picture takes back at the accessibility sizes. */
  outset?: number;
  /** False inside an answer: the picture is drawn, and the answer takes the tap. */
  interactive?: boolean;
}

/** An image block: the picture, read by its alt text, and Reload picture when it failed. */
export function PictureBlock({
  block,
  renderings,
  paper,
  color,
  outset = 0,
  interactive = true,
}: PictureBlockProps) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const flush = useLargeText() && outset > 0;
  const [attempt, setAttempt] = useState(0);
  const [zooming, setZooming] = useState(false);
  const image = imageOf(block.assetId, renderings);
  const [status, setStatus] = usePictureStatus(image !== undefined, attempt);
  const picture = (
    <Picture
      block={block}
      renderings={renderings}
      status={status}
      onStatus={setStatus}
      attempt={attempt}
      flush={flush}
    />
  );
  if (!interactive) return picture;
  return (
    <View style={styles.block}>
      <View style={styles.edge(flush ? outset : 0)}>
        {status === 'loaded' ? (
          <Tappable
            role="imagebutton"
            label={block.alt}
            hint={t('zoom.hint')}
            ink={color ?? theme.colors.textPrimary}
            ring={color}
            style={styles.opener(flush)}
            onPress={() => {
              setZooming(true);
            }}
          >
            {picture}
          </Tappable>
        ) : (
          <View
            accessible
            accessibilityRole="image"
            accessibilityLabel={t(status === 'failed' ? 'picture.failed' : 'picture.loading', {
              alt: block.alt,
            })}
            style={styles.opener(flush)}
          >
            {picture}
          </View>
        )}
      </View>
      {zooming && image && (
        <ZoomView
          label={block.alt}
          onClose={() => {
            setZooming(false);
          }}
        >
          <Image
            source={sourcesOf(image)}
            contentFit="contain"
            style={{ width: '100%', aspectRatio: image.width / image.height }}
          />
        </ZoomView>
      )}
      {status === 'failed' && (
        <Button
          label={t('picture.reload')}
          variant="tertiary"
          size="S"
          icon="reload"
          align="start"
          paper={paper}
          onPress={() => {
            setAttempt((n) => n + 1);
          }}
        />
      )}
    </View>
  );
}
