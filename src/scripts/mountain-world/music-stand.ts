import type { UprightRoll } from './roll-desk';

/** Six leaves of the same Mutopia edition as the pages on the upright.
 * Keep a page (not a spread) so rotating a device never loses the place. */
export function createMusicStand(room:HTMLElement,keyRoom:HTMLElement,base:string,en:boolean,
  signal:AbortSignal,desk:UprightRoll,changed:()=>void) {
  const get=<T extends HTMLElement=HTMLButtonElement>(name:string)=>room.querySelector<T>('[data-stand-'+name+']')!;
  const shelf=get<HTMLElement>('desk'),leaves=get<HTMLElement>('leaves');
  const pages=Array.from(room.querySelectorAll<HTMLButtonElement>('[data-stand-page]'));
  const back=get('prev'),next=get('next'),zoom=get('zoom'),counter=get<HTMLOutputElement>('number');
  const preview=Array.from(keyRoom.querySelectorAll<HTMLImageElement>('[data-music-sheet]'));
  const t=(zh:string,english:string)=>en?english:zh;
  const key='cloud-court:chopin-op10-12', total=6;
  let page=1,count=1,first=1,reading=false,expanded=false;
  const facing=(n:number)=>n-(n-1)%2;
  const pageNumber=(n:number)=>Number.isInteger(n)&&n>0&&n<=total?n:1;
  try{page=pageNumber(Number(sessionStorage.getItem(key)));}catch{}
  desk.sheet=page;

  function display(animate=0){
    if(!reading||!shelf.clientWidth)return;
    const w=shelf.clientWidth,h=shelf.clientHeight;
    // A short landscape phone cannot fit an entire A4 leaf at a useful
    // size. Give one staff the width of the reading area and scroll down.
    const short=h<428&&w/h>1.36;
    count=!expanded&&!short&&w>=745&&w/h>1.14?2:1;
    first=count===2?facing(page):page;
    room.dataset.zoomed=String(expanded);
    room.dataset.spread=String(count===2);
    const width=expanded?Math.max(806,Math.min(1365,w-36)):
      short?Math.min(675,w-22):
      Math.max(80,Math.floor(Math.min((w-18)/count,(h-13)*1365/1930)));
    leaves.style.setProperty('--sheet',width+'px');
    for(const [i,button] of pages.entries()){
      const n=first+i;
      button.hidden=i>=count;
      if(button.hidden)continue;
      const img=button.querySelector('img')!,src=base+'/world/music/etude-'+n+'.webp';
      if(img.getAttribute('src')!==src)img.src=src;
      img.alt=t('肖邦《革命练习曲》第 '+n+' 页','Chopin, Revolutionary Étude, page '+n);
      button.setAttribute('aria-pressed',String(expanded));
      button.setAttribute('aria-label',img.alt+' · '+(expanded?t('还原','Fit'):t('放大','Enlarge')));
    }
    counter.textContent=(count===2?first+' – '+(first+1):String(page))+' / '+total;
    back.disabled=first===1;next.disabled=first+count>total;
    zoom.textContent=expanded?t('还原','Fit'):t('放大','Zoom');
    zoom.setAttribute('aria-pressed',String(expanded));
    if(animate&&!expanded&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      const sheet=pages[animate>0?count-1:0];
      sheet.animate([
        {transform:'perspective(1600px) rotateY('+animate*14+'deg)',filter:'brightness(.86)'},
        {transform:'perspective(1600px) rotateY(0)',filter:'brightness(1)'}
      ],{duration:235,easing:'cubic-bezier(.14,.7,.19,1)'});
    }
  }
  function settle(){
    desk.sheet=page;
    try{sessionStorage.setItem(key,String(page));}catch{}
  }
  function turn(sign:number){
    const at=first+sign*count;
    if(at<1||at>total)return;
    page=at;settle();display(sign);
    shelf.scrollTo({left:0,top:0,behavior:'instant'});
    changed();
  }
  function enlarge(i=0,x=0,y=0){
    if(!expanded){
      page=first+i;settle();changed();
    }
    expanded=!expanded;display();
    const left=Math.max(0,leaves.offsetWidth*x-shelf.clientWidth/2);
    const top=Math.max(0,leaves.offsetHeight*y-shelf.clientHeight/2);
    shelf.scrollTo({left,top,behavior:'instant'});
  }
  const shrink=()=>{if(!expanded)return false;enlarge();return true;};
  back.addEventListener('click',()=>turn(-1),{signal});
  next.addEventListener('click',()=>turn(1),{signal});
  zoom.addEventListener('click',()=>enlarge(page-first),{signal});
  let touchX=0,touchY=0,swiped=false;
  shelf.addEventListener('touchstart',event=>{
    if(event.touches.length!==1){touchX=NaN;return;}
    const p=event.touches[0];touchX=p.clientX;touchY=p.clientY;swiped=false;
  },{signal,passive:true});
  shelf.addEventListener('touchend',event=>{
    if(expanded||event.touches.length||!event.changedTouches.length)return;
    const p=event.changedTouches[0],dx=p.clientX-touchX,dy=p.clientY-touchY;
    if(Math.abs(dx)>58&&Math.abs(dx)>1.6*Math.abs(dy)){turn(dx<0?1:-1);swiped=true;}
  },{signal,passive:true});
  pages.forEach((button,i)=>button.addEventListener('click',e=>{
    if(swiped&&e.detail){swiped=false;return;}
    const rect=button.getBoundingClientRect(),byKey=!e.detail;
    enlarge(i,byKey?0:(e.clientX-rect.left)/rect.width,byKey?0:(e.clientY-rect.top)/rect.height);
    if(button.hidden)pages[0].focus({preventScroll:true});
  },{signal}));
  const resize=new ResizeObserver(()=>display());
  resize.observe(shelf);
  signal.addEventListener('abort',()=>resize.disconnect(),{once:true});
  return {
    get page(){return page;},
    shrink,
    key(event:KeyboardEvent){
      if(event.ctrlKey||event.metaKey||event.altKey)return false;
      if(event.key==='Escape')return shrink();
      if(event.key==='ArrowRight'||event.key==='ArrowLeft'){
        turn(event.key==='ArrowRight'?1:-1);return true;
      }
      return false;
    },
    setView(view:string,focus?:string){
      reading=view==='score';expanded=false;
      if(view==='piano'&&focus!=='dream'){
        for(const [i,img] of preview.entries()){
          const src=base+'/world/music/chopin-'+(facing(page)+i)+'.webp';
          if(img.getAttribute('src')!==src)img.src=src;
        }
      }
      if(!reading)return;
      if(focus){page=pageNumber(Number(focus));settle();}
      display();shelf.scrollTop=shelf.scrollLeft=0;
    },
  };
}
