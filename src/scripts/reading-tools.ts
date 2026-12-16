type Link = {from:string;to:string};

export function greedyColour(order:string[],links:Link[]) {
  const colours=new Map<string,number>();
  for(const key of order){
    const used=new Set<number>();
    for(const {from,to} of links){
      const neighbour=from===key?to:to===key?from:undefined;
      if(neighbour&&colours.has(neighbour))used.add(colours.get(neighbour)!);
    }
    let candidate=1;
    while(used.has(candidate))candidate++;
    colours.set(key,candidate);
  }
  return colours;
}

/** Trace the drawn edges from the input column to the selected output.
 * The printed diagrams have different node names, but the labels on each
 * plate are the only data needed. */
export function traceArcs(start:string,end:string,links:Link[]) {
  const parent=new Map<string,string>([[start,'']]);
  const queue=[start];
  for(const u of queue){
    for(const {from,to} of links)if(from===u&&!parent.has(to)){
      parent.set(to,u);
      queue.push(to);
    }
    if(parent.has(end))break;
  }
  const trail:string[]=[];
  if(parent.has(end))for(let v=end;v;v=parent.get(v)!)trail.unshift(v);
  return trail;
}

const setUp=new WeakSet<HTMLElement>();
function demonstrate(plate:HTMLElement,en:boolean){
  const controls=plate.querySelector<HTMLElement>('[data-ink-play]');
  if(!controls||setUp.has(plate))return;
  setUp.add(plate);
  const t=(zh:string,english:string)=>en?english:zh;
  const status=controls.querySelector<HTMLElement>('[role=status]')!;
  const points=Array.from(plate.querySelectorAll<SVGGElement>('g[data-vertex]'));
  const joins=Array.from(plate.querySelectorAll<SVGGElement>('g[data-from]'));
  const links=joins.map(g=>({from:g.dataset.from!,to:g.dataset.to!}));
  const colour=plate.dataset.model==='colour';
  const label=(g:SVGGElement)=>g.querySelector('text')!.textContent!;
  let order:string[]=[],entrance='',exit='',alternate=false;
  const hold=controls.querySelector<HTMLButtonElement>('[data-second-route]');
  let fixed:string[]=[];
  const pass=(arc:string[],from:string,to:string)=>{
    const k=arc.indexOf(from);
    return k>=0&&arc[k+1]===to;
  };
  function paint(){
    const codes=greedyColour(order,links);
    for(const node of points){
      const id=node.dataset.vertex!;
      const index=order.indexOf(id),ink=codes.get(id);
      node.setAttribute('aria-pressed',String(index>=0));
      node.querySelector('.graph-number')!.textContent=index<0?'':String(index+1);
      if(ink){
        node.dataset.colour=String(ink);
        node.setAttribute('aria-label',label(node)+t('，次序 '+(index+1)+'，颜色 '+ink,', step '+(index+1)+', colour '+ink));
      }else{
        delete node.dataset.colour;node.setAttribute('aria-label',label(node));
      }
    }
    const count=new Set(codes.values()).size;
    status.textContent=count?t('按这个顺序，用了 '+count+' 种颜色。',count+(count===1?' colour':' colours')+' in this order.'):
      t('依次点选顶点，用第一个可用的颜色。','Pick vertices in order. Each gets the first available colour.');
  }
  function route(){
    const trail=entrance&&exit?traceArcs(entrance,exit,links):[];
    const comparing=fixed.length>0;
    const shared=trail.find(id=>fixed.includes(id));
    if(hold){
      hold.hidden=!comparing&&!trail.length;
      hold.textContent=comparing?t('取下蓝线','Remove blue path'):t('再走一路','Trace another');
    }
    plate.toggleAttribute('data-traced',comparing||!!trail.length);
    joins.forEach((g,i)=>{
      const {from,to}=links[i];
      g.toggleAttribute('data-lit',pass(trail,from,to));
      g.toggleAttribute('data-fixed',pass(fixed,from,to));
    });
    const title=(id:string)=>label(points.find(p=>p.dataset.vertex===id)!);
    for(const g of points){
      const id=g.dataset.vertex!,picked=id===entrance||id===exit,pinned=fixed.includes(id);
      if(g.dataset.tap){
        g.setAttribute('aria-pressed',String(picked||pinned));
        g.setAttribute('aria-disabled',String(pinned));
      }
      g.toggleAttribute('data-fixed',pinned);
      g.toggleAttribute('data-shared',shared===id);
      g.toggleAttribute('data-lit',picked||trail.includes(id));
    }
    const direction=entrance?t('再选一个输出。','Now choose an output.'):
      exit?t('再选一个输入。','Now choose an input.'):t('在两端各选一点，沿线看它怎样走。','Choose an input and an output to trace the path.');
    if(!comparing){
      status.textContent=trail.length?trail.map(title).filter(Boolean).join(' → '):direction;
      return;
    }
    const ends=(path:string[])=>title(path[0])+' → '+title(path[path.length-1]);
    const first=t('蓝线 ','Blue ')+ends(fixed);
    if(!trail.length){
      status.textContent=first+t('。','. ')+(entrance||exit?direction:t('另选一对起点和终点。','Choose two other endpoints.'));
      return;
    }
    const detail=shared?t('两路在中间层的 '+title(shared)+' 相遇，拥塞度为 2。','Both pass through '+title(shared)+' in the middle layer. Congestion is 2.'):
      t('两路错开，拥塞度为 1。','The paths share no switches. Congestion is 1.');
    status.textContent=first+t('，红线 ','. Red ')+ends(trail)+t('。','. ')+detail;
  }
  const draw=colour?paint:route;
  for(const point of points){
    const key=point.dataset.vertex!,tap=point.dataset.tap;
    if(!tap)continue;
    point.setAttribute('role','button');point.tabIndex=0;
    point.setAttribute('aria-label',label(point));
    function choose(){
      if(fixed.includes(key))return;
      if(tap==='colour'){
        if(order.includes(key))order=order.filter(k=>k!==key);else order.push(key);
      }else if(tap==='in')entrance=entrance===key?'':key;
      else exit=exit===key?'':key;
      draw();
    }
    point.addEventListener('click',choose);
    point.addEventListener('keydown',e=>{
      if(e.key!=='Enter'&&e.key!==' ')return;
      e.preventDefault();e.stopPropagation();if(!e.repeat)choose();
    });
  }
  controls.querySelector('[data-alternate]')?.addEventListener('click',()=>{
    const keys=points.map(p=>p.dataset.vertex!);
    const zipped=[...keys].sort((a,b)=>a.slice(1).localeCompare(b.slice(1)));
    alternate=order.length===keys.length ? order.join(',')!==zipped.join(',') : !alternate;
    order=alternate?zipped:keys;paint();
  });
  controls.querySelector('[data-unpick]')!.addEventListener('click',()=>{
    order=[];fixed=[];entrance=exit='';draw();
  });
  hold?.addEventListener('click',()=>{
    if(fixed.length){
      fixed=[];
    }else{
      fixed=traceArcs(entrance,exit,links);
      entrance=exit='';
    }
    route();
    if(hold.hidden)controls.querySelector<HTMLButtonElement>('[data-unpick]')?.focus({preventScroll:true});
  });
  controls.hidden=false;draw();
}

/** Only measure visible mathematics. For a formula that cannot be fitted by
 * modest scaling, expose a keyboard scroll stop and shade the clipped edge. */
export function typesetPage(body:HTMLElement,en:boolean,viewport:HTMLElement|null=null) {
  for(const f of body.querySelectorAll<HTMLElement>('[data-ink-figure]'))demonstrate(f,en);
  const displays=body.querySelectorAll<HTMLElement>('mjx-container[display=true]');
  if(!displays.length)return ()=>{};
  const visible=new Set<HTMLElement>();
  const edge=(el:HTMLElement)=>{
    const left=el.scrollLeft>1,right=el.scrollWidth-el.clientWidth-el.scrollLeft>1;
    if(!left&&!right){
      el.removeAttribute('tabindex');el.removeAttribute('data-more');el.removeAttribute('aria-label');
      el.removeAttribute('role');
      return;
    }
    el.tabIndex=0;
    el.setAttribute('role','group');
    el.setAttribute('aria-label',en?'Formula. Scroll horizontally or use the arrow keys.':'长公式，可左右滑动或使用方向键');
    el.dataset.more=left&&right?'both':left?'left':'right';
  };
  function measure(){
    const changes=[];
    for(const el of visible){
      const svg=el.querySelector<SVGSVGElement>(':scope > svg');
      if(!svg||!el.clientWidth)continue;
      const w=svg.width.baseVal.value;
      changes.push({svg,fit:w>el.clientWidth&&w<=el.clientWidth*1.18});
    }
    for(const change of changes)change.svg.classList.toggle('fit-equation',change.fit);
    visible.forEach(edge);
  }
  const io=new IntersectionObserver(entries=>{
    for(const entry of entries){
      const el=entry.target as HTMLElement;
      if(entry.isIntersecting)visible.add(el);else visible.delete(el);
    }
    measure();
  },{root:viewport,rootMargin:'220px 0px'});
  displays.forEach(el=>io.observe(el));
  let width=0;
  const size=new ResizeObserver(([entry])=>{
    if(width!==entry.contentRect.width){width=entry.contentRect.width;measure();}
  });
  size.observe(body);
  const pan=(e:Event)=>{
    if(e.target instanceof HTMLElement&&e.target.hasAttribute('data-more'))edge(e.target);
  };
  body.addEventListener('scroll',pan,true);
  document.fonts.ready.then(measure);
  return ()=>{io.disconnect();size.disconnect();visible.clear();body.removeEventListener('scroll',pan,true);};
}
