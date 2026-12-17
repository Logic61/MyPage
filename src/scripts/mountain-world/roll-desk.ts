import { PaperRoll, decodeRoll, rollDuration, travel, rollKey, limitMs, type Cut } from './piano-roll';
import { prelude } from './bwv-846';

interface RollOptions {
  start:()=>AudioContext|undefined;
  ready:(cuts:readonly Cut[],from?:number)=>Promise<unknown>|undefined;
  sound:(cut:Cut,when:number)=>void;
  silence:()=>void;
  light:(pressed:Float32Array)=>void;
  onEcho?:(playing:boolean)=>void;
  demo?:{pressed:Float32Array;active:()=>boolean};
  bench:{
    prepare:()=>void;
    play:(finger:string,pitch?:number)=>void;
    release:()=>void;
    heights:()=>Float32Array|undefined;
  };
}

/** The music desk and the mechanical upright use the same transport.
 * Sound follows the audio clock, with a short look-ahead. Frames only move
 * the keys and the paper cursor. A slow GPU cannot set the tempo. */
export function makeRollDesk(parent:HTMLElement, en:boolean, signal:AbortSignal, controls:RollOptions){
  const t=(zh:string,english:string)=>en?english:zh;
  const get=<T extends HTMLElement=HTMLButtonElement>(key:string)=>parent.querySelector<T>('[data-roll-'+key+']')!;
  const record=get('record'), play=get('play'), store=get('save'), erase=get('erase');
  const note=get<HTMLElement>('note'), rack=get<HTMLElement>('rack'), pointer=get<HTMLElement>('pointer');
  const strip=get<HTMLCanvasElement>('canvas'), ctx=strip.getContext('2d');
  const recital=get('prelude'), seek=get<HTMLInputElement>('bar'), measure=get<HTMLElement>('measure');
  const blank=t('只记琴键与延音，可在本机留一卷。','Keys and sustain only. Keep one roll on this device.');
  const head=t('纸卷','Paper roll');
  let saved:Cut[]=[];
  try{saved=decodeRoll(localStorage.getItem(rollKey));}catch{}
  let draft:Cut[]|undefined, writing:PaperRoll|undefined;
  let animation=0, timer=0, lastPaint=0, confirm=false, generation=0;
  let room=false, playing=false, concert=false, fraction=0, drag=false;
  let book:ReturnType<typeof prelude>|undefined;
  const edition=()=>book??=prelude();
  let bar=0;
  let upcoming:(()=>{cuts:readonly Cut[];index:number})|undefined;
  function followBar(index:number){
    bar=index;
    const number=String(index+1);
    measure.textContent=number.padStart(2,'0')+' / 35';
    seek.value=number;
    seek.setAttribute('aria-valuetext',t('第 '+number+' 小节','Measure '+number));
  }
  const pressed=new Float32Array(109);
  const paper=()=>writing?.cuts??draft??saved;
  const elapsed=(ms:number)=>ms>0&&ms<1000?'< 1 '+t('秒','s'):
    Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0');

  function draw(duration?:number){
    const cuts=paper(),w=strip.width,h=strip.height;
    if(!ctx||!cuts.length)return;
    const end=Math.max(1000,duration??rollDuration(cuts));
    const bottom=Math.min(53,...cuts.map(c=>c.pitch))-2;
    const top=Math.max(77,...cuts.map(c=>c.pitch))+2;
    ctx.clearRect(0,0,w,h);
    for(let n=24;n<=108;n+=12){
      ctx.fillStyle='#815e3236';ctx.fillRect(0,(top-n)/(top-bottom)*h,w,1.5);
    }
    for(const cut of cuts){
      const stop=writing&&cut.up===cut.at+1?end:cut.up;
      const x=3+cut.at*(w-6)/end,y=(top-cut.pitch)/(top-bottom)*h;
      ctx.fillStyle=cut.pitch%12===0?'#ad402c':'#204e49';
      ctx.fillRect(Math.min(w-14,x),y-4,Math.max(13,(stop-cut.at)*(w-6)/end),8);
    }
  }
  function update(message?:string){
    const length=paper().length;
    const visible=Boolean(length||writing);
    rack.dataset.state=writing?'writing':playing?'playing':'rest';
    record.textContent=writing?t('停笔','Finish'):length?t('另写一段','New roll'):t('记一段','Write a roll');
    record.disabled=playing||Boolean(draft);
    play.hidden=!length||!!writing||concert;
    play.textContent=playing?t('停下','Stop'):t('回听','Listen');
    store.hidden=!draft||playing||!!writing;
    store.textContent=saved.length?t('替换本机旧卷','Replace saved roll'):t('留在本机','Keep here');
    erase.hidden=!!writing||playing||(!saved.length&&!draft);
    erase.textContent=confirm?t('确认抹去','Confirm erase'):draft?t('舍去草稿','Discard draft'):t('抹去','Erase');
    strip.parentElement!.hidden=!visible;
    pointer.hidden=!playing||concert;
    recital.disabled=!!writing||playing&&!concert;
    recital.textContent=concert?t('暂停','Pause'):bar?t('接着听','Continue'):t('听前奏曲','Listen');
    recital.setAttribute('aria-pressed',String(concert));
    note.textContent=message??(!visible?blank:head+' · '+elapsed(rollDuration(paper()))+' · '+
      (draft?t('未保存','Draft'):t('已留在本机','On this device')));
    draw();
  }
  function stop(complete=false){
    if(!playing)return;
    generation++;
    if(concert&&complete)followBar(0);
    concert=false;
    playing=false;fraction=0;upcoming=undefined;
    clearTimeout(timer);cancelAnimationFrame(animation);
    pressed.fill(0);controls.light(pressed);
    if(room)controls.onEcho?.(false);
    room=false;controls.silence();update();
  }
  function finish(){
    if(!writing)return;
    const cuts=writing.finish(performance.now());
    writing=undefined;cancelAnimationFrame(animation);
    draft=cuts.length?cuts:undefined;
    update();
  }
  function write(){
    if(writing){finish();return;}
    if(playing||draft)return;
    confirm=false;writing=new PaperRoll();lastPaint=0;
    update(t('从第一音开始，最长 45 秒。','Up to 45 seconds from your first note.'));
    ctx?.clearRect(0,0,strip.width,strip.height);
    const progress=(time:number)=>{
      if(!writing)return;
      const ms=writing.elapsed(time);
      if(ms>=limitMs||writing.full){finish();return;}
      if(writing.cuts.length&&time-lastPaint>88){
        lastPaint=time;note.textContent=elapsed(ms)+' / 0:45';draw(ms);
      }
      animation=requestAnimationFrame(progress);
    };
    animation=requestAnimationFrame(progress);
  }
  async function listen(inRoom=false, bach=false){
    if(playing){stop();return;}
    const cuts=bach?edition().cuts:inRoom?saved:paper();
    if(writing||!cuts.length)return;
    const audio=controls.start();
    if(!audio)return;
    const take=++generation;
    if(audio.state==='suspended')void audio.resume().catch(()=>{if(take===generation)stop();});
    const from=bach?edition().bars[bar]:0;
    const duration=rollDuration(cuts);
    confirm=false;room=inRoom;playing=true;concert=bach;
    if(room)controls.onEcho?.(true);
    update(bach?undefined:t('回听','Playing')+' · '+elapsed(duration));
    let next=from?cuts.findIndex(c=>c.at>=from):0;
    upcoming=()=>({cuts,index:next});
    const waiting=controls.ready(cuts,next);
    if(waiting){
      // A seek can jump three octaves at once. Give the first bass note
      // a short, bounded head start. A newer seek or Close wins every race.
      let patience=0;
      await Promise.race([waiting,new Promise(resolve=>{patience=window.setTimeout(resolve,360);})]);
      clearTimeout(patience);
      if(take!==generation||signal.aborted)return;
    }
    const epoch=audio.currentTime+.063-from/1000;
    let warmAt=audio.currentTime+1.25;
    function feed(){
      if(!audio||!playing)return;
      const until=audio.currentTime+.15;
      if(next<cuts.length&&until>=warmAt){
        controls.ready(cuts,next);warmAt=until+1.25;
      }
      while(next<cuts.length&&epoch+cuts[next].at/1000<until){
        const cut=cuts[next++],time=epoch+cut.at/1000;
        if(time>=audio.currentTime-.16)controls.sound(cut,time);
      }
      if(next<cuts.length)timer=window.setTimeout(feed,37);
    }
    function follow(){
      if(!audio||!playing)return;
      const progress=Math.max(from,(audio.currentTime-epoch)*1000);
      if(progress>=duration+530){stop(true);return;}
      if(bach&&!drag&&bar<34&&progress>=edition().bars[bar+1]){
        followBar(edition().bars.findLastIndex(time=>time<=progress));
      }
      fraction=Math.min(1,progress/Math.max(1,duration));
      pressed.fill(0);
      for(const cut of cuts){
        if(cut.at>progress)break;
        if(cut.at>=from&&cut.up+190>=progress)pressed[cut.pitch]=Math.max(pressed[cut.pitch],travel(cut,progress));
      }
      if(!room){
        controls.light(pressed);
        if(!bach)pointer.style.left=Math.min(100,100*progress/Math.max(1000,duration))+'%';
      }
      animation=requestAnimationFrame(follow);
    }
    feed();follow();
  }
  function save(){
    if(!draft)return;
    try{
      localStorage.setItem(rollKey,JSON.stringify(draft));
      saved=draft;draft=undefined;confirm=false;
      update(parent.closest('dialog')?t('已留下。回到轩里，轻触琴上的纸卷。','Saved. Touch the paper roll on the upright to play it.'):undefined);
    }catch{update(t('浏览器未允许保存，仍可回听。','Saving is unavailable. You can still listen.'));}
  }
  function forget(){
    if(!confirm){confirm=true;update(t('再按一次抹去。','Press again to erase.'));return;}
    confirm=false;
    if(draft)draft=undefined;
    else{
      try{localStorage.removeItem(rollKey);}catch{update(t('未能抹去。','Unable to erase.'));return;}
      saved=[];
    }
    update();
  }
  record.addEventListener('click',write,{signal});
  play.addEventListener('click',()=>listen(),{signal});
  store.addEventListener('click',save,{signal});
  erase.addEventListener('click',forget,{signal});
  erase.addEventListener('blur',()=>{if(confirm){confirm=false;update();}},{signal});
  recital.addEventListener('click',()=>listen(false,true),{signal});
  seek.addEventListener('input',()=>{
    drag=true;followBar(+seek.value-1);
  },{signal});
  function prime(){
    if(upcoming){
      const {cuts,index}=upcoming();
      if(cuts[index])controls.ready(cuts,index);
      return;
    }
    const {cuts,bars}=edition();
    controls.ready(cuts,cuts.findIndex(c=>c.at>=bars[bar]));
  }
  function reposition(){
    drag=false;
    if(concert){stop();listen(false,true);}
    else prime();
  }
  seek.addEventListener('change',reposition,{signal});
  seek.addEventListener('blur',()=>{if(drag)reposition();},{signal});
  followBar(0);
  function pause(){finish();stop();}
  signal.addEventListener('abort',pause,{once:true});
  update();
  return {
    get recorder(){return writing;},
    prime,
    nextPitch(){
      const next=upcoming?.();
      if(next)return next.cuts[next.index]?.pitch;
    },
    show(){rack.scrollIntoView({block:'nearest'});record.focus({preventScroll:true});},
    pause,
    mechanical:{
      // One-based page on the physical music stand, separate from a roll.
      sheet:1,
      virginal:false,
      bench:controls.bench,
      get present(){return !!saved.length;},
      get playing(){return room&&playing;},
      get position(){return fraction;},
      get cuts():readonly Cut[]{return saved;},
      pressed,demo:controls.demo,
      prepare(){if(saved.length)controls.ready(saved);},
      stop(){if(room)stop();},
      listen(){listen(true);},
      recital(){listen(true,true);},
    }
  };
}
export type UprightRoll=ReturnType<typeof makeRollDesk>['mechanical'];
