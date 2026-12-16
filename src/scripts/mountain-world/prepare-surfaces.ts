import type { PreparedSurfaces } from './surface-pixels';
import type { Garden } from './terrace-garden';

export type SurfaceBatch = 'all' | 'stonework' | 'finishes';

/** Leave capacity for the model decoder, main thread and GPU driver during entry. */
export async function prepareSurfacePixels(signal: AbortSignal): Promise<PreparedSurfaces | undefined> {
  if ((window.navigator?.hardwareConcurrency ?? 1) < 8) return generateBatch(signal, 'all');
  const [stone, finishes] = await Promise.all([generateBatch(signal, 'stonework'), generateBatch(signal, 'finishes')]);
  if (signal.aborted) return undefined;
  // If one worker fails the library regenerates just the missing surfaces.
  if (!stone || !finishes) return stone ?? finishes;
  for (const [kind, pixels] of finishes) stone.set(kind, pixels);
  return stone;
}

function generateBatch(signal: AbortSignal, batch: SurfaceBatch) {
  return prepare<PreparedSurfaces>(signal, batch, () =>
    new Worker(new URL('./surface-worker.ts', import.meta.url), { type: 'module' }));
}

export function prepareTerraces(signal: AbortSignal, coarse: boolean) {
  return prepare<Garden>(signal, coarse, () =>
    new Worker(new URL('./garden-worker.ts', import.meta.url), { type: 'module' }));
}

function prepare<T>(signal: AbortSignal, batch: SurfaceBatch | boolean, create: () => Worker): Promise<T | undefined> {
  return new Promise(resolve => {
    if (signal.aborted) { resolve(undefined); return; }
    let worker: Worker;
    try {
      worker = create();
    } catch {
      resolve(undefined);
      return;
    }
    let done = false;
    function finish(maps?: T) {
      if (done) return;
      done = true;
      window.removeEventListener('pagehide', onHide);
      signal.removeEventListener('abort', cancel);
      worker.terminate();
      resolve(maps);
    }
    function cancel() { finish(); }
    function onHide(event: PageTransitionEvent) {
      if (!event.persisted) finish();
    }
    worker.onmessage = (event: MessageEvent<T>) => finish(event.data);
    worker.onerror = () => finish();
    worker.onmessageerror = () => finish();
    window.addEventListener('pagehide', onHide);
    signal.addEventListener('abort', cancel, { once: true });
    try { worker.postMessage(batch); } catch { finish(); }
  });
}
