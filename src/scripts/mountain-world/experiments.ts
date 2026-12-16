import { standardPairs, correlated, sliceAt, readStudy, plateKey, exchange, comparable, levels, members,
  correlation, type Experiment, type Study } from './cabinet-maths';
import { mountTrays } from './tile-controller';
import { gaussianPlate, hassePlate, lattice } from './study-plate';

const number=(x:number)=>Math.abs(x)<.005?'0.00':x.toFixed(2);
export function mountExperiments(panel:HTMLElement,en:boolean,signal:AbortSignal,inscribe?:(state:Study)=>void, retitle?:()=>void){
  const find=<T extends HTMLElement>(name:string)=>panel.querySelector<T>('[data-lab-'+name+']')!;
  const canvas=find<HTMLCanvasElement>('canvas'), normal=find('normal'),sperner=find('sperner');
  const axis=find<HTMLInputElement>('rho'),probe=find<HTMLInputElement>('probe');
  const nodes=find('nodes'),message=find('feedback');
  const state=readStudy();
  // These two pages share the study shelf. The little box lives in the
  // Go pavilion and never replaces the drawing left on the east workbench.
  let atBox=false;
  const tray=mountTrays(panel,en,signal,()=>retitle?.());
  let data=standardPairs(state.seed),pairs=correlated(data,state.rho);
  let dirty=false, frame=0,active=false;
  function paint(){
    frame=0;
    const ctx=canvas.getContext('2d');
    if(!ctx||!active||atBox)return;
    const rect=canvas.getBoundingClientRect();
    const extent=Math.floor(Math.min(1440,Math.max(640,rect.width*(window.devicePixelRatio||1))));
    if(canvas.width!==extent){canvas.width=extent;canvas.height=extent;}
    ctx.setTransform(extent/640,0,0,extent/640,0,0);ctx.clearRect(0,0,640,640);
    if(state.page==='normal')gaussianPlate(ctx,state,pairs);
    else hassePlate(ctx,state);
  }
  function schedule(){
    if(!frame&&active&&!atBox)frame=requestAnimationFrame(paint);
  }
  const resize=new ResizeObserver(schedule);
  resize.observe(canvas);
  function save(){
    if(!dirty)return;
    try{localStorage.setItem(plateKey,JSON.stringify(state));}catch{}
    inscribe?.(state);dirty=false;
  }
  function updateNormal(refresh=false){
    const {rho,probe:x}=state;
    const {mean,variance,sigma}=sliceAt(rho,x);
    if(refresh)pairs=correlated(data,rho);
    axis.value=String(rho);probe.value=String(x);
    find('rho-text').textContent=number(rho);
    find('x-text').textContent=number(x);
    find('sample').textContent=number(correlation(pairs));
    find('mean').textContent=number(mean);
    find('sd').textContent=number(sigma);
    find('det').textContent=number(variance);
    const note=variance===0?(en?'Only one possible y remains. There is no two-dimensional density.':'所有点落在一条直线上。此时给定 x，y 就确定了，二维密度不再存在。'):
      rho===0?(en?'X and Y are independent. The red profile no longer moves up or down.':'两个分量相互独立。沿水平方向移动红线，条件分布的高度不再变化。'):
      (en?'Slide the red line. The red curve shows Y at that x. The two marks are one standard deviation from its mean.':
        '左右拖动红线，看给定 x 时 Y 的分布。红点是条件均值，两道短刻度与它相距一个标准差。');
    find('note').textContent=note;
    canvas.setAttribute('aria-label',en?'Conditional mean '+number(mean)+', standard deviation '+number(sigma):
      '条件均值 '+number(mean)+'，条件标准差 '+number(sigma));
    schedule();
  }
  function updateLattice(rebuild=false){
    const {n,family}=state;
    const rows=levels(n),limit=rows[Math.floor(n/2)].length;
    if(rebuild){
      const buttons=[...lattice(n)].map(([mask,[x,y]])=>{
        const b=document.createElement('button');b.type='button';b.dataset.mask=String(mask);
        b.style.left=(x/6.4)+'%';b.style.top=(y/6.4)+'%';
        const title=members(mask,n).join(', ')||(en?'empty set':'空集');
        b.setAttribute('aria-label',(en?'Set ':'集合 ')+title);
        return b;
      });
      nodes.replaceChildren(...buttons);
    }
    for(const b of nodes.querySelectorAll<HTMLButtonElement>('[data-mask]')){
      const mask=Number(b.dataset.mask);
      b.setAttribute('aria-pressed',String(family.includes(mask)));
      b.dataset.comparable=String(family.some(member=>comparable(member,mask)));
    }
    for(const b of panel.querySelectorAll<HTMLButtonElement>('[data-dimension]'))b.setAttribute('aria-pressed',String(Number(b.dataset.dimension)===n));
    find('size').textContent=String(family.length);
    find('limit').textContent=String(limit);
    find('choose').textContent='C('+n+', '+Math.floor(n/2)+')';
    const text=family.map(a=>a===0?'∅':'{'+members(a,n).join(', ')+'}').join('   ');
    message.textContent=text||(en?'No sets selected':'未选择集合');
    canvas.setAttribute('aria-label',en?'Inclusion lattice, '+family.length+' selected':'集合包含关系，已选 '+family.length+' 个集合');
    schedule();
  }
  function choose(view:Experiment|'tiles'|'moon',manual=false) {
    const page=view==='moon'?'tiles':view;
    atBox=page==='tiles';
    find('plate').hidden=atBox;
    tray.show(atBox,view==='moon');
    normal.hidden=page!=='normal';sperner.hidden=nodes.hidden=page!=='sperner';
    for(const tab of panel.querySelectorAll<HTMLElement>('[data-experiment]'))tab.setAttribute('aria-pressed',String(tab.dataset.experiment===page));
    if(page==='tiles'){save();return;}
    if(manual)dirty=true;
    state.page=page;
    canvas.style.touchAction=page==='normal'?'pan-y':'auto';
    if(page==='normal')updateNormal(true);else updateLattice(true);
  }
  panel.addEventListener('click',e=>{
    if(!(e.target instanceof Element))return;
    const b=e.target.closest('button');if(!b)return;
    const {experiment,mask,dimension,labAction}=b.dataset;
    if(experiment==='normal'||experiment==='sperner'||experiment==='tiles'){choose(experiment,true);return;}
    if(atBox)return;
    if(labAction==='redraw'){
      state.seed=(state.seed+1)>>>0;dirty=true;data=standardPairs(state.seed);updateNormal(true);return;
    }
    if(state.page!=='sperner')return;
    if(dimension){state.n=+dimension;state.family=[];}
    else if(mask!=null)state.family=exchange(state.family,+mask);
    else if(labAction==='middle')state.family=levels(state.n)[Math.floor(state.n/2)];
    else if(labAction==='clear')state.family=[];
    else return;
    dirty=true;updateLattice(!!dimension);
  },{signal});
  axis.addEventListener('input',()=>{dirty=true;state.rho=Number(axis.value);updateNormal(true);},{signal});
  probe.addEventListener('input',()=>{dirty=true;state.probe=Number(probe.value);updateNormal();},{signal});
  function sample(e:PointerEvent){
    const bounds=canvas.getBoundingClientRect();
    state.probe=Math.min(2.6,Math.max(-2.6,Math.round(100*(8*(e.clientX-bounds.left)/bounds.width-4))/100));
    dirty=true;updateNormal();
  }
  canvas.addEventListener('pointerdown',e=>{
    if(state.page!=='normal')return;
    canvas.setPointerCapture(e.pointerId);sample(e);
  },{signal});
  canvas.addEventListener('pointermove',event=>{if(canvas.hasPointerCapture(event.pointerId))sample(event);},{signal});
  window.addEventListener('pagehide',save,{signal});
  signal.addEventListener('abort',()=>{cancelAnimationFrame(frame);resize.disconnect();},{once:true});
  return {
    setActive(on:boolean,focus?:string){
      active=on;
      if(!on){tray.show(false);save();return;}
      choose(focus==='tiles'||focus==='moon'||focus==='normal'||focus==='sperner'?focus:state.page);
    },
    current:()=>atBox?(tray.lifted?'moon':'tiles'):state.page,
    save,
  };
}
