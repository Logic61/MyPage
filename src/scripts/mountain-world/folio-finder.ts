/** A text-only, language-specific concordance. Download once, after typing.
 * The original links, titles and categories work even if that request fails. */
export const passageBlocks='p,h1,h2,h3,h4,h5,h6,li,blockquote,pre,figcaption,dt,dd,th,td,summary';
type Index=[string,string[]][];
type Label=(zh:string,en:string)=>string;
const clean=(value:string)=>value.replace(/\s+/g,' ').trim();
const fold=(s:string)=>clean(s).toLowerCase();

export function excerpt(line:string,term:string,en=false){
  const source=clean(line);
  const start=source.toLowerCase().indexOf(fold(term));
  if(start<0||!term.trim())return;
  const size=en?48:19, end=start+clean(term).length;
  let before=source.slice(0,start), after=source.slice(end);
  if(before.length>size)before='…'+Array.from(before).slice(-size).join('');
  if(after.length>size)after=Array.from(after).slice(0,size).join('')+'…';
  return {before,hit:source.slice(start,end),after};
}

export function createFinder(dialog:HTMLDialogElement,rows:HTMLAnchorElement[],prefix:string,
  en:boolean,t:Label,signal:AbortSignal){
  const el=<T extends HTMLElement=HTMLElement>(key:string)=>dialog.querySelector<T>(key)!;
  const search=el<HTMLInputElement>('#find-writing'),category=el<HTMLSelectElement>('#category');
  const list=el('.catalogue-list'),empty=el('[data-world-empty]'),count=el('[data-world-count]');
  const random=el<HTMLButtonElement>('[data-random-page]');
  const pane=el('#folio-body'),reading=el('#folio-reading'),ribbon=el('[data-found]');
  const documents=new Map<string,string[]>(),match=new Map<HTMLAnchorElement,string>();
  const titles=rows.map(row=>({row,title:fold(row.textContent||''),meta:fold(
    [row.dataset.category,row.dataset.author,row.dataset.date,row.dataset.description].join(' '))}));
  let phase:'idle'|'busy'|'ready'|'offline'='idle',timer=0;
  let current=0, selected:HTMLElement[]=[],paintFrame=0;
  let order=rows;
  let queuedKey:string|undefined;
  async function index(){
    phase='busy';filter();
    try{
      const response=await fetch(prefix+'/api/passages.json',{signal,credentials:'same-origin'});
      if(!response.ok)throw Error();
      const items:Index=await response.json();
      signal.throwIfAborted();
      for(const [id,lines] of items)if(Array.isArray(lines))documents.set(id,lines.filter(l=>typeof l==='string'));
      phase='ready';
    }catch{phase='offline';}
    if(signal.aborted)return;
    filter();
    // Enter may arrive before the first full-text query has returned.
    // A subsequent edit, new category or loss of focus cancels the jump.
    if(queuedKey&&dialog.open&&document.activeElement===search)follow(queuedKey);
    queuedKey=undefined;
  }
  function filter(){
    const term=fold(search.value),pending=term&&phase==='busy';
    let total=0;
    const direct:HTMLAnchorElement[]=[],indirect:HTMLAnchorElement[]=[],hidden:HTMLAnchorElement[]=[];
    match.clear();
    for(const {row,meta,title} of titles){
      const block=row.parentElement!;
      block.querySelector('.found-excerpt')?.remove();
      const inCategory=!category.value||row.dataset.category===category.value;
      const exact=title.includes(term);
      const line=term&&inCategory?documents.get(row.dataset.postId!)?.find(s=>fold(s).includes(term)):undefined;
      const show=inCategory&&(exact||meta.includes(term)||!!line);
      block.hidden=!show;
      if(!show){hidden.push(row);continue;}
      total++;
      (exact?direct:indirect).push(row);
      // A phrase may already be in the static abstract before the index
      // arrives. The manuscript itself can highlight it without waiting.
      if(term&&!exact&&meta.includes(term))match.set(row,term);
      const clip=line&&excerpt(line,term,en);
      if(!clip)continue;
      match.set(row,term);
      const quote=document.createElement('button'),mark=document.createElement('mark');
      quote.type='button';quote.className='found-excerpt';
      quote.title=t('读到这一句','Go to this passage');
      mark.textContent=clip.hit;
      quote.append(clip.before,mark,clip.after);
      block.append(quote);
    }
    const next=term?[...direct,...indirect,...hidden]:rows;
    if(next.some((r,i)=>r!==order[i])){
      const group=document.createDocumentFragment();
      for(const row of next)group.append(row.parentElement!);
      empty.before(group);order=next;
    }
    empty.hidden=!!total||!!pending;
    random.disabled=!total;
    count.textContent=pending?t('正在检索正文…','Searching text…'):
      t('共 '+total+' 篇',total+(total===1?' page':' pages'))+(term&&phase==='offline'?t(' · 仅目录',' · titles only'):'');
    list.scrollTop=0;
  }
  function input(){
    clearTimeout(timer);queuedKey=undefined;clear();
    if(!search.value.trim()){if(phase==='offline')phase='idle';filter();return;}
    if(phase==='idle'){void index();return;}
    // Delay the DOM work during composition, never a final selection.
    timer=window.setTimeout(filter,72);
  }
  search.addEventListener('input',input,{signal});
  search.addEventListener('blur',()=>{queuedKey=undefined;},{signal});
  category.addEventListener('change',()=>{queuedKey=undefined;filter();},{signal});
  function follow(key:string){
    const row=order.find(r=>!r.parentElement!.hidden);
    if(phase==='busy'&&search.value.trim()&&!row){
      queuedKey=key;return;
    }
    if(!row)return;
    if(key==='ArrowDown')row.focus();
    else row.click();
  }
  search.addEventListener('keydown',e=>{
    if(e.isComposing||e.key!=='Enter'&&e.key!=='ArrowDown')return;
    e.preventDefault();clearTimeout(timer);filter();follow(e.key);
  },{signal});
  function clear(){
    cancelAnimationFrame(paintFrame);
    for(const p of selected)p.removeAttribute('data-passage-hit');
    selected=[];current=0;ribbon.hidden=true;
    if(typeof CSS!=='undefined'&&'highlights' in CSS)CSS.highlights.delete('cloud-word');
  }
  function scrollToLine(){
    const part=selected[current];
    if(!part||!part.isConnected||!dialog.open||!reading.clientHeight)return;
    const box=part.getBoundingClientRect(), scroll=reading.getBoundingClientRect();
    reading.scrollTop+=box.top-scroll.top-Math.min(scroll.height*.29,100);
  }
  function guide(step:number){
    if(!selected.length)return;
    selected[current]?.removeAttribute('data-passage-hit');
    current=(current+step+selected.length)%selected.length;
    const active=selected[current];
    active.setAttribute('data-passage-hit','');
    el('[data-found-count]').textContent=(current+1)+' / '+selected.length;
    ribbon.hidden=false;
    scrollToLine();
    // Large formula sections use content-visibility. Recheck once after
    // entering a section whose estimated height has just become concrete.
    cancelAnimationFrame(paintFrame);paintFrame=requestAnimationFrame(scrollToLine);
  }
  function reveal(term?:string){
    clear();
    if(!term)return;
    const ranges:Range[]=[];
    for(const part of pane.querySelectorAll<HTMLElement>(passageBlocks)){
      if(part.matches('li,blockquote')&&part.querySelector('p'))continue;
      if(part.closest('.ink-figure details'))continue;
      if(!fold(part.textContent||'').includes(term))continue;
      if(selected.at(-1)?.contains(part))continue;
      selected.push(part);
      if(typeof Highlight==='undefined')continue;
      const walker=document.createTreeWalker(part,NodeFilter.SHOW_TEXT);
      for(let text=walker.nextNode();text;text=walker.nextNode()){
        const s=text.textContent||'',i=s.toLowerCase().indexOf(term);
        if(i<0||i+term.length>s.length)continue;
        const range=document.createRange();
        range.setStart(text,i);range.setEnd(text,i+term.length);ranges.push(range);
        break;
      }
    }
    if(!selected.length)return;
    if(ranges.length&&'highlights' in CSS)CSS.highlights.set('cloud-word',new Highlight(...ranges));
    el('[data-found-query]').textContent=term;
    el('[data-found-previous]').hidden=el('[data-found-next]').hidden=selected.length<2;
    guide(0);
  }
  el('[data-found-previous]').addEventListener('click',()=>guide(-1),{signal});
  el('[data-found-next]').addEventListener('click',()=>guide(1),{signal});
  el('[data-found-clear]').addEventListener('click',()=>{
    clear();reading.focus({preventScroll:true});
  },{signal});
  signal.addEventListener('abort',()=>{clearTimeout(timer);clear();},{once:true});
  return {clear,reveal,term:(row:HTMLAnchorElement)=>match.get(row)};
}
