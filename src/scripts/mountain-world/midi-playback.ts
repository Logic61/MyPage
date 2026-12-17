export const MIDI_PLAYBACK_MAX_BYTES = 2 * 1024 * 1024;

// Standard MIDI Files RP-001: https://midi.org/standard-midi-files-specification
export type MidiPlaybackNote = {
  pitch: number; velocity: number; start: number; duration: number;
  track: number; channel: number; keyDuration: number;
};
export type MidiPlayback = { notes: MidiPlaybackNote[]; duration: number };
type RawNote = Omit<MidiPlaybackNote,'duration'|'keyDuration'> & { end: number; release: number; releaseOrder: number; route: number };
type Tempo = { tick: number; us: number };
type Pedal = { tick: number; order: number; down: boolean };

const messages = {
  size:'MIDI 文件不能超过 2 MB。',
  invalid:'MIDI 文件不完整或格式有误。',
  unsupported:'自动播放支持使用 PPQN 的标准 MIDI 0／1 型文件。',
  empty:'没有可以自动播放的非打击乐音符。',
  complex:'MIDI 太长或同时发声的音符太多，请选短一点的片段。',
};
function fail(code: keyof typeof messages): never {
  throw Object.assign(new Error(messages[code]),{code});
}

/** Multi-track, polyphonic MIDI decoding for sample playback. CC64 applies
 * across tracks sharing a MIDI port/channel. All parts use the site's piano sound; program,
 * pitch bend, percussion and GM effects are intentionally not rendered.
 * Nothing from the file is forwarded to an actual MIDI device. */
export function parseMidiPlayback(input: Uint8Array | ArrayBuffer): MidiPlayback {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (bytes.length > MIDI_PLAYBACK_MAX_BYTES) fail('size');
  let pos=0, limit=bytes.length, endTick=0, events=0, attacks=0, chunks=0;
  function take(n:number) {
    if (n>limit-pos) fail('invalid');
    const at=pos;
    pos+=n;
    return at;
  }
  const byte=()=>bytes[take(1)], word=()=>byte()*256+byte(), long=()=>word()*65536+word();
  function vlq() {
    let n=0;
    for (let i=0;i<4;i++) {
      const b=byte();
      n=n*128+(b&127);
      if (b<128) return n;
    }
    return fail('invalid');
  }
  if (long()!==0x4d546864) fail('invalid');
  const header=long();
  if (header<6) fail('invalid');
  const format=word(), count=word(), ppqn=word();
  take(header-6);
  if (format>1 || ppqn&0x8000) fail('unsupported');
  if (!ppqn || !count || (!format&&count!==1)) fail('invalid');
  if (count>128) fail('complex');

  const raw: RawNote[]=[];
  const tempos: Tempo[]=[];
  const pedals=new Map<number,Pedal[]>();
  for (let track=0;track<count;) {
    if (++chunks>512) fail('complex');
    const tag=long(), size=long();
    if (tag!==0x4d54726b) { take(size); continue; }
    if (size>limit-pos) fail('invalid');
    limit=pos+size;
    let tick=0, running=0, port=0, ended=false;
    const held=new Map<number,{notes:RawNote[]; next:number}>();
    function finish(note:RawNote) {
      note.release=note.end=tick;
      note.releaseOrder=events;
      if (note.end>note.start) raw.push(note);
    }
    while (pos<limit) {
      if (++events>100_000) fail('complex');
      tick+=vlq();
      let status=byte();
      if (status<128) {
        if (!running) fail('invalid');
        pos--;
        status=running;
      }
      if (status>=0xf0) {
        running=0;
        if (status!==0xff && status!==0xf0 && status!==0xf7) fail('invalid');
        const meta=status===0xff?byte():-1, len=vlq(), at=take(len);
        if (meta===0x2f) {
          if (len || pos!==limit) fail('invalid');
          ended=true;
        } else if (meta===0x51) {
          if (len!==3) fail('invalid');
          const us=bytes[at]*65536+bytes[at+1]*256+bytes[at+2];
          if (!us) fail('invalid');
          tempos.push({tick,us});
        } else if (meta===0x21) {
          if (len!==1 || bytes[at]>=128) fail('invalid');
          port=bytes[at];
        }
        continue;
      }
      running=status;
      const kind=status>>4, channel=status&15;
      const pitch=byte(), val=(kind===12||kind===13)?0:byte();
      if (pitch>=128||val>=128) fail('invalid');
      if (channel===9) continue;
      const route=port*16+channel;
      if (kind===11 && pitch===64) {
        if (!pedals.has(route)) pedals.set(route,[]);
        pedals.get(route)!.push({tick,order:events,down:val>=64});
      } else if (kind===8||kind===9) {
        const key=route*128+pitch;
        let queue=held.get(key);
        if (kind===9&&val) {
          if (++attacks>32_000) fail('complex');
          if (!queue) held.set(key,queue={notes:[],next:0});
          queue.notes.push({pitch,velocity:val,start:tick,end:tick,release:tick,releaseOrder:events,route,track,channel});
        } else if (queue) {
          const note=queue.notes[queue.next++];
          if (queue.next===queue.notes.length) held.delete(key);
          finish(note);
        }
      }
    }
    if (!ended) fail('invalid');
    for (const q of held.values()) for (let i=q.next;i<q.notes.length;i++) finish(q.notes[i]);
    endTick=Math.max(endTick,tick);
    track++;
    limit=bytes.length;
  }
  if (!raw.length) fail('empty');

  // A sustain controller may be written in another MTrk. Pair note-offs
  // within each score voice, but sustain applies to the routed MIDI channel.
  // File track/event order resolves MIDI events on the same absolute tick.
  for (const [route, changes] of pedals) {
    changes.sort((a,b)=>a.tick-b.tick||a.order-b.order);
    let down=false;
    pedals.set(route,changes.filter(p=>{
      if (p.down===down) return false;
      down=p.down;
      return true;
    }));
  }
  for (const note of raw) {
    const changes=pedals.get(note.route);
    if (!changes?.length) continue;
    let lo=0, hi=changes.length;
    while(lo<hi){
      const i=(lo+hi)>>>1, p=changes[i];
      if (p.tick<note.release || p.tick===note.release && p.order<=note.releaseOrder) lo=i+1;
      else hi=i;
    }
    if (changes[lo-1]?.down) note.end=changes[lo]?.tick??endTick;
  }

  const segments=[{tick:0,sec:0,rate:0.5/ppqn}];
  // Equal-tick tempo changes are deterministic, last one in file order wins.
  for (const {tick,us} of tempos.sort((a,b)=>a.tick-b.tick)) {
    const prev=segments.at(-1)!;
    const rate=us/(ppqn*1e6);
    if (tick===prev.tick) prev.rate=rate;
    else segments.push({tick,sec:prev.sec+(tick-prev.tick)*prev.rate,rate});
  }
  const convert=(tick:number)=>{
    let lo=0, hi=segments.length;
    while (lo+1<hi) {
      const i=(lo+hi)>>>1;
      if (segments[i].tick>tick) hi=i;
      else lo=i;
    }
    const {sec,tick:from,rate}=segments[lo];
    return sec+(tick-from)*rate;
  };
  const duration=convert(endTick);
  if (duration>30*60) fail('complex');
  raw.sort((a,b)=>a.start-b.start || a.track-b.track || a.channel-b.channel || a.pitch-b.pitch);
  const ends=raw.map(n=>n.end).sort((a,b)=>a-b);
  let silenced=0;
  const notes=raw.map(({end,start,release,route:_route,releaseOrder:_order,...note},i)=>{
    while (silenced<ends.length&&ends[silenced]<=start) silenced++;
    if (i+1-silenced>128) fail('complex');
    const sec=convert(start);
    return {...note,start:sec,duration:convert(end)-sec,keyDuration:convert(release)-sec};
  });
  return {notes,duration};
}

export type MidiTransportState = 'idle'|'paused'|'playing'|'ended';
export type MidiTransportSink = {
  /** Absolute audio-clock start and seconds elapsed within the note. */
  schedule(note:MidiPlaybackNote, when:number, offset:number): void;
  /** Cancel all previously scheduled attacks and silence existing voices. */
  clear(): void;
};

/** Pure transport over an injected AudioContext clock. Drive tick from a
 * ~25 ms timer. If timer execution is late, skip expired notes rather than
 * firing a cluster of old attacks. Only resume notes still sounding now. */
export function createMidiTransport(clock:()=>number, sink:MidiTransportSink, options:{lookAhead?:number}={}) {
  const horizon=options.lookAhead!==undefined&&Number.isFinite(options.lookAhead)
    ? Math.max(0.02,Math.min(options.lookAhead,0.25)) : 0.10;
  let playback:MidiPlayback|undefined;
  let state:MidiTransportState='idle';
  let position=0, anchor=0, next=0;
  let endPrefix:number[]=[];
  function firstLive(at:number) {
    let lo=0, hi=endPrefix.length;
    while(lo<hi) {
      const i=(lo+hi)>>>1;
      if(endPrefix[i]<=at) lo=i+1;
      else hi=i;
    }
    return lo;
  }
  function time() {
    return state==='playing' ? Math.min(playback!.duration, Math.max(0,clock()-anchor)) : position;
  }
  function tick() {
    if (state!=='playing' || !playback) return;
    const now=clock(), elapsed=Math.max(0,now-anchor);
    if (elapsed>=playback.duration) {
      sink.clear();
      position=playback.duration;
      state='ended';
      return;
    }
    next=Math.max(next,firstLive(elapsed));
    while(next<playback.notes.length) {
      const note=playback.notes[next];
      if (note.start>elapsed+horizon) break;
      next++;
      const offset=Math.max(0,elapsed-note.start);
      if (offset<note.duration) sink.schedule(note,Math.max(now,anchor+note.start),offset);
    }
  }
  function load(timeline:MidiPlayback) {
    sink.clear();
    playback=timeline;
    position=0;
    state='paused';
    let end=0;
    endPrefix=timeline.notes.map(note=>end=Math.max(end,note.start+note.duration));
  }
  function play() {
    if(!playback || state==='playing') return;
    if(position>=playback.duration) position=0;
    anchor=clock()-position;
    state='playing';
    next=firstLive(position);
    tick();
  }
  function pause() {
    if(state!=='playing') return;
    position=time();
    state=position>=playback!.duration?'ended':'paused';
    sink.clear();
  }
  function stop() {
    if(!playback) return;
    sink.clear();
    position=0;
    state='paused';
  }
  function seek(to:number) {
    if(!playback || !Number.isFinite(to)) return;
    const running=state==='playing';
    sink.clear();
    position=Math.max(0,Math.min(playback.duration,to));
    state=position>=playback.duration?'ended':'paused';
    if(running&&state!=='ended') play();
  }
  function sounding(at=time()) {
    if(!playback) return [];
    const notes:MidiPlaybackNote[]=[];
    for(let i=firstLive(at);i<playback.notes.length;i++){
      const note=playback.notes[i];
      if (note.start>at) break;
      if (note.start+note.duration>at) notes.push(note);
    }
    return notes;
  }
  const pressed=(at=time())=>sounding(at).filter(note=>note.start+note.keyDuration>at);
  return {load,play,pause,stop,seek,tick,time,sounding,pressed,state:()=>state};
}
