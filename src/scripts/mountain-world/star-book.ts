import { pianoLabel } from './piano-map';
import { fixedDo } from './fixed-do';
import type { PianoStudy } from './piano-library';
import { describe } from './keybank';

/** Read a short phrase without a backing clock. Only a fresh, correct
 * attack advances; the notation marks timing but never grades it. */
export function createStarBook(book:HTMLElement,base:string,en:boolean,signal:AbortSignal,change:(kind:"page"|"section"|"auto")=>void){
  const field=<T extends HTMLElement=HTMLButtonElement>(name:string)=>book.querySelector<T>('[data-star-'+name+']')!;
  const bars=field<HTMLElement>('bars'),place=field<HTMLOutputElement>('place');
  const back=field('prev'),next=field('next'),reset=field('reset');
  const parts=field<HTMLElement>('parts'),title=field('title'),info=field('info'),source=field<HTMLAnchorElement>('source');
  const mode=field('mode'),auto=field('auto'),midiFile=field<HTMLAnchorElement>('midi');
  const t=(zh:string,english:string)=>en?english:zh;
  let study:PianoStudy|undefined,section=0,start=0,offset=0,transpose=0,cursor=0,pageSize=4,numeric=false;
  const notes:HTMLButtonElement[]=[];
  let autoTurn=false;
  try{autoTurn=localStorage.getItem('liuyun.piano.auto-turn')==='1';}catch{/* storage can be disabled */}
  function showAuto(){
    auto.setAttribute('aria-pressed',String(autoTurn));
    auto.textContent=autoTurn?t('自动翻页：开','Auto-turn: on'):t('自动翻页：关','Auto-turn: off');
  }
  showAuto();
  auto.addEventListener('click',()=>{
    autoTurn=!autoTurn;showAuto();
    try{localStorage.setItem('liuyun.piano.auto-turn',autoTurn?'1':'0');}catch{/* session-only preference */}
  },{signal});
  const phrase=()=>study?.parts[section]?.bars.slice(start,start+pageSize)??[];
  function select(at:number) {
    notes[cursor]?.removeAttribute('aria-current');
    cursor=at;
    notes[cursor]?.setAttribute('aria-current','step');
    reset.textContent=cursor===notes.length?t('本句弹完 · 再练 ↺','Phrase complete · Replay ↺'):t('这句重练 ↺','Restart phrase ↺');
  }
  function render(at=0){
    bars.replaceChildren();notes.length=0;
    if(!study?.parts.length){cursor=0;place.textContent='';return;}
    const part=study.parts[section],score=part.bars;
    place.textContent=(start+1)+'–'+Math.min(start+pageSize,score.length)+' / '+score.length;
    back.disabled=!start;next.disabled=start+pageSize>=score.length;
    parts.querySelectorAll('button').forEach((btn,i)=>btn.setAttribute('aria-pressed',String(section===i)));
    bars.style.setProperty('--score-slots',String(part.ticksPerBar));
    bars.toggleAttribute('data-wide',part.ticksPerBar>8);
    bars.toggleAttribute('data-two-columns',pageSize>4);
    const meter=part.meter??part.ticksPerBar/4+'/4';
    info.textContent=part.note?meter+' · '+t(part.note,part.noteEn??part.note):study.id==='midi'?t('本地单声部 · 4/4 分组','Local melody · Grouped in 4/4'):
      t((study.id==='mozart'?'右手练习谱 · 省略装饰与反复':'主题节选 · 练习谱')+' · '+meter,
        (study.id==='mozart'?'Treble study · no ornaments or repeats':'Theme excerpt · Study score')+' · '+meter);
    for(const [i,bar] of phrase().entries()){
      const line=document.createElement('div');
      const number=document.createElement('small');number.textContent=String(start+i+1).padStart(2,'0');
      line.append(number);
      for(const [pitch,ticks] of bar){
        if(pitch>0){
          const note=document.createElement('button'),midi=pitch+transpose;
          const label=pianoLabel(midi,offset);
          note.type='button';note.dataset.pitch=String(midi);
          note.dataset.ticks=String(ticks);
          if(numeric){
            const {label:solfege,octave}=fixedDo(midi);
            const number=document.createElement('span');number.className='star-digit';number.textContent=solfege;
            number.dataset.high=octave>0?'•'.repeat(octave):'';number.dataset.low=octave<0?'•'.repeat(-octave):'';
            note.append(number);
          }else note.textContent=label||describe(midi);
          note.title=describe(midi)+(label?' · '+label.replace('⇧','Shift + '):'');
          if(!label)note.dataset.unmapped='';
          note.setAttribute('aria-label',note.title);
          notes.push(note);line.append(note);
        }else{
          const rest=document.createElement('i');rest.textContent=pitch===-1?'—':'○';line.append(rest);
        }
        for(let j=1;j<ticks;j++){
          const slot=document.createElement('i');slot.setAttribute('aria-hidden','true');
          slot.textContent=pitch?'—':'';line.append(slot);
        }
      }
      bars.append(line);
    }
    select(Math.min(at,notes.length));
  }
  function turn(by:number,automatic=false){
    const to=start+by*pageSize;
    if(!study?.parts[section]||to<0||to>=study.parts[section].bars.length)return;
    start=to;render();change(automatic?'auto':'page');
  }
  bars.addEventListener('click',event=>{
    const i=notes.indexOf((event.target as HTMLElement).closest('button') as HTMLButtonElement);
    if(i>=0)select(i);
  },{signal});
  back.addEventListener('click',()=>turn(-1),{signal});
  next.addEventListener('click',()=>turn(1),{signal});
  reset.addEventListener('click',()=>select(0),{signal});
  mode.addEventListener('click',()=>{
    numeric=!numeric;mode.setAttribute('aria-pressed',String(numeric));
    mode.textContent=numeric?t('键位 · 1=C','Keys · 1=C'):t('固定调数字','Fixed-do numbers');
    book.toggleAttribute('data-fixed-do',numeric);render(cursor);
  },{signal});
  return {
    set(item:PianoStudy){
      if(study===item)return;
      study=item;section=0;start=0;
      title.textContent=t(item.title,item.titleEn);
      const composer=document.createElement('small');
      composer.textContent=t(item.composer,item.composerEn??item.composer);title.append(' ',composer);
      midiFile.hidden=!item.midiFile;
      if(item.midiFile)midiFile.href=base+'/world/music/'+item.midiFile;
      source.hidden=!item.source;
      if(item.source){source.href=item.source;source.textContent=t(item.sourceLabel??'乐谱出处',item.sourceLabelEn??item.sourceLabel??'Source score')+' ↗';}
      parts.replaceChildren(...item.parts.map((part,i)=>{
        const button=document.createElement('button');button.type='button';button.dataset.starPart=String(i);
        button.textContent=t(part.title,part.titleEn);
        button.addEventListener('click',()=>{section=i;start=0;render();change('section');},{signal});
        return button;
      }));
      parts.hidden=item.parts.length<=1;
      render();
    },
    get part(){return study?.parts[section];},
    setPageSize(size:number){
      if(size===pageSize)return;
      const part=study?.parts[section];
      const before=(bar:number)=>part?.bars.slice(0,bar).reduce((sum,b)=>sum+b.filter(([p])=>p>0).length,0)??0;
      const absolute=before(start)+cursor;
      let anchor=start;
      if(part)while(anchor+1<Math.min(start+pageSize,part.bars.length)&&before(anchor+1)<=absolute)anchor++;
      pageSize=size;start=Math.floor(anchor/size)*size;render(Math.max(0,absolute-before(start)));
    },
    show(physicalOffset:number,scoreTranspose:number){
      if(offset!==physicalOffset||transpose!==scoreTranspose){offset=physicalOffset;transpose=scoreTranspose;render();}
    },
    limits(scoreTranspose=0){
      const pitches=phrase().flatMap(bar=>bar.filter(([p])=>p>0).map(([p])=>p+scoreTranspose));
      return pitches.length?[Math.min(...pitches),Math.max(...pitches)] as const:undefined;
    },
    turn,
    followStudyDemo(tick:number){
      const part=study?.parts[section];
      if(!autoTurn||!part||!Number.isFinite(tick)||!part.bars.length)return;
      const measure=Math.min(part.bars.length-1,Math.floor((Math.max(0,tick)+1e-6)/part.ticksPerBar));
      const page=Math.floor(measure/pageSize)*pageSize;
      if(page===start)return;
      start=page;render();change('page');
    },
    strike(pitch:number){
      if(Number(notes[cursor]?.dataset.pitch)!==pitch)return;
      select(cursor+1);
      if(autoTurn&&cursor===notes.length&&!next.disabled)turn(1,true);
    },
  };
}
