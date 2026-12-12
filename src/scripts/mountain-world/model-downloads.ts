const files = {
  hall: 'hall-roofs.glb',
  settle: 'craft-settle.glb',
  tea: 'craft-tea.glb',
  go: 'craft-go.glb',
  architecture: 'architecture.glb',
  interiors: 'scholars-rooms.glb',
  garden: 'garden-landscape.glb',
  lotus: 'garden-lotus.glb',
  fabric: 'court-fabric.glb',
  birds: 'mountain-swift.glb',
} as const;

export type ModelName = keyof typeof files;

/** Start the transfers on the entrance click, in parallel with the engine. */
export function requestModelFiles(base: string, progress?: (finished: number, total: number) => void) {
  const controller = new AbortController();
  const folder = base.replace(/\/$/, '') + '/world/blender/';
  const names = Object.keys(files) as ModelName[];
  let finished = 0;
  const requests = names.map(async name => {
    const url = folder + files[name];
    const transfer = new AbortController();
    const stop = () => transfer.abort();
    controller.signal.addEventListener('abort', stop, {once:true});
    const idleLimit = 6000;
    let lastByte = performance.now();
    let timer = setTimeout(checkForStall, idleLimit);
    function checkForStall() {
      const remaining = idleLimit - (performance.now()-lastByte);
      if (remaining > 0) timer = setTimeout(checkForStall, Math.ceil(remaining));
      else stop();
    }
    try {
      const response = await fetch(url, { signal: transfer.signal });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      lastByte = performance.now();
      const stream = typeof TransformStream === 'undefined' ? undefined : response.body?.pipeThrough(new TransformStream<Uint8Array,Uint8Array>({
        transform(chunk, output) { lastByte = performance.now(); output.enqueue(chunk); },
      }));
      return { name, data: await (stream ? new Response(stream) : response).arrayBuffer() };
    } catch (error) {
      if (!controller.signal.aborted) console.warn('Courtyard model unavailable', url, error);
      return { name, data: undefined };
    } finally {
      clearTimeout(timer);
      controller.signal.removeEventListener('abort', stop);
      progress?.(++finished, names.length);
    }
  });
  return { folder, requests, controller };
}
