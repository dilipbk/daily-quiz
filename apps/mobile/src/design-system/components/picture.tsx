import type { ImageBlock } from '@repo/content-blocks';
import { assetOf, type ImageAsset, type Renderings } from '@repo/contracts';
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { Button, type ButtonProps } from './button';
import { Tappable } from './tappable';
import { Text } from './text';
import { ZoomView } from './zoom-view';

export type PictureStatus = 'loading' | 'slow' | 'loaded' | 'failed';

/** "Still loading" at 2 s; past 5 s a picture counts as failed (DS-04 ruling 7). */
const slowAfter = 2000;
const failAfter = 5000;

/**
 * Where a picture stands. Count `attempt` up to load it again. A picture that arrives after the
 * ceiling still shows.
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
}: PictureProps) {
  const { theme } = useUnistyles();
  const reduceMotion = useReducedMotion();
  const asset = assetOf(block.assetId, renderings);
  const image = asset?.kind === 'image' ? asset : undefined;
  const ratio = aspectRatio ?? (image ? image.width / image.height : 4 / 3);
  const [width, setWidth] = useState(0);
  return (
    <View
      onLayout={({ nativeEvent }) => {
        setWidth(nativeEvent.layout.width);
      }}
      style={styles.box(ratio, status === 'failed' ? width / ratio : undefined)}
    >
      {image && status !== 'failed' && (
        <Image
          key={attempt}
          testID={`picture-${block.assetId}`}
          source={sourcesOf(image)}
          placeholder={image.placeholder && { [image.placeholder.kind]: image.placeholder.hash }}
          contentFit="cover"
          transition={reduceMotion ? 0 : theme.motion.fast.ms}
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

// Its own component, so it takes the current theme when it appears (FE-24).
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
  opener: { alignSelf: 'stretch', borderRadius: theme.radius.md },
  // On a surface of its own: the placeholder under it can be any colour.
  chip: {
    paddingHorizontal: theme.space.sm,
    paddingVertical: theme.space.xs,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.surfaceRaised,
  },
  // Failed keeps at least the picture's height, and grows if its alt text needs more.
  box: (aspectRatio: number, failedHeight?: number) => ({
    ...(failedHeight === undefined ? { aspectRatio } : { minHeight: failedHeight }),
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    padding: theme.space.md,
    overflow: 'hidden',
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surfaceSunken,
  }),
}));

export interface PictureBlockProps {
  block: ImageBlock;
  renderings: Renderings;
  /** On a category paper, Reload picture takes the paper's ink. */
  paper?: ButtonProps['paper'];
  color?: string;
}

/** An image block: the picture, read by its alt text, and Reload picture when it failed. */
export function PictureBlock({ block, renderings, paper, color }: PictureBlockProps) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const [attempt, setAttempt] = useState(0);
  const [zooming, setZooming] = useState(false);
  const [status, setStatus] = usePictureStatus(
    assetOf(block.assetId, renderings) !== undefined,
    attempt,
  );
  const label = {
    loading: t('picture.loading', { alt: block.alt }),
    slow: t('picture.loading', { alt: block.alt }),
    loaded: block.alt,
    failed: t('picture.failed', { alt: block.alt }),
  }[status];
  const asset = assetOf(block.assetId, renderings);
  const picture = (
    <Picture
      block={block}
      renderings={renderings}
      status={status}
      onStatus={setStatus}
      attempt={attempt}
    />
  );
  return (
    <View style={styles.block}>
      {status === 'loaded' && asset?.kind === 'image' ? (
        <Tappable
          role="imagebutton"
          label={block.alt}
          hint={t('zoom.hint')}
          ink={color ?? theme.colors.textPrimary}
          ring={color}
          style={styles.opener}
          onPress={() => {
            setZooming(true);
          }}
        >
          {picture}
          {zooming && (
            <ZoomView
              label={block.alt}
              onClose={() => {
                setZooming(false);
              }}
            >
              <Image
                source={sourcesOf(asset)}
                contentFit="contain"
                style={{ width: '100%', aspectRatio: asset.width / asset.height }}
              />
            </ZoomView>
          )}
        </Tappable>
      ) : (
        <View accessible accessibilityRole="image" accessibilityLabel={label} style={styles.opener}>
          {picture}
        </View>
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
