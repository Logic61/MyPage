/** Two local recording sessions, one pitch convention. A bank can change
 * mid-phrase. Capturing its name before fetching prevents late decodes
 * from replacing a note of the other instrument. */
type Bank='flemish'|'salamander';
const pitches=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
export const describe=(midi:number)=>pitches[midi%12]+(Math.floor(midi/12)-1);
const clamp=(v:number,low:number,high:number)=>Math.max(low,Math.min(v,high));
function nearest(midi:number,bank:Bank) {
  return bank==='flemish'?clamp(Math.round(midi/2)*2,36,84):clamp(Math.round(midi/3)*3,21,108);
}
const fileName=(pitch:number,bank:Bank)=>bank+'/'+describe(nearest(pitch,bank)).replace('♯','s')+'.mp3';
const capacity=47*1024**2;
type Clip={buffer:AudioBuffer;size:number};

export function makeKeyBank(base:string,signal:AbortSignal) {
  const cache=new Map<string,Clip>(),pending=new Map<string,Promise<void>>(),failed=new Map<string,number>();
  let total=0;
  function hit(name:string){
    const clip=cache.get(name);
    if(clip){
      cache.delete(name);
      cache.set(name,clip);
    }
    return clip;
  }
  function warm(ctx:AudioContext,midi:number,bank:Bank){
    const name=fileName(midi,bank);
    // The next figure may already be decoded, yet older than the
    // currently visible keys. Renew that entry before fetching its bass.
    if(signal.aborted||hit(name)||performance.now()<(failed.get(name)??0))return;
    if(pending.has(name))return pending.get(name);
    const job=load(ctx,name);
    pending.set(name,job);
    return job;
  }
  async function load(ctx:AudioContext,name:string){
    try{
      const res=await fetch(base+'/world/music/'+name,{signal});
      if(!res.ok)throw new Error('sample unavailable');
      const buffer=await ctx.decodeAudioData(await res.arrayBuffer());
      if(signal.aborted)return;
      // Limit decoded PCM bytes as well as entries. A0 is much longer (and
      // heavier) than the treble. Never evict from the attack currently held.
      const size=buffer.length*buffer.numberOfChannels*4;
      for(const [key,old] of cache){
        if(total+size<=capacity)break;
        cache.delete(key);total-=old.size;
      }
      cache.set(name,{buffer,size});
      total+=size;failed.delete(name);
    }catch{
      // A connection may recover later. Don't retry the same missing note
      // on every sixteenth in the meantime.
      failed.set(name,performance.now()+30000);
    }finally{pending.delete(name);}
  }
  signal.addEventListener('abort',()=>{cache.clear();failed.clear();},{once:true});
  return {
    warm,
    // Manual key presses go straight to read(). A running roll knows
    // the attack time. Spend a little of its look-ahead decoding a new
    // instrument, while leaving the mixer at least 36 ms of headroom.
    schedule(ctx:AudioContext,pitch:number,bank:Bank,when:number,attack:()=>void) {
      if(signal.aborted)return;
      const clip=warm(ctx,pitch,bank);
      const margin=(when-ctx.currentTime)*1000-36;
      if(!clip||margin<=0){attack();return;}
      let playing=false;
      const fire=()=>{
        if(playing)return;
        playing=true;
        clearTimeout(deadline);
        if(!signal.aborted)attack();
      };
      const deadline=setTimeout(fire,Math.min(115,margin));
      void clip.then(fire);
    },
    read(ctx:AudioContext,pitch:number,bank:Bank) {
      const clip=hit(fileName(pitch,bank));
      if(clip)return {buffer:clip.buffer,rate:2**((pitch-nearest(pitch,bank))/12)};
      void warm(ctx,pitch,bank);
      // Borrow a nearby recording for the first strike during a slow load.
      for(const distance of [1,-1,2,-2,3,-3]){
        const note=pitch+distance,side=hit(fileName(note,bank));
        const shift=pitch-nearest(note,bank);
        if(side&&Math.abs(shift)<=3)return {buffer:side.buffer,rate:2**(shift/12)};
      }
    },
  };
}
