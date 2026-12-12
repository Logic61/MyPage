/**
 * Pack the supplied 雷纹/7.png and 雷纹/16.png into one linear data texture.
 * Usage: node tools/blender/pack-yunlei.mjs <folder>
 * The GLB meshes keep their original UVs. Top to bottom: medallion, band, cloud.
 */
import sharp from 'sharp';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const clamp = (x) => Math.max(0, Math.min(1, x));
async function source(name, sha, ink) {
  const file = await readFile(join(process.argv[2], name));
  if (createHash('sha256').update(file).digest('hex') !== sha) {
    throw Error(name + ' does not match the original. Check the crop and channel selection.');
  }
  const {
    data,
    info: { width, height },
  } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  function sample(x, y) {
    if (x < 0 || x >= width || y < 0 || y >= height) return 0;
    const k = 3 * (x + y * width);
    return clamp(ink(data[k], data[k + 1]));
  }
  return (x, y) => {
    const ix = Math.floor(x),
      iy = Math.floor(y),
      u = x - ix,
      v = y - iy;
    return (
      (1 - v) * ((1 - u) * sample(ix, iy) + u * sample(ix + 1, iy)) +
      v * ((1 - u) * sample(ix, iy + 1) + u * sample(ix + 1, iy + 1))
    );
  };
}

const red = await source(
  '7.png',
  '54c71a190eed8e597c6b6262fb3edba20ab49510d6b23ca2e7ebf70bc5a81a87',
  (r, g) => (r - g - 19) / 49,
);
const cloud = await source(
  '16.png',
  '1165aef20b2eafadd77673f209c709582772b729c23f87edcdf431a5070163f7',
  (_, g) => (188 - g) / 112,
);
const width = 1024,
  height = 1536;
const mask = Buffer.alloc(width * height);
for (let y = 0; y < height; y++)
  for (let x = 0; x < width; x++) {
    const u = (x + 0.5) / width;
    let coverage;
    if (y < 1024) {
      // Correct for the scan's elliptical aspect. Fill the cropped left margin
      // from the corresponding part of the opposite side of the same impression.
      const dx = (u - 0.5) * 1136,
        dy = (y + 0.5 - 512) * 1.028;
      coverage = 535 + dx < 3 ? red(535 - dx, 531 - dy) : red(535 + dx, 531 + dy);
    } else if (y < 1280) {
      // Unwrap two complete opposing turns of the upper outer register.
      const angle = ((u * 382 + 510 - 800) * Math.PI) / 1600;
      const radius = 523 - ((y - 1024) * 142) / 256;
      coverage = red(535 + 1.07 * radius * Math.sin(angle), 531 - radius * Math.cos(angle));
      coverage *= clamp((y - 1055) / 5) * clamp((1253 - y) / 5);
    } else {
      coverage = cloud((u - 0.5) * 560 + 249, (y - 1408) * 0.87 + 109);
    }
    mask[y * width + x] = 255 * coverage;
  }
// Sample the scan for both pigment and bevel normals. Antialias the shoulder
// of each stroke offline rather than taking extra taps in the fragment shader.
const blurred = await sharp(mask, { raw: { width, height, channels: 1 } })
  .greyscale()
  .blur(1.85)
  .raw()
  .toBuffer();
const packed = Buffer.alloc(width * height * 3);
const slope = (d) => Math.round(127.5 + 127.5 * Math.tanh(d / 124));
for (let i = 0; i < mask.length; i++) {
  const x = i % width;
  packed[3 * i] = slope(blurred[i + (x === 0 ? width - 1 : -1)] - blurred[i + (x === width - 1 ? 1 - width : 1)]);
  packed[3 * i + 1] = slope((blurred[i - width] || 0) - (blurred[i + width] || 0));
  packed[3 * i + 2] = mask[i];
}
await sharp(packed, { raw: { width, height, channels: 3 } })
  .webp({ quality: 94 })
  .toFile('public/world/yunlei.webp');

// The fall screen and the achievement use the original impressions as
// CSS masks. Only the blue channel carries ink, the other two are normals.
const alpha = await sharp('public/world/yunlei.webp').resize(256, 384).extractChannel(2).raw().toBuffer();
await sharp({ create: { width: 256, height: 384, channels: 3, background: '#fff' } })
  .joinChannel(alpha, { raw: { width: 256, height: 384, channels: 1 } })
  .webp({ lossless: true })
  .toFile('src/assets/yunlei-ink.webp');
