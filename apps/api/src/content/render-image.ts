import type { ImageAsset } from '@repo/contracts';
import sharp from 'sharp';
import { rgbaToThumbHash } from 'thumbhash';
import { ContentRefusal } from './refusal.ts';

/** The widths a device chooses from. An original narrower than the widest is refused (ADR 0059). */
const WIDTHS = [480, 800, 1200] as const;
const WIDEST = 1200;
const FORMATS = { avif: { quality: 50 }, webp: { quality: 75 } } as const;
/** Spec §15.2's 150 KB, read as the smaller of its two meanings. */
const MAX_VARIANT_BYTES = 150_000;

export interface ImageFile {
  readonly key: string;
  readonly data: Buffer;
  readonly contentType: string;
}

/**
 * An original as the six files a device chooses from, and the asset that names them. Refuses an
 * original that can't be read, is too narrow, or has a variant over the limit.
 */
export async function renderImage(input: {
  assetId: string;
  sha256: string;
  original: Uint8Array;
  baseUrl: string;
}): Promise<{ asset: ImageAsset; files: ImageFile[] }> {
  const { assetId, sha256, original, baseUrl } = input;
  const refusal = (why: string): ContentRefusal =>
    new ContentRefusal(`The image "${assetId}" can't be published: ${why}`);
  // Output carries no EXIF, ICC or XMP: sharp drops them unless asked to keep them.
  const open = () => sharp(original, { limitInputPixels: 24_000_000, failOn: 'error' }).rotate();
  try {
    const { format, pages } = await open().metadata();
    if (!['png', 'jpeg', 'webp'].includes(format) || (pages ?? 1) > 1) {
      throw refusal('it must be a still PNG, JPEG or WebP.');
    }
    const variants = await Promise.all(
      WIDTHS.flatMap((width) =>
        (['avif', 'webp'] as const).map(async (as) => {
          const { data, info } = await open()
            .resize({ width, withoutEnlargement: true })
            [as](FORMATS[as])
            .toBuffer({ resolveWithObject: true });
          const key = `images/${assetId}/${sha256}/${String(width)}.${as}`;
          return { as, width, key, height: info.height, drawn: info.width, data };
        }),
      ),
    );
    // No variant is enlarged, so the widest one drawn is as wide as the original allows.
    const width = Math.max(...variants.map((variant) => variant.drawn));
    if (width < WIDEST) {
      throw refusal(
        `it is ${String(width)} pixels wide, and must be at least ${String(WIDEST)} pixels.`,
      );
    }
    const heavy = variants.find((variant) => variant.data.byteLength > MAX_VARIANT_BYTES);
    if (heavy !== undefined) {
      throw refusal(
        `at ${String(heavy.width)} pixels its ${heavy.as} is ${heavy.data.byteLength.toLocaleString('en')} bytes, over the limit of ${MAX_VARIANT_BYTES.toLocaleString('en')} bytes. Use a simpler picture.`,
      );
    }
    const thumb = await open()
      .resize(100, 100, { fit: 'inside' })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    return {
      files: variants.map(({ key, data, as }) => ({ key, data, contentType: `image/${as}` })),
      asset: {
        assetId,
        kind: 'image',
        width,
        height: Math.max(...variants.map((variant) => variant.height)),
        placeholder: {
          kind: 'thumbhash',
          hash: Buffer.from(
            rgbaToThumbHash(thumb.info.width, thumb.info.height, thumb.data),
          ).toString('base64'),
        },
        sources: variants.map((variant) => ({
          url: `${baseUrl}/${variant.key}`,
          format: variant.as,
          width: variant.width,
          bytes: variant.data.byteLength,
        })),
      },
    };
  } catch (error) {
    if (error instanceof ContentRefusal) throw error;
    throw refusal('it could not be read as a picture.');
  }
}
