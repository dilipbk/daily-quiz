import sharp from 'sharp';

/**
 * A 1600 by 1200 PNG, the same bytes every run. With `grain` 24 it compresses like a photograph;
 * with 255 it is noise, and no variant at 1200 wide fits the 150,000-byte limit.
 */
export function picture(grain: number, width = 1600): Promise<Buffer> {
  const height = (width * 3) / 4;
  let seed = 1;
  const random = (): number => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  const raw = Buffer.alloc(width * height * 3);
  for (let y = 0, i = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      for (let c = 0; c < 3; c += 1, i += 1) {
        const wave = 100 * Math.sin(x / (40 + 30 * c)) * Math.cos(y / (55 + 20 * c));
        raw[i] = Math.max(0, Math.min(255, 128 + wave + grain * (random() - 0.5)));
      }
    }
  }
  return sharp(raw, { raw: { width, height, channels: 3 } })
    .png()
    .toBuffer();
}
