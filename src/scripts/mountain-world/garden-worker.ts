import { drawTerraces } from './terrace-garden';

// Only the seeded vertex streams cross the thread boundary. Materials,
// shadow state, dynamic draw ranges and picking stay in the live scene.
self.onmessage = ({ data }: MessageEvent<boolean>) => {
  const garden = drawTerraces(data);
  const transfer = new Set<ArrayBuffer>();
  for (const bed of garden.beds) {
    for (const [, array] of bed.vertices) transfer.add(array.buffer as ArrayBuffer);
    transfer.add(bed.indices.buffer as ArrayBuffer);
    if (bed.canopy) transfer.add(bed.canopy.rim.buffer as ArrayBuffer);
  }
  self.postMessage(garden, { transfer: [...transfer] });
};
