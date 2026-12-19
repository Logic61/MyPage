import { createMidiTransport, parseMidiPlayback, type MidiPlaybackNote } from './midi-playback';
import type { StudyPart } from './piano-library';

type Timeline=ReturnType<typeof parseMidiPlayback>;
type Demonstration={
  readonly file?:string;
  readonly bytes?:ArrayBuffer;
  readonly part?:StudyPart;
  readonly title?:string;
  readonly bpm?:number;
  readonly source?:string;
  readonly sourceName?:string;
};
interface DemoSink {
  clock():number;
  start():Promise<boolean>;
  sound(note:MidiPlaybackNote,when:number,offset:number):void;
  clear():void;
  keys(pressed:Float32Array):void;
  playing(on:boolean):void;
  stopRoll():void;
  followStudy?(tick:number):void;
}

/** A deliberately separate player. The study cursor still tracks the
 * visitor's own notes, never a scheduled note or a different arrangement. */
export function pianoDemo(container:HTMLElement,base:string,en:boolean,signal:AbortSignal,output:DemoSink){
  const get=<T extends HTMLElement=HTMLButtonElement>(part:string)=>container.querySelector<T>('[data-demo-'+part+']')!;
  const play=get('play'),rewind=get('rewind'),seek=get<HTMLInputElement>('seek'),timeLabel=get<HTMLOutputElement>('time');
  const details=get('controls'),label=get('label'),keys=get('keys'),hint=get('hint'),error=get('error');
  const source=get<HTMLAnchorElement>('source');
  const t=(zh:string,english:string)=>en?english:zh;
  const transport=createMidiTransport(output.clock,{schedule:output.sound,clear:output.clear});
  const lit=new Float32Array(109);
  const dark=new Set([1,3,6,8,10]);
  const strip=new Map<number,HTMLElement>();
  let white=0;
  for(let pitch=21;pitch<=108;pitch++){
    const black=dark.has(pitch%12);
    const key=document.createElement('i');
    key.dataset.midi=String(pitch);
    key.dataset.slot=String(white);
    key.style.setProperty('--slot',String(white));
    if(black)key.dataset.black='';
    else white++;
    keys.append(key);strip.set(pitch,key);
  }
  keys.style.setProperty('--white-count',String(white));
  let current:Demonstration|undefined,timeline:Timeline|undefined,busy=false,frame=0,generation=0;
  let loader:AbortController|undefined;
  let lastOn=false;
  function mono(part:StudyPart,bpm:number):Timeline{
    const sixteenth=60/bpm/4,notes:MidiPlaybackNote[]=[];
    let at=0;
    for(const bar of part.bars)for(const [pitch,ticks] of bar){
      if(pitch>0)notes.push({pitch,velocity:88,track:0,channel:0,start:at,duration:ticks*sixteenth,keyDuration:ticks*sixteenth});
      else if(pitch===-1&&notes.length){
        const note=notes[notes.length-1];note.duration+=ticks*sixteenth;note.keyDuration+=ticks*sixteenth;
      }
      at+=ticks*sixteenth;
    }
    return {notes,duration:at};
  }
  function stamp(sec:number){
    const s=Math.floor(sec),m=Math.floor(s/60);
    return m+':'+String(s%60).padStart(2,'0');
  }
  function paint(follow=true){
    const on=transport.state()==='playing',sec=transport.time();
    lit.fill(0);
    if(on)for(const n of transport.pressed(sec))lit[n.pitch]=Math.max(lit[n.pitch],n.velocity/127);
    for(const [pitch,key] of strip)key.toggleAttribute('data-lit',lit[pitch]>0);
    output.keys(lit);
    if(on!==lastOn){lastOn=on;output.playing(on);}
    play.textContent=on?t('暂停','Pause'):t('自动播放','Play automatically');
    play.setAttribute('aria-pressed',String(on));
    if(timeline){
      seek.value=String(sec);
      timeLabel.textContent=stamp(sec)+' / '+stamp(timeline.duration);
    }
    container.dataset.demoState=transport.state();
    // The full-file arrangement may have a different meter and repeats.
    // Only follow the clock for the exact study score being synthesized.
    if(follow&&timeline&&current?.part&&!current.file&&!current.bytes&&transport.state()!=='idle')
      output.followStudy?.(sec*(current.bpm??88)*4/60);
  }
  function tick(){
    frame=0;
    transport.tick();paint();
    if(transport.state()==='playing')frame=window.setTimeout(tick,23);
  }
  function stopTimer(){if(frame)window.clearTimeout(frame);frame=0;}
  function stop(follow=false){
    stopTimer();transport.stop();paint(follow);
  }
  function set(item?:Demonstration){
    generation++;
    loader?.abort();loader=undefined;busy=false;play.disabled=false;
    stop();current=item;timeline=undefined;
    container.hidden=!item;details.hidden=true;error.textContent='';
    source.hidden=!item?.source;
    if(item?.source){source.href=item.source;source.textContent=(item.sourceName??t('MIDI 出处','MIDI source'))+' ↗';}
    label.textContent=item?.title??t('自动示范','Automatic demonstration');
    hint.textContent=item?.file||item?.bytes?t('依 MIDI 的声部与速度演奏；88 键与发声同步。','Plays the MIDI voices and timing; the 88 keys follow the audio.'):
      t('演奏这段练习谱的旋律；不改动你的跟弹进度。','Hear this study melody without moving your practice marker.');
  }
  function release(){
    generation++;loader?.abort();loader=undefined;busy=false;play.disabled=false;
    stop();
  }
  async function begin(){
    if(!current||busy)return;
    if(transport.state()==='playing'){
      transport.pause();stopTimer();paint();return;
    }
    const now=++generation;
    busy=true;play.disabled=true;error.textContent='';
    output.stopRoll();
    try{
      if(!await output.start())throw Error('audio');
      if(now!==generation||signal.aborted)return;
      if(!timeline){
        if(current.bytes)timeline=parseMidiPlayback(current.bytes);
        else if(current.file){
          loader=new AbortController();
          const response=await fetch(base+'/world/music/'+current.file,{signal:loader.signal});
          if(!response.ok)throw Error('load');
          const bytes=await response.arrayBuffer();
          if(now!==generation||signal.aborted)return;
          timeline=parseMidiPlayback(bytes);
        }else if(current.part)timeline=mono(current.part,current.bpm??88);
        if(!timeline||!timeline.notes.length)throw Error('empty');
        transport.load(timeline);
        seek.max=String(timeline.duration);
      }
      details.hidden=false;
      if(transport.state()==='ended')transport.seek(0);
      transport.play();stopTimer();tick();
    }catch(e){
      if(now===generation&&!signal.aborted){
        timeline=undefined;
        error.textContent=e instanceof Error&&e.message==='audio'?t('浏览器没有启用音频。','The browser did not enable audio.'):
          t('这份 MIDI 暂时不能播放；仍可使用跟弹。','This MIDI could not be played. You can still practise the score.');
      }
    }finally{
      if(now===generation){busy=false;play.disabled=false;}
    }
  }
  play.addEventListener('click',()=>void begin(),{signal});
  rewind.addEventListener('click',()=>{stop(true);},{signal});
  seek.addEventListener('input',()=>{
    if(!timeline)return;
    transport.seek(+seek.value);
    if(transport.state()==='playing'){stopTimer();tick();}
    else paint();
  },{signal});
  signal.addEventListener('abort',release,{once:true});
  return {set,release,active:()=>transport.state()==='playing'};
}
