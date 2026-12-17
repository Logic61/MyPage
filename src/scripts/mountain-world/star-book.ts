import { pianoLabel } from './piano-map';
import { mozart } from './mozart-k265';
import { describe } from './keybank';

/** Practise one four-bar phrase without a backing clock. No guessing the
 * length of a human key press: only a fresh, correct attack advances. */
export function createStarBook(book:HTMLElement, en:boolean, signal:AbortSignal){
  const get=<T extends HTMLElement=HTMLButtonElement>(name:string)=>book.querySelector<T>('[data-star-'+name+']')!;
  const bars=get<HTMLElement>('bars'), place=get<HTMLOutputElement>('place');
  const back=get('prev'),next=get('next'),reset=get('reset');
  const parts=Array.from(book.querySelectorAll<HTMLButtonElement>('[data-star-part]'));
  let section=0, start=0, transpose=0, cursor=0;
  const notes:HTMLButtonElement[]=[];
  function select(at:number) {
    notes[cursor]?.removeAttribute('aria-current');
    cursor=at;
    notes[cursor]?.setAttribute('aria-current','step');
    reset.textContent=cursor===notes.length?(en?'Phrase complete · Replay ↺':'本句弹完 · 再练 ↺'):(en?'Restart phrase ↺':'这句重练 ↺');
  }
  function render(){
    const score=mozart[section];
    bars.replaceChildren();notes.length=0;
    place.textContent=(start+1)+'–'+(start+4)+' / '+score.length;
    back.disabled=!start;next.disabled=start+4>=score.length;
    parts.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(section===i)));
    for (const [i,bar] of score.slice(start,start+4).entries()){
      const line=document.createElement('div');
      const number=document.createElement('small');number.textContent=String(start+i+1).padStart(2,'0');
      line.append(number);
      for(const [pitch,ticks] of bar){
        if(pitch){
          const label=pianoLabel(pitch);
          const note=document.createElement('button');note.type='button';
          note.dataset.pitch=String(pitch+transpose);note.textContent=label;
          note.title=describe(pitch+transpose);note.setAttribute('aria-label',label.replace('⇧','Shift + ')+' · '+note.title);
          notes.push(note);line.append(note);
        }else{
          const rest=document.createElement('i');rest.textContent='○';line.append(rest);
        }
        for(let j=1;j<ticks;j++){
          const slot=document.createElement('i');slot.setAttribute('aria-hidden','true');
          slot.textContent=pitch?'—':'';line.append(slot);
        }
      }
      bars.append(line);
    }
    select(0);
  }
  function turn(by:number){
    const to=start+by*4;
    if(to<0||to>=mozart[section].length)return;
    start=to;render();
  }
  bars.addEventListener('click',event=>{
    const i=notes.indexOf(event.target as HTMLButtonElement);
    if(i>=0)select(i);
  },{signal});
  parts.forEach((btn,i)=>btn.addEventListener('click',()=>{section=i;start=0;render();},{signal}));
  back.addEventListener('click',()=>turn(-1),{signal});
  next.addEventListener('click',()=>turn(1),{signal});
  reset.addEventListener('click',()=>select(0),{signal});
  return {
    show(offset:number){
      if(!notes.length||transpose!==offset){transpose=offset;render();}
    },
    turn,
    strike(pitch:number){
      if(Number(notes[cursor]?.dataset.pitch)===pitch)select(cursor+1);
    },
  };
}
