/**
 * Bake sky visibility from the packed, placed meshes. Run from the project root
 * after exporting the court. No browser or GPU is needed. 12.5 cm cubic cells,
 * +Y up, horizontal slices tiled in an 8 by 12 atlas.
 */
import { readFile } from 'node:fs/promises';
import { Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import sharp from 'sharp';

globalThis.self = globalThis;
globalThis.createImageBitmap = async () => ({ width: 1, height: 1, close() {} });
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const width = 256,
  plane = width * width,
  height = 96;
const occupied = new Uint8Array(plane * height);
const a = new Vector3(),
  b = new Vector3(),
  c = new Vector3();
function triangle() {
  // Sweep a pair of edges. Step at most half a voxel so
  // thin plaster, lattice and bargeboards still close the roof silhouette.
  if (
    Math.max(a.y, b.y, c.y) < 4 ||
    Math.min(a.y, b.y, c.y) > height ||
    Math.min(a.z, b.z, c.z) >= width ||
    Math.min(a.x, b.x, c.x) >= width
  )
    return;
  const m = Math.max(1, Math.ceil(2 * a.distanceTo(b))),
    n = Math.max(1, Math.ceil(2 * a.distanceTo(c)));
  for (let i = 0; i <= m; ++i) {
    const t = i / m,
      x = a.x + t * (b.x - a.x),
      y = a.y + t * (b.y - a.y),
      z = a.z + t * (b.z - a.z);
    for (let j = 0; j <= (1 - t) * n; ++j) {
      const ix = Math.floor(x + (j / n) * (c.x - a.x)),
        iy = Math.floor(y + (j / n) * (c.y - a.y)),
        iz = Math.floor(z + (j / n) * (c.z - a.z));
      if (ix >= 0 && ix < width && iz >= 0 && iz < width && iy >= 4 && iy < height)
        occupied[iy * plane + iz * width + ix] = 1;
    }
  }
}
// Oblique projections of the actual tools onto the three work surfaces.
// Millimetre-scale contacts would otherwise disappear in the coarse sky field.
const desks = [
  [-1.25, -10.7275, 2.5, 0.975, 1.7385],
  [7.59, -2.765, 1, 2.23, 1.089],
  [8.14, -2.695, 0.48, 2.09, 1.469],
].map(([x, z, w, d, y]) => ({ x, z, w, d, y, triangles: [] }));
function collectDesk(x, y, z) {
  for (const desk of desks) {
    const t = [x, y, z].map((p) => [(p.x - 128) / 8 - desk.x, (p.z - 112) / 8 - desk.z, p.y / 8 - desk.y]);
    if (
      t.every(
        ([u, v, h]) => h >= -0.002 && h < 0.74 && u > -0.28 && u < desk.w + 0.28 && v > -0.25 && v < desk.d + 0.25,
      ) &&
      t.some((p) => p[2] > 0.0012)
    )
      desk.triangles.push(t);
  }
}
function contacts({ triangles, w, d }) {
  const W = 768,
    H = 384,
    samples = 72;
  const light = new Float32Array(W * H),
    mask = new Uint8Array(W * H);
  for (let k = 0; k < samples; k++) {
    mask.fill(0);
    const a = k * 2.399963,
      r = 1.17 * Math.sqrt((k + 0.5) / samples);
    const dx = Math.cos(a) * r + 0.19,
      dz = Math.sin(a) * r - 0.24;
    const project = ([x, z, h]) => [((x + dx * h) * W) / w, ((z + dz * h) * H) / d];
    for (const t of triangles) {
      const [[x, y], [s, v], [u, b]] = t.map(project);
      const x0 = Math.max(0, Math.floor(Math.min(x, s, u))),
        x1 = Math.min(W - 1, Math.ceil(Math.max(x, s, u)));
      const y0 = Math.max(0, Math.floor(Math.min(y, v, b))),
        y1 = Math.min(H - 1, Math.ceil(Math.max(y, v, b)));
      const det = (s - x) * (b - y) - (v - y) * (u - x);
      if (Math.abs(det) < 1e-5) continue;
      for (let j = y0; j <= y1; j++)
        for (let i = x0; i <= x1; i++) {
          const l = ((i + 0.5 - x) * (b - y) - (j + 0.5 - y) * (u - x)) / det;
          const m = ((j + 0.5 - y) * (s - x) - (i + 0.5 - x) * (v - y)) / det;
          if (l >= 0 && m >= 0 && l + m <= 1) mask[j * W + i] = 1;
        }
    }
    for (let i = 0; i < mask.length; i++) light[i] += mask[i];
  }
  return Buffer.from(light.map((n) => 255 - Math.round((209 * n) / samples)));
}
for (const name of ['court-fabric', 'architecture', 'hall-roofs', 'scholars-rooms', 'garden-landscape']) {
  const data = await readFile('public/world/blender/' + name + '.glb');
  const { scene } = await loader.parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength), '');
  scene.updateMatrixWorld(true);
  scene.traverse((node) => {
    if (!node.isMesh || /needle|understory|swift|pondmirror|springveils|glow|flame/i.test(node.material.name)) return;
    const {
      index,
      attributes: { position },
    } = node.geometry;
    const vertex = (point, k) =>
      point
        .fromBufferAttribute(position, index ? index.getX(k) : k)
        .applyMatrix4(node.matrixWorld)
        .multiplyScalar(8)
        .add(offset);
    const offset = new Vector3(128, 0, 112);
    for (let i = 0; i < (index?.count ?? position.count); i += 3) {
      vertex(a, i);
      vertex(b, i + 1);
      vertex(c, i + 2);
      triangle();
      if (name === 'scholars-rooms') collectDesk(a, b, c);
    }
  });
}
await sharp(Buffer.concat(desks.map(contacts)), { raw: { width: 768, height: 1152, channels: 1 } })
  .blur(1.1)
  .webp({ quality: 90 })
  .toFile('public/world/work-surfaces.webp');
// Integrate a cosine-weighted hemisphere from the upper slice down. The
// interpolation broadens the penumbra as the occluder gets farther away.
const sky = new Float32Array(occupied.length);
const samples = 36;
for (let k = 0; k < samples; k++) {
  const az = k * 2.399963,
    r = Math.sqrt((k + 0.5) / (samples - k - 0.5));
  const dx = Math.cos(az) * r,
    dz = Math.sin(az) * r;
  const sx = Math.floor(dx),
    sz = Math.floor(dz),
    tx = dx - sx,
    tz = dz - sz;
  const decay = Math.exp((-0.125 * Math.sqrt(1 + r * r)) / 12);
  let source = new Float32Array(plane),
    target = new Float32Array(plane);
  for (let y = height - 1; y >= 0; --y) {
    for (let z = 0; z < width; z++)
      for (let x = 0; x < width; x++) {
        const i = z * width + x,
          g = i + plane * y,
          j = i + sz * width + sx;
        const shadow =
          x + sx < 0 || x + sx >= width - 1 || z + sz < 0 || z + sz >= width - 1
            ? 0
            : ((1 - tz) * ((1 - tx) * source[j] + tx * source[j + 1]) +
                tz * ((1 - tx) * source[j + width] + tx * source[j + width + 1])) *
              decay;
        target[i] = occupied[g] ? 1 : shadow;
        sky[g] += shadow;
      }
    [source, target] = [target, source];
  }
}
const pixels = Buffer.alloc(occupied.length);
for (let y = 0; y < height; ++y)
  for (let z = 0; z < width; ++z)
    for (let x = 0; x < width; ++x) {
      const index = y * plane + z * width + x;
      const col = (y % 8) * width + x,
        row = (y >> 3) * width + z;
      pixels[row * width * 8 + col] = Math.round((1 - sky[index] / samples) * 255);
    }
await sharp(pixels, { raw: { width: width * 8, height: width * 12, channels: 1 } })
  .webp({ quality: 91 })
  .toFile('public/world/court-skylight.webp');
