export const modelSources = {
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

export type ModelName = keyof typeof modelSources;
type PackIndex = Partial<Record<ModelName,string>>;

async function downloadPart(url:string,signal:AbortSignal,packed:boolean,received:()=>void) {
  // Only the hashed names are immutable. Do not keep an old .glb when an
  // artist replaces a model in place.
  const response=await fetch(url,{signal, cache:packed?'force-cache':'default'});
  if(!response.ok)throw new Error('HTTP '+response.status);
  received();
  if(!response.body||typeof TransformStream==='undefined'){
    if(packed)throw new Error('Packed stream unavailable');
    return response.arrayBuffer();
  }
  // The six-second inactivity limit measures progress on the wire, even
  // while the decoder is buffering a block. Only keep the unpacked GLB.
  const source=response.body.pipeThrough(new TransformStream<Uint8Array<ArrayBuffer>,Uint8Array<ArrayBuffer>>({
    transform(chunk,sink){received();sink.enqueue(chunk);},
  }));
  const decoded=packed?source.pipeThrough(new DecompressionStream('gzip')):source;
  const data=await new Response(decoded).arrayBuffer();
  if(packed){
    const header=new DataView(data);
    if(data.byteLength<12||header.getUint32(0,true)!==0x46546c67||header.getUint32(8,true)!==data.byteLength)
      throw new Error('Incomplete packed GLB');
  }
  return data;
}

/** Start the transfers on the entrance click, in parallel with the engine. */
export function requestModelFiles(base: string, progress?: (finished: number, total: number) => void, packs:PackIndex={}) {
  const controller = new AbortController();
  const folder = base.replace(/\/$/, '') + '/world/blender/';
  const names = Object.keys(modelSources) as ModelName[];
  const canUnpack=typeof DecompressionStream==='function'&&typeof TransformStream==='function';
  let finished = 0;
  const requests = names.map(async name => {
    const url = folder + modelSources[name];
    const pack=packs[name];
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
    const received=()=>{lastByte=performance.now();};
    try {
      if(pack&&canUnpack){
        try{
          const data=await downloadPart(folder+'packs/'+pack+'.bin',transfer.signal,true,received);
          return {name,data};
        }catch(error){
          // A cached index can outlive an old pack during a Pages update.
          // Retry just this model, never restart a cancelled or stalled trip.
          if(transfer.signal.aborted)throw error;
          received();
        }
      }
      return {name,data:await downloadPart(url,transfer.signal,false,received)};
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
