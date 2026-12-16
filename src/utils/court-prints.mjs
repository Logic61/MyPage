// Handset-sized mip levels for the small drawing buffers. The source maps
// and their permanent URLs remain available for large displays and fallback.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const folder = join(process.cwd(), 'public', 'world');
const sheets = [
  ['mountain-silk-landscape', 920, 94],
  ['cloud-pass-granite', 640, 88],
  ['pine-bark-color', 640, 89],
  ['court-skylight', 1536, 94],
  ['relief-timber', 512, 94],
  ['relief-limestone', 640, 94],
  ['relief-crag', 576, 94],
  ['relief-bark', 448, 94],
];
export const printRun = sheets.map(([name, width, quality]) => {
  const file = name + '.webp';
  const hash = createHash('sha256').update(readFileSync(join(folder, file)))
    .update('1:' + width + ':' + quality).digest('hex').slice(0, 14);
  return {file, plate: name + '-' + hash, width, quality};
});
export const handsetPrints = Object.fromEntries(printRun.map(({file, plate}) => [file, 'handset/' + plate + '.webp']));

export async function packPrint(plate) {
  const sheet = printRun.find(entry => entry.plate === plate);
  if (!sheet) throw Error('Unknown court print');
  const {file, width, quality} = sheet;
  const input = readFileSync(join(folder, file));
  let image = sharp(input).resize({width});
  if (file.startsWith('relief-')) {
    // The fourth channel is roughness, independent of the slope and
    // pigment values in RGB. Never use it as a premultiplication weight.
    const {width: side} = await sharp(input).metadata();
    const alpha = await sharp(input).extractChannel(3).raw().toBuffer();
    const pigment = await sharp(input).removeAlpha().raw().toBuffer();
    const roughness = await sharp(alpha, {raw:{width:side, height:side, channels:1}})
      .resize({width}).greyscale().raw().toBuffer();
    const rgb = await sharp(pigment, {raw:{width:side, height:side, channels:3}})
      .resize({width}).raw().toBuffer();
    image = sharp(rgb, {raw:{width, height:width, channels:3}})
      .joinChannel(roughness, {raw:{width, height:width, channels:1}});
  }
  return image.webp({quality, alphaQuality:100, smartSubsample:true, effort:5}).toBuffer();
}
