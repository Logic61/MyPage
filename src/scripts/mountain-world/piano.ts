import { pianoPitch, pianoLabel } from './piano-map';
import { createStarBook } from './star-book';
import { makeRollDesk } from './roll-desk';
import { describe, makeKeyBank } from './keybank';

/** Physical keys, MIDI numbers and recorded pitches share a single index.
 * Audio starts only on deliberate playing. Keep the sample cache local to the
 * cabinet. A thin connection can still play immediately via additive tones. */
const clamp=(v:number,min:number,max:number)=>Math.min(max,Math.max(min,v));
type Voice={ envelope:GainNode; sources:AudioScheduledSourceNode[]; stopping:boolean };

export function createKeyboard(panel:HTMLElement,base:string,en:boolean,signal:AbortSignal,onEcho?:(active:boolean)=>void) {
  const field=<T extends HTMLElement>(name:string)=>panel.querySelector<T>('[data-keys-'+name+']')!;
  const bed=field('bed'), status=field('status'), sustain=field('pedal');
  const volume=field<HTMLInputElement>('volume'),down=field<HTMLButtonElement>('down'),up=field<HTMLButtonElement>('up');
  const dream=field('dream'),ordinary=field('programme'),etching=field<HTMLImageElement>('print');
  const timbres=Array.from(panel.querySelectorAll<HTMLButtonElement>('[data-voice]'));
  const bank=makeKeyBank(base,signal);
  const guide=field('guide'), stars=field('stars'), books=field('books');
  const starBook=createStarBook(stars,en,signal);
  let programme=false, dreamFirst=60,mozart=false,starFirst=60;
  const anchor=()=>mozart?starFirst:programme?dreamFirst:first;
  const voiceName=()=>rolls.mechanical.virginal?'flemish' as const:'salamander' as const;
  const stateKey='cloud-court:piano';
  let first=60, pedal=false, space=false, active=false;
  let audio:AudioContext|undefined, output:GainNode|undefined, compressor:DynamicsCompressorNode|undefined;
  let lastWidth=0, range=0;
  const keys=new Map<number,HTMLButtonElement>(), held=new Map<string,{pitch:number;voice:Voice|null}>();
  const voices=new Set<Voice>(),sustained=new Set<Voice>();
  try{
    const saved=JSON.parse(localStorage.getItem(stateKey)||'{}');
    if(Number.isFinite(saved.gain))volume.value=String(clamp(saved.gain,0,100));
    if(Number.isFinite(saved.first))first=clamp(Math.round(saved.first/12)*12,24,96);
  }catch{ /* preferences are optional */ }
  function save(){
    try {localStorage.setItem(stateKey,JSON.stringify({gain:+volume.value,first}));}catch{}
  }
  function prepare(){
    if(audio||signal.aborted)return;
    try{
      audio=new AudioContext({latencyHint:'interactive'});
      output=audio.createGain();output.gain.value=+volume.value*.009;
      compressor=audio.createDynamicsCompressor();
      compressor.threshold.value=-15;compressor.ratio.value=4;compressor.knee.value=10;
      compressor.attack.value=.004;compressor.release.value=.29;
      output.connect(compressor).connect(audio.destination);
    }catch{status.textContent=en?'Audio unavailable':'当前浏览器无法发声';}
  }
  function stop(voice:Voice,decay=rolls.mechanical.virginal?.045:.099){
    if(!audio||voice.stopping)return;
    const now=audio.currentTime;
    voice.stopping=true;voice.envelope.gain.cancelScheduledValues(now);
    voice.envelope.gain.setTargetAtTime(.0001,now,decay);
    for(const n of voice.sources)n.stop(now+decay*7.5);
    sustained.delete(voice);
  }
  function play(midi:number,velocity:number,scheduled?:number,plucked=rolls.mechanical.virginal){
    if(!audio||!output)return null;
    const ctx=audio;
    if(ctx.state==='suspended')void ctx.resume().catch(()=>{});
    if(voices.size>24)for(const v of voices)if(!v.stopping){stop(v,.012);break;}
    const now=Math.max(ctx.currentTime,scheduled??0),env=ctx.createGain();
    const voice:Voice={envelope:env,sources:[],stopping:false};voices.add(voice);
    env.connect(output);
    const sampled=bank.read(ctx,midi,plucked?'flemish':'salamander');
    const strength=plucked?.722+.072*velocity:velocity;
    if(sampled) {
      const n=ctx.createBufferSource();
      n.buffer=sampled.buffer;n.playbackRate.value=sampled.rate;
      env.gain.value=strength*.93;
      n.connect(env);n.start(now);voice.sources.push(n);
    } else {
      const f=440*2**((midi-69)/12);
      env.gain.value=strength*.55;
      const partials=plucked?
        [[1,.145,.75],[2,.121,.36],[3,.085,.24],[5,.052,.16],[6,.026,.095],[8,.016,.05],[12,.012,.025]]:
        [[1,.217,1.37],[2,.081,.69],[3,.041,.43],[4,.016,.31],[6,.012,.124]];
      for(const [partial,gain,fade] of partials){
        if(f*partial>ctx.sampleRate*.46)continue;
        const note=ctx.createOscillator(),a=ctx.createGain();
        note.frequency.value=f*partial*(plucked?1:Math.sqrt(1+.00013*partial*partial));
        a.gain.setValueAtTime(.0001,now);
        a.gain.linearRampToValueAtTime(gain,now+(plucked?.0014:.006));
        a.gain.setTargetAtTime(.0001,now+.014,fade);
        note.connect(a).connect(env);note.start(now);note.stop(now+fade*7);voice.sources.push(note);
      }
    }
    let count=voice.sources.length;
    for(const n of voice.sources)n.onended=()=>{
      n.disconnect();if(--count)return;
      env.disconnect();voices.delete(voice);sustained.delete(voice);
    };
    return voice;
  }
  function lift(which:string){
    const item=held.get(which);if(!item)return;
    held.delete(which);
    rolls.recorder?.lift(which,pedal||space,performance.now());
    const {pitch,voice}=item;
    if(![...held.values()].some(p=>p.pitch===pitch))keys.get(pitch)?.removeAttribute('data-struck');
    if(voice){
      if(pedal||space)sustained.add(voice);
      else stop(voice);
    }
  }
  function strike(which:string,pitch:number,velocity=.84){
    if(!active||pitch<(programme?36:21)||pitch>(programme?84:108)||held.get(which)?.pitch===pitch)return;
    lift(which);prepare();
    rolls.recorder?.strike(which,pitch,velocity,performance.now());
    held.set(which,{pitch,voice:play(pitch,velocity)});
    keys.get(pitch)?.setAttribute('data-struck','');
    status.textContent=describe(pitch);
    if(mozart)starBook.strike(pitch);
  }
  function damp(){
    sustain.setAttribute('aria-pressed',String(pedal||space));
    if(!pedal&&!space){
      rolls.recorder?.damp(performance.now());
      for(const voice of sustained)stop(voice);
    }
  }
  let performanceId=0;
  function releaseFingers(){
    pedal=space=false;damp();
    for(const name of held.keys())lift(name);
  }
  function releaseKeys(){
    performanceId++;
    releaseFingers();
    for(const v of voices)stop(v,.028);
  }
  // Actual fingers on the 3D keyboard. They can accompany a roll but
  // never write to it. Short attacks survive a rapid tap between frames.
  const fingers=new Map<string,{pitch:number;voice:Voice|null}>();
  const contacts=new Map<number,{at:number;up:number}>();
  const hand=new Float32Array(109);
  function playAtBench(finger:string,pitch?:number){
    const old=fingers.get(finger);
    if(old?.pitch===pitch)return;
    const now=performance.now();
    if(old){
      if(old.voice)stop(old.voice);
      fingers.delete(finger);
      if(![...fingers.values()].some(f=>f.pitch===old.pitch)){
        const key=contacts.get(old.pitch);
        if(key)key.up=Math.max(now,key.at+53);
      }
    }
    if(pitch===undefined||active||(rolls.mechanical.virginal&&pitch>84))return;
    prepare();contacts.set(pitch,{at:now,up:Infinity});
    fingers.set(finger,{pitch,voice:play(pitch,.83)});
  }
  function stand(){
    for(const {voice} of fingers.values())if(voice)stop(voice,.052);
    fingers.clear();contacts.clear();hand.fill(0);
  }
  function heights(){
    if(!contacts.size)return;
    const now=performance.now();
    for(const [pitch,key] of contacts){
      const dip=1-Math.exp(-Math.max(0,now-key.at)*.079);
      hand[pitch]=dip*Math.max(0,1-Math.max(0,now-key.up)/91)**2;
      if(now>key.up+91)contacts.delete(pitch);
    }
    return hand;
  }
  const rolls=makeRollDesk(panel,en,signal,{
    bench:{
      prepare(){
        prepare();
        if(!audio||(navigator as Navigator&{connection?:{saveData?:boolean}}).connection?.saveData)return;
        for(let i=48;i<=88;i++)void bank.warm(audio,i,voiceName());
      },
      play:playAtBench,release:stand,heights,
    },
    start(){prepare();return audio;},
    ready(cuts,from=0){
      // Prepare only the opening phrase of an existing roll when approaching
      // the piano. Merely entering the court must not download the sample bank.
      if((navigator as Navigator&{connection?:{saveData?:boolean}}).connection?.saveData)return;
      prepare();
      if(!audio||!cuts[from])return;
      const opening=new Set<number>(),attacks:Promise<void>[]=[];
      for(let n=from;n<cuts.length;n++){
        const cut=cuts[n];
        if(cut.at-cuts[from].at>4800||opening.size>=9)break;
        if(opening.has(cut.pitch))continue;
        opening.add(cut.pitch);
        const pending=bank.warm(audio,cut.pitch,voiceName());
        if(pending&&cut.at-cuts[from].at<520)attacks.push(pending);
      }
      if(attacks.length)return Promise.all(attacks);
    },
    sound(cut,when){
      if(!audio)return;
      const take=performanceId,instrument=voiceName(),plucked=instrument==='flemish';
      bank.schedule(audio,cut.pitch,instrument,when,()=>{
        if(take!==performanceId||!audio)return;
        const voice=play(cut.pitch,cut.force,when,plucked);
        if(!voice)return;
        const end=Math.max(audio.currentTime+.018,when+(cut.end-cut.at)/1000);
        voice.envelope.gain.setTargetAtTime(.0001,end,plucked?.045:.099);
        for(const node of voice.sources)node.stop(end+.76);
      });
    },
    silence:releaseKeys,
    light(pressed){
      for(const [midi,key] of keys){
        const on=pressed[midi]>.09;
        if(key.hasAttribute('data-echo')!==on)key.toggleAttribute('data-echo',on);
      }
    },
    onEcho,
  });
  function release(){stand();rolls.pause();releaseKeys();}
  function layout(force=false) {
    if(!active)return;
    const width=bed.clientWidth;if(!width)return;
    const next=width<346?12:width<634?16:width<816?24:40;
    if(!force&&range===next&&lastWidth===width)return;
    // Rotating a phone or paging through octaves lifts the visitor's
    // fingers. The player roll and its already sounding bass continue.
    releaseFingers();
    range=next;
    lastWidth=width;
    const min=programme?36:24,max=programme?84:108;
    const origin=anchor(),offset=origin-60;
    // On compact screens keep the played passage under the fingers. A
    // physical keyboard can still play all mapped notes outside the viewport.
    const from=clamp(origin-(range>24?12:0),min,Math.ceil((max-range)/12)*12);
    const compact=mozart&&range<40;
    const start=compact?71+offset:from===24?21:from;
    const end=compact?88+offset:Math.min(max,from+range);
    guide.textContent=(compact?'':'Z X C V B N M  ·  A S D F G H J  ·  ')+
      (compact?'J  ·  ':'')+'Q W E R T Y U I O P  ·  ⇧ Shift ♯';
    if(mozart)starBook.show(offset);
    const tones=Array.from({length:end-start+1},(_,i)=>start+i);
    const white=tones.filter(p=>!describe(p).includes('♯')).length;
    bed.style.setProperty('--whites',String(white));
    bed.replaceChildren();keys.clear();let count=0;
    for(const pitch of tones){
      const isBlack=describe(pitch).includes('♯');
      const key=document.createElement('button');key.type='button';key.dataset.note=String(pitch);
      key.className=isBlack?'black-key':'ivory-key';
      key.setAttribute('aria-label',describe(pitch));
      const shortcut=pianoLabel(pitch,offset);
      if(shortcut)key.setAttribute('aria-keyshortcuts',shortcut.replace('⇧','Shift+'));
      key.style.setProperty('--slot',String(count));
      if(!isBlack)count++;
      const symbol=document.createElement('span');symbol.textContent=shortcut;
      key.append(symbol);
      if(pitch%12===0){const tag=document.createElement('small');tag.textContent=describe(pitch);key.append(tag);}
      bed.append(key);keys.set(pitch,key);
    }
    const label=describe(start)+' – '+describe(end);
    bed.setAttribute('aria-label',label);status.textContent=label;
    down.disabled=origin<=(mozart?36:min);up.disabled=origin>=(mozart||programme?72:96);
    // A maximum of one short bank is requested per octave change.
    prepare();
    // A layout change during playback must not fill the PCM cache
    // with an entire manual or evict a note due in the next measure.
    if(rolls.nextPitch()!==undefined){rolls.prime();return;}
    if(programme)rolls.prime();
    if((navigator as Navigator&{connection?:{saveData?:boolean}}).connection?.saveData)return;
    if(audio)for(let i=start;i<=end;i++)void bank.warm(audio,i,voiceName());
  }
  function octave(way:number){
    if(mozart)starFirst+=way*12;
    else if(programme)dreamFirst+=way*12;
    else first+=way*12;
    layout(true);save();
  }
  function timbre(plucked:boolean){
    rolls.mechanical.virginal=plucked;
    panel.dataset.voice=voiceName();
    const visit=panel.querySelector<HTMLAnchorElement>('[data-visit-keys]');
    if(visit)visit.hash=plucked?'walk/dream':'walk/piano';
    for(const b of timbres)b.setAttribute('aria-pressed',String(b.dataset.voice===voiceName()));
    for(const credit of panel.querySelectorAll<HTMLElement>('[data-voice-credit]'))credit.hidden=credit.dataset.voiceCredit!==voiceName();
  }
  for(const button of timbres){
    const preview=()=>{
      const pitch=rolls.nextPitch();
      if(!audio||!active||pitch===undefined||button.dataset.voice===voiceName())return;
      if((navigator as Navigator&{connection?:{saveData?:boolean}}).connection?.saveData)return;
      void bank.warm(audio,pitch,button.dataset.voice==='flemish'?'flemish':'salamander');
    };
    button.addEventListener('pointerenter',preview,{signal});
    button.addEventListener('focus',preview,{signal});
    button.addEventListener('click',()=>{
      // Old strings can ring out. Only unscheduled attacks change.
      timbre(button.dataset.voice==='flemish');
      rolls.prime();
    },{signal});
  }
  up.addEventListener('click',()=>octave(1),{signal});
  down.addEventListener('click',()=>octave(-1),{signal});
  sustain.addEventListener('click',()=>{pedal=!pedal;damp();},{signal});
  volume.addEventListener('input',()=>{
    if(output&&audio)output.gain.setTargetAtTime(+volume.value*.009,audio.currentTime,.023);
    save();
  },{signal});
  function slide(event:PointerEvent){
    const key=document.elementFromPoint(event.clientX,event.clientY)?.closest<HTMLElement>('[data-note]');
    if(!key||!bed.contains(key)){ lift('p'+event.pointerId);return; }
    const box=key.getBoundingClientRect();
    strike('p'+event.pointerId,Number(key.dataset.note),.6+.36*clamp((event.clientY-box.top)/box.height,0,1));
  }
  bed.addEventListener('pointerdown',event=>{
    if(event.button!==0||!active)return;
    event.preventDefault();bed.setPointerCapture(event.pointerId);slide(event);
  },{signal});
  bed.addEventListener('pointermove',event=>{if(bed.hasPointerCapture(event.pointerId))slide(event);},{signal});
  for(const type of ['pointerup','pointercancel','lostpointercapture'] as const)bed.addEventListener(type,e=>lift('p'+e.pointerId),{signal});
  bed.addEventListener('click',event=>{
    if(event.detail||!(event.target instanceof Element))return;
    const button=event.target.closest<HTMLElement>('[data-note]');
    if(button){const pitch=+button.dataset.note!;strike('reader'+pitch,pitch);window.setTimeout(()=>lift('reader'+pitch),420);}
  },{signal});
  function keyboard(e:KeyboardEvent){
    if(!active)return;
    const on=e.type==='keydown';
    // The modifier or focused element may change before the key goes up.
    if(!on&&held.has(e.code)){lift(e.code);return;}
    if(!on&&e.code==='Space'&&space){space=false;damp();return;}
    if(!on||e.metaKey||e.ctrlKey||e.altKey||e.isComposing)return;
    if(e.target instanceof HTMLElement && (e.target.isContentEditable||/^(INPUT|TEXTAREA|SELECT|IFRAME)$/.test(e.target.tagName)))return;
    if(mozart&&(e.code==='ArrowRight'||e.code==='ArrowLeft')){
      e.preventDefault();if(!e.repeat)starBook.turn(e.code==='ArrowRight'?1:-1);return;
    }
    if(e.code==='Space'){
      // If a finger is still playing a note, Space is the damper pedal.
      // Otherwise retain the focused button's native keyboard action.
      if(on&&!held.size&&!space&&e.target instanceof HTMLButtonElement&&e.target!==sustain)return;
      e.preventDefault();space=on;damp();return;
    }
    const pitch=pianoPitch(e.code,e.shiftKey,anchor()-60);
    if(pitch===undefined)return;
    e.preventDefault();
    if(!e.repeat)strike(e.code,pitch);
  }
  window.addEventListener('keydown',keyboard,{signal,capture:true});
  window.addEventListener('keyup',keyboard,{signal,capture:true});
  window.addEventListener('blur',release,{signal});
  const resize=new ResizeObserver(()=>layout());
  resize.observe(bed);
  signal.addEventListener('abort',()=>{
    resize.disconnect();release();void audio?.close().catch(()=>{});audio=undefined;
  },{once:true});
  return {
    upright:rolls.mechanical,
    showRoll:rolls.show,
    get dream(){return programme;},
    get mozart(){return mozart;},
    setActive(on:boolean,fiction=false,practice=false) {
      if(active===on&&(!on||(programme===fiction&&mozart===practice)))return;
      if(active)release();
      active=on;
      if(!active)return;
      programme=fiction;mozart=practice;
      const keepFocus=panel.contains(document.activeElement);
      dream.hidden=!fiction;ordinary.hidden=fiction||mozart;
      stars.hidden=!mozart;books.hidden=fiction;
      field('chopin').setAttribute('aria-pressed',String(!mozart));
      field('mozart').setAttribute('aria-pressed',String(mozart));
      if(fiction&&!etching.hasAttribute('src'))etching.src=base+'/world/music/huaxu.webp';
      timbre(fiction);
      layout(true);
      if(keepFocus)(fiction?dream:mozart?stars:ordinary).querySelector<HTMLElement>('h2')?.focus({preventScroll:true});
    },
    release,
  };
}
