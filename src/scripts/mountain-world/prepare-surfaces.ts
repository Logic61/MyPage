import type { PreparedSurfaces } from './surface-pixels';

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

function generateBatch(signal: AbortSignal, batch: SurfaceBatch): Promise<PreparedSurfaces | undefined> {
  return new Promise(resolve => {
    if (signal.aborted) { resolve(undefined); return; }
    let worker: Worker;
    try {
      worker = new Worker(new URL('./surface-worker.ts', import.meta.url), { type: 'module' });
    } catch {
      resolve(undefined);
      return;
    }
    function finish(maps?: PreparedSurfaces) {
      window.removeEventListener('pagehide', onHide);
      signal.removeEventListener('abort', cancel);
      worker.terminate();
      resolve(maps);
    }
    function cancel() { finish(); }
    function onHide(event: PageTransitionEvent) {
      if (!event.persisted) finish();
    }
    worker.onmessage = (event: MessageEvent<PreparedSurfaces>) => finish(event.data);
    worker.onerror = () => finish();
    worker.onmessageerror = () => finish();
    window.addEventListener('pagehide', onHide);
    signal.addEventListener('abort', cancel, { once: true });
    try { worker.postMessage(batch); } catch { finish(); }
  });
}
