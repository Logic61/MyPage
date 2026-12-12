import { definitions, generateSurfacePixels, type PreparedSurfaces, type SurfaceKind } from './surface-pixels';

import type { SurfaceBatch } from './prepare-surfaces';

// The 1024² stone, two dense stone patterns and grain take about half the CPU time.
// Each generator owns its seed, so splitting the work leaves the maps identical.
const major = new Set<SurfaceKind>(['stone', 'darkStone', 'ground', 'wood']);
self.onmessage = ({ data }: MessageEvent<SurfaceBatch>) => {
  const maps: PreparedSurfaces = new Map();
  const buffers: ArrayBuffer[] = [];
  for (const kind of Object.keys(definitions) as SurfaceKind[]) {
    if (data !== 'all' && major.has(kind) !== (data === 'stonework')) continue;
    const pixels = generateSurfacePixels(kind);
    maps.set(kind, pixels);
    buffers.push(pixels.albedo.buffer, pixels.normal.buffer, pixels.orm.buffer);
  }
  self.postMessage(maps, { transfer: buffers });
};
