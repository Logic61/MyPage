import { available, inversions, layouts, letters, readTrays, slide, tileChange, writeTrays, type Step } from './sliding-tiles';

const directions = new Map([['ArrowUp',-3],['ArrowDown',3],['ArrowRight',1],['ArrowLeft',-1]]);

/** Two trays, two independent histories. Changing the initial layout is
 * deliberately distinct from a legal slide inside a tray. */
export function mountTrays(panel:HTMLElement, en:boolean, signal:AbortSignal, onLift:(lifted:boolean)=>void) {
  const t=(zh:string,english:string)=>en?english:zh;
  const one=<T extends HTMLElement=HTMLElement>(sel:string)=>panel.querySelector<T>(sel)!;
  const group=one('[data-tray-board]');
  const lift=one<HTMLButtonElement>('[data-tile-lift]');
  const keys=[...group.querySelectorAll<HTMLButtonElement>('[data-tile]')];
  const choices=[...panel.querySelectorAll<HTMLButtonElement>('[data-tray]')];
  const undo=one<HTMLButtonElement>('[data-tile-undo]');
  const restore=one<HTMLButtonElement>('[data-tile-reset]');
  const state=readTrays();
  const layout=()=>state.boards[state.active];
  const history:[string[],string[]]=[[],[]];
  let visible=false, back=false;
  let drag:{key:HTMLButtonElement; pointer:number; x:number; y:number; dx:number; dy:number; width:number; progress:number}|undefined;
  let clickSuppression=0;
  const reduce=matchMedia('(prefers-reduced-motion:reduce)');

  function feedback(step?:Step) {
    const out=one('[data-tray-detail]');
    const gap=layout().indexOf('_');
    const presets=state.active===0?t('甲匣起初为偶。','A starts even.'):t('乙匣起初为奇。','B starts odd.');
    const current=inversions(layout());
    one('[data-tray-count]').textContent=String(current);
    one('[data-tray-parity]').textContent=current%2?t('奇','odd'):t('偶','even');
    const sequence=one('[data-tray-string]');
    const run=layout().replace('_','');
    sequence.setAttribute('aria-label',(en?'Sequence ':'字母次序 ')+[...run].join(' ')+
      (en?'. Empty cell, row ':'。空格在第 ')+(Math.floor(gap/3)+1)+(en?', column ':' 行第 ')+(gap%3+1)+t(' 列',''));
    sequence.replaceChildren(...[...run].map(letter=>{
      const cell=document.createElement('i');
      cell.textContent=letter;
      if(step?.tile===letter)cell.dataset.moved='';
      else if(step?.passed.includes(letter))cell.dataset.passed='';
      return cell;
    }));
    if(!step){
      const start=layout()===layouts[state.active];
      out.textContent=presets+(en?' ':'')+(start
        ? t('先把 f 往下推，再试试横移。','Slide f down, then try a horizontal move.')
        : t('点相邻木片，或用方向键移动空格。','Tap a neighbour or move the space with the arrow keys.'));
      return;
    }
    const {tile,passed,pairs,before,after}=step;
    const text=passed
      ? t(tile+' 越过 '+passed[0]+'、'+passed[1],tile+' crossed '+passed[0]+' and '+passed[1])
      : t('横移 '+tile+'，没有越过其他字母',tile+' slid sideways without crossing a letter');
    const change=document.createElement('b');
    change.textContent=before+' → '+after;
    const note=document.createElement('span');
    note.textContent=text;
    if(pairs.length) {
      const detail=document.createElement('small');
      detail.textContent=pairs.map(({pair,added})=>(added?'+':'−')+' ('+pair[0]+', '+pair[1]+')').join('　');
      note.append(detail);
    }
    out.replaceChildren(note,change);
  }

  function render(step?:Step) {
    const board=layout();
    group.dataset.position=board;
    for(const key of keys){
      const tile=key.dataset.tile!, i=board.indexOf(tile);
      const legal=available(board,i);
      key.tabIndex=legal?0:-1;
      key.setAttribute('aria-disabled',String(!legal));
      key.setAttribute('aria-label',tile+(en?', row ':'，第 ')+(1+Math.floor(i/3))+(en?', column ':' 行第 ')+(i%3+1)
        +(en?(legal?', slide into space':''):(legal?' 列，移入空格':' 列')));
      key.style.setProperty('--x',100*(i%3)+'%');
      key.style.setProperty('--y',100*Math.floor(i/3)+'%');
    }
    for(const button of choices)button.setAttribute('aria-pressed',String(Number(button.dataset.tray)===state.active));
    undo.disabled=history[state.active].length===0;
    restore.disabled=board===layouts[state.active]&&undo.disabled;
    feedback(step);
    if(step){
      // Slide already animated by the new coordinates. An edge of the
      // pair annotation deepens once, without flashing the whole board.
      if(!reduce.matches)one('[data-tray-count]').animate?.([{opacity:.47},{opacity:1}],{duration:210});
    }
  }

  function publish(step?:Step) {
    render(step);
    writeTrays(state);
    group.dispatchEvent(new CustomEvent(tileChange,{bubbles:true,detail:{board:layout(),moved:!!step}}));
  }
  function move(letter:string,backward=false) {
    const step=slide(layout(),letter);
    if(!step)return false;
    const trail=history[state.active];
    if(backward)trail.pop();
    else {trail.push(letter);if(trail.length>256)trail.shift();}
    state.boards[state.active]=step.board;
    publish(step);
    return true;
  }

  function interrupt(){
    if(!drag)return;
    const {pointer,key}=drag;
    drag=undefined;
    if(key.hasPointerCapture(pointer))key.releasePointerCapture(pointer);
    key.style.removeProperty('--pull-x');
    key.style.removeProperty('--pull-y');
    delete key.dataset.dragging;
  }
  function liftOut(on:boolean) {
    interrupt();
    back=on;
    panel.toggleAttribute('data-lifted',on);
    lift.setAttribute('aria-pressed',String(on));
    lift.title=on?t('放回木片','Replace the tiles'):t('提起内屉','Lift out the tray');
    group.inert=on;
    group.setAttribute('aria-hidden',String(on));
    one('[data-lab-tiles]').hidden=!visible||on;
    one('[data-lab-moon]').hidden=!visible||!on;
  }
  lift.addEventListener('click',()=>{liftOut(!back);onLift(back);},{signal});
  one('[data-lower-tray]').addEventListener('click',()=>{
    liftOut(false);lift.focus({preventScroll:true});onLift(false);
  },{signal});
  for(const b of choices)b.addEventListener('click',()=>{
    interrupt();
    state.active=b.dataset.tray==='1'?1:0;
    publish();
  },{signal});
  undo.addEventListener('click',()=>{
    interrupt();const prev=history[state.active].at(-1);
    if(prev)move(prev,true);
  },{signal});
  restore.addEventListener('click',()=>{
    interrupt();history[state.active]=[];
    state.boards[state.active]=layouts[state.active];
    publish();
  },{signal});

  for(const key of keys){
    key.addEventListener('click',event=>{
      if(drag||(event.detail>0&&performance.now()<clickSuppression))return;
      move(key.dataset.tile!);
    },{signal});
    key.addEventListener('pointerdown',event=>{
      if(!event.isPrimary||event.button!==0||drag||key.getAttribute('aria-disabled')==='true')return;
      const from=layout().indexOf(key.dataset.tile!),to=layout().indexOf('_');
      key.setPointerCapture(event.pointerId);
      clickSuppression=0;
      drag={key,x:event.clientX,y:event.clientY,pointer:event.pointerId,progress:0,
        width:key.getBoundingClientRect().width,dx:to%3-from%3,dy:Math.floor(to/3)-Math.floor(from/3)};
    },{signal});
    key.addEventListener('pointermove',event=>{
      if(!drag||drag.pointer!==event.pointerId||key!==drag.key)return;
      const {dx,dy,x,y,width}=drag;
      const progress=Math.max(0,Math.min(1,((event.clientX-x)*dx+(event.clientY-y)*dy)/width));
      if(Math.hypot(event.clientX-x,event.clientY-y)<6&&key.dataset.dragging===undefined)return;
      key.dataset.dragging='';
      drag.progress=progress;
      key.style.setProperty('--pull-x',dx*progress*100+'%');
      key.style.setProperty('--pull-y',dy*progress*100+'%');
    },{signal});
    key.addEventListener('pointerup',event=>{
      if(!drag||drag.pointer!==event.pointerId||key!==drag.key)return;
      const slideNow=drag.progress>.28;
      if(key.dataset.dragging!==undefined)clickSuppression=performance.now()+340;
      interrupt();
      if(slideNow)move(key.dataset.tile!);
    },{signal});
    for(const type of ['pointercancel','lostpointercapture'] as const)key.addEventListener(type,event=>{
      if(drag?.pointer===event.pointerId)interrupt();
    },{signal});
  }

  const cabinet=panel.closest<HTMLElement>('[data-cabinet]')!;
  const steer=(event:KeyboardEvent)=>{
    if(!visible||back||drag||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
    const d=directions.get(event.key);
    if(d===undefined)return;
    event.preventDefault();event.stopPropagation();
    const letter=layout()[layout().indexOf('_')+d];
    if(letter&&move(letter))keys[letters.indexOf(letter)].focus({preventScroll:true});
  };
  cabinet.addEventListener('keydown',steer,{signal});
  if(cabinet.dataset.standalone==='true')document.addEventListener('keydown',event=>{
    if(document.activeElement===document.body)steer(event);
  },{signal});
  signal.addEventListener('abort',interrupt,{once:true});
  return {
    show(on:boolean,reveal=false) {
      interrupt();
      visible=on;
      one('[data-lab-box]').hidden=!on;
      panel.toggleAttribute('data-at-tray',on);
      liftOut(on&&reveal);
      if(on)render();
    },
    get board(){return layout();},
    get lifted(){return back;}
  };
}
