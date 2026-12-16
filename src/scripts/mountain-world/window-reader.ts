import * as THREE from 'three';
import { panelTexture } from './joinery';
import { makeWindowBook, westWindow } from './window-book';
import type { Furnishings, Interaction, WorldUI } from './types';

const place=westWindow;
const V=THREE.Vector3;
const essay='随笔/读诗小记';
const restPitch=-.914;
const bookPitch=-1.291;
type Leaf={id:string;title:string;href:string;quote:string};
const field=()=>panelTexture(72,48,ctx=>{ctx.fillStyle='#efe2be';ctx.fillRect(0,0,72,48)});

/** Always count civil days. A time-zone change at midnight or a 23-hour
 * day must not turn the page twice. There is no server or visitor ID. */
export function windowDay(when:Date,count:number) {
  if(count<2)return 0;
  const day=Date.UTC(when.getFullYear(),when.getMonth(),when.getDate())/86_400_000;
  return ((day%count)+count)%count;
}

export function putWestWindow(root:HTMLElement,furniture:Furnishings,ui:WorldUI,base:string,en:boolean,
  signal:AbortSignal,focus:(on:boolean)=>void,sound:()=>void){
  const t=(zh:string,english:string)=>en?english:zh;
  const texts=Array.from(root.querySelectorAll<HTMLAnchorElement>('[data-world-article]'));
  const reading=texts.find(row=>row.dataset.postId===essay);
  const leaves:Leaf[]=texts.filter(row=>row.dataset.windowLeaf).map(row=>({
    id:row.dataset.postId!,title:row.textContent?.trim()??'',href:row.dataset.windowLeaf!,quote:row.dataset.windowVerse!,
  })).reverse();
  const count=leaves.length;
  const atlas=field(),top=field(),under=field();
  const model=makeWindowBook(atlas,top,under);
  const {body,binding,sheet,down}=model;
  const sit:Interaction={
    kind:'bench',id:'pillow',meshes:[body],radius:2.48,
    position:new V(place.x,place.y+.023,place.z+place.desk),
    approach:new V(place.approach.x,place.y-.48,place.approach.z),
    sitPosition:new V(place.x,place.y,place.z+place.seat),sitYaw:0,sitPitch:restPitch,
    label:'在西窗读诗',labelEn:'Read by the west window',
  };
  if(count) {
    furniture.root.add(body);
    furniture.interactions.push(sit);
  }
  let seated=false,close=false,book=false,ready=false,disposed=false;
  let index=windowDay(new Date(),count),target=index;
  let open=0,opening=0;
  let request=0,motion=0,direction=1,pending:CanvasImageSource|null=null;
  const ray=new THREE.Raycaster();
  const page=new THREE.Vector2();
  const imageFor=(surface:THREE.CanvasTexture,image:CanvasImageSource,w:number,h:number)=>{
    let canvas=surface.image as HTMLCanvasElement;
    if(canvas.width!==w||canvas.height!==h){
      surface.dispose();
      canvas=document.createElement('canvas');
      canvas.width=w;canvas.height=h;
      surface.image=canvas;
    }
    const context=canvas.getContext('2d');
    if(!context)return;
    context.imageSmoothingQuality='high';
    context.drawImage(image,0,0,w,h);
    surface.needsUpdate=true;
  };
  function pageImage(surface:THREE.CanvasTexture,image:CanvasImageSource){
    imageFor(surface,image,1440,960);
  }
  function load(src:string,done:(img:HTMLImageElement)=>void,fallback?:()=>void){
    const img=new Image();
    img.decoding='async';
    img.onload=()=>{if(!disposed&&!signal.aborted)done(img)};
    img.onerror=()=>{if(!disposed&&!signal.aborted)fallback?.()};
    img.src=src;
  }
  function fallback(leaf:Leaf) {
    // A stalled or unavailable print should never bar access to its text.
    const canvas=document.createElement('canvas');canvas.width=1440;canvas.height=960;
    const c=canvas.getContext('2d')!;
    c.fillStyle='#f6efd9';c.fillRect(0,0,1440,960);
    c.fillStyle='#263631';c.textAlign='center';c.font='58px "Courtyard Entry",Georgia,serif';
    c.fillText(leaf.title,720,480,1300);
    return canvas;
  }

  // Only this bench uses a narrow strip of reading controls. All actions
  // also work directly on the geometries and with the keyboard.
  const controls=document.createElement('div');
  controls.className='mw-west';controls.hidden=true;
  controls.setAttribute('role','group');
  controls.setAttribute('aria-label',t('西窗枕书','Reading by the west window'));
  function button(kind:string,label:string,key:string,run:()=>void){
    const el=document.createElement('button');
    el.type='button';el.dataset.leafAction=kind;
    el.title=label+' · '+key;el.setAttribute('aria-label',label);el.setAttribute('aria-keyshortcuts',key);
    el.addEventListener('click',run,{signal});
    controls.append(el);
    return el;
  }
  const switcher=button('book',t('翻开诗经','Open the Book of Songs'),'B',toggleBook);
  const previous=button('previous',t('前一笺','Previous leaf'),'ArrowLeft',()=>advance(-1));
  previous.textContent='‹';
  const title=button('read',t('读原文','Read the original'),'Enter',read);
  const next=button('next',t('后一笺','Next leaf'),'ArrowRight',()=>advance(1));
  next.textContent='›';
  previous.hidden=next.hidden=count<2;
  const live=document.createElement('span');
  live.className='mw-sr-only';live.setAttribute('aria-live','polite');live.setAttribute('aria-atomic','true');
  controls.append(live);root.append(controls);
  function describe(){
    if(!count)return;
    const leaf=leaves[index];
    const article=book&&reading?reading.textContent!.trim():leaf.title;
    let brief=article;
    if(en&&article.includes('Riverside Immortal'))brief='Riverside Immortal';
    if(en&&book&&reading)brief='On reading poetry';
    title.textContent=brief+' ↗';
    title.setAttribute('aria-label',t('读原文','Read')+' · '+article);
    title.title=article+' · Enter';
    const label=book?t('回到诗笺','Return to the leaves'):t('翻开诗经','Open the Book of Songs');
    switcher.textContent=book?t('诗笺','Leaf'):t('诗经','Book');
    switcher.title=label+' · B';switcher.setAttribute('aria-label',label);
    live.textContent=book?t('诗经 · 周南 · 芣苢　采采芣苢，薄言采之。','Book of Songs · Plantain. Gathering plantain, gathering plantain, let us pick it.') :article+'　'+leaf.quote;
    controls.dataset.reading=book?'book':leaf.id;
  }
  function read(){
    if(count)ui.openPost(book&&reading?essay:leaves[index].id);
  }
  function spread(){
    opening=book||leaves[index]?.href.endsWith('/plantain.webp')||leaves[index]?.href.endsWith('/plantain-en.webp')?1:0;
  }
  function lookAt(volume:boolean){
    const changed=book!==volume;
    book=volume;
    spread();describe();
    if(changed)sound();
    focus(true);
  }
  function toggleBook(){lookAt(!book)}
  function finish(){
    if(!pending)return;
    pageImage(top,pending);
    pending=null;motion=0;index=target;model.lift(0,1);spread();describe();
  }
  function advance(delta:number){
    if(!seated||count<2)return;
    finish();
    target=(target+delta+count)%count;
    const leaf=leaves[target],sequence=++request;
    // Fulfil only the last request. Fast successive presses must never
    // leave the image one page behind the link or the audible text.
    function develop(image:CanvasImageSource){
      if(request!==sequence)return;
      if(!seated){
        pageImage(top,image);index=target;spread();return;
      }
      if(book)lookAt(false);else sound();
      pageImage(under,image);pending=image;direction=delta;
    }
    load(leaf.href,develop,()=>develop(fallback(leaf)));
  }
  function expose(){
    ready=true;
    load(base+'/world/west/rest.webp',img=>imageFor(atlas,img,1536,1536));
    const current=leaves[index],n=request;
    function show(image:CanvasImageSource){if(n===request)pageImage(top,image)}
    load(current.href,show,()=>show(fallback(current)));
    spread();open=opening;model.turn(open);
  }
  return {
    sit(){
      seated=true;
      root.dataset.west='true';controls.hidden=false;
      if(!ready)expose();
      describe();
    },
    leave(){
      seated=false;close=false;book=false;
      controls.hidden=true;delete root.dataset.west;
      finish();spread();
    },
    type(event:KeyboardEvent){
      if(event.code==='Enter'&&event.target instanceof HTMLButtonElement)return false;
      if(!['ArrowLeft','ArrowRight','KeyB','Enter','NumpadEnter'].includes(event.code))return false;
      if(!event.repeat){
        if(event.code==='ArrowLeft'||event.code==='ArrowRight')advance(event.code==='ArrowLeft'?-1:1);
        else if(event.code==='KeyB')toggleBook();
        else read();
      }
      return true;
    },
    tap(camera:THREE.Camera,x:number,y:number){
      camera.updateMatrixWorld();body.updateWorldMatrix(true,true);
      ray.setFromCamera(page.set(x,y),camera);
      const hit=ray.intersectObjects([binding,sheet,down],true)[0];
      if(!hit){if(close)focus(false);return}
      const other=hit.object!==sheet&&hit.object!==down;
      if(other===book&&close)read();
      else lookAt(other);
    },
    // A close reading shifts the seated eye by at most the width of one
    // palm to either side. The same perspective camera remains in the room.
    eye(){
      if(!close)return;
      return {x:place.x+(book?place.spine:place.cards),y:place.y+.625,z:place.z+place.desk+.169};
    },
    view(on:boolean){
      close=on;
      return {yaw:0,pitch:on?bookPitch:restPitch};
    },
    zoom(angle:number,aspect:number){
      const scale=2*Math.tan(angle*Math.PI/360);
      if(!close)return Math.max(.78,Math.min(1.82,scale*aspect*.93/.715));
      const span=book?.305:.30;
      return scale*.622/span*Math.min(Math.max(.27,aspect*.939),book?.87:1.015);
    },
    update(camera:THREE.Vector3,dt:number,still:boolean){
      if(!count)return;
      const dx=camera.x-place.x,dz=camera.z-place.z;
      body.visible=dx*dx+dz*dz<169;
      if(!body.visible)return;
      if(!ready)expose();
      if(pending){
        motion=still?1:Math.min(1,motion+dt/.415);
        if(motion>=1)finish();
        else model.lift(Math.sin(motion*Math.PI)**1.5,direction);
      }
      if(open!==opening){
        open=still?opening:THREE.MathUtils.clamp(open+(opening?1:-1)*dt/.568,0,1);
        model.turn(open*open*(3-2*open));
      }
    },
    dispose(){
      disposed=true;controls.remove();model.dispose();atlas.dispose();top.dispose();under.dispose();
    },
  };
}
