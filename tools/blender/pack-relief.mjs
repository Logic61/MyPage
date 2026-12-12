/** Pack Poly Haven's CC0 1K JPEGs as (normal XY, luminance, roughness).
 * Pass a folder containing <asset>-{Diffuse,nor_gl,Rough}.jpg.
 * Optional second argument selects one material, e.g. "bark".
 * The shader restores the tangent slope before projecting in world metres.
 */
import sharp from 'sharp';
import { join } from 'node:path';
const sources = [
  ['concrete_floor_worn_001', 'limestone', 86, 4, 5, 138],
  ['rock_face_03', 'crag', 105, 16, 1, 209],
  ['wood_table_worn', 'timber', 53, 9, 3, 185],
  ['bark_brown_02', 'bark', 87, 23, 1, 230],
];
const byte = (x) => Math.min(255, Math.max(0, Math.round(x)));
for (const [name, kind, mean, sigma, gain, rough] of sources) {
  if (process.argv[3] && process.argv[3] !== kind) continue;
  const size = kind === 'bark' ? 640 : kind === 'timber' ? 768 : 1024;
  const read = (channel) =>
    sharp(join(process.argv[2], name + '-' + channel + '.jpg'))
      .resize(size, size)
      .toColourspace('srgb')
      .raw()
      .toBuffer();
  const [n, d, r] = await Promise.all(['nor_gl', 'Diffuse', 'Rough'].map(read));
  const pixels = Buffer.alloc(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    pixels[4 * i] = byte(128 + (n[i * 3] - 127.5) * gain);
    pixels[4 * i + 1] = byte(128 + (n[i * 3 + 1] - 127.5) * gain);
    const luminance = 0.21 * d[i * 3] + 0.72 * d[i * 3 + 1] + 0.07 * d[i * 3 + 2];
    pixels[4 * i + 2] = byte(128 + ((luminance - mean) * 32) / sigma);
    pixels[4 * i + 3] = byte(128 + Math.round((r[i * 3] - rough) / 6) * 12);
  }
  await sharp(pixels, { raw: { width: size, height: size, channels: 4 } })
    .webp({ quality: kind === 'bark' ? 84 : 90, alphaQuality: 72 })
    .toFile('public/world/relief-' + kind + '.webp');
}
