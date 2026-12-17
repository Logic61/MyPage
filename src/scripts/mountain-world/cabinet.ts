import { recordings, watch } from '../../data/recordings';
import { createKeyboard } from './piano';
import { walkFromPage } from './walk-history';
import { createMusicStand } from './music-stand';
import { mountExperiments } from './experiments';
import type { Study } from './cabinet-maths';
import type { CabinetAction } from './piano-case';

interface Trip {
  title:string; date:string; key:string; quote:string; id:string; href:string; original:boolean;
  shots:{src:string;thumb:string;alt:string;width:number;height:number;poolLine?:string}[];
}
interface CabinetActions {
  signal:AbortSignal;
  change:(opened:boolean)=>void;
  openPost?:(id:string,anchor?:string)=>void;
  inscribe?:(state:Study)=>void;
  onEcho?:(active:boolean)=>void;
  project?:(print:import('./print-cabinet').TravelPrint,image:HTMLImageElement)=>void;
  projectFilm?:(filmId:string)=>void;
  frame?:(aperture:HTMLElement|null)=>boolean;
  toPond?:()=>void;
  toKeyboard?:()=>void;
  toTray?:()=>void;
}
const pages=['projector','album','piano','score','study','letters'] as const;
type Page=typeof pages[number];
function leaf(value?:string):Page|null {return pages.find(page=>page===value)??null;}
const serial=(n:number)=>String(n+1).padStart(2,'0');
const etude=recordings.find(f=>f.id==='BV1aHNB6gEMG')!;
const decode=(value:string)=>{try{return decodeURIComponent(value)}catch{return value}};

export function createCabinet(panel:HTMLElement,actions:CabinetActions) {
  const {signal}=actions, en=panel.dataset.language==='en', base=panel.dataset.base??'';
  const modal=panel instanceof HTMLDialogElement?panel:undefined;
  const t=(zh:string,english:string)=>en?english:zh;
  const one=<T extends HTMLElement>(selector:string)=>panel.querySelector<T>(selector)!;
  const all=<T extends HTMLElement>(selector:string)=>Array.from(panel.querySelectorAll<T>(selector));
  const trips:Trip[]=JSON.parse(one('[data-travel-data]').textContent||'[]');
  const leaves=all('[data-leaf]'),tabs=all('.cabinet-rail [data-turn]');
  const scroll=one('.cabinet-body'),entry=one('[data-shut]');
  const screen=one<HTMLButtonElement>('[data-screen]'),picture=one('[data-film-picture]');
  const photo=one<HTMLImageElement>('[data-photo]'),strip=one('[data-contact]'), expand=one<HTMLButtonElement>('[data-photo-expand]');
  const tripRead=one<HTMLAnchorElement>('[data-trip-read]');
  const slide=one<HTMLButtonElement>('[data-show-slide]');
  const flip=one<HTMLButtonElement>('[data-turn-print]');
  let reverse=false;
  const auto=one<HTMLButtonElement>('[data-reel-auto]'),size=one<HTMLButtonElement>('[data-reel-size]');
  const error=one('[data-reel-error]'),sourceLink=one<HTMLAnchorElement>('[data-reel-source]');
  let advancing=false, timer=0, mountedInRoom=false;
  photo.addEventListener('load',()=>{
    slide.disabled=!reverse&&!photo.naturalWidth;
    if(panel.dataset.showing==='slides'&&photo.naturalWidth)paintSlide();
  },{signal});
  photo.addEventListener('error',()=>{
    slide.disabled=!reverse;
    if(panel.dataset.showing==='slides'){
      run(false);error.hidden=false;
      error.textContent=t('未能载入，可换一张','Unable to load. Try another slide.');
    }
  },{signal});
  const keyRoom=one('[data-leaf=piano]');
  const keyboard=createKeyboard(keyRoom,base,en,signal,actions.onEcho);
  const stand=createMusicStand(one('[data-leaf=score]'),keyRoom,base,en,signal,keyboard.upright,()=>address());
  const lab=mountExperiments(one('[data-leaf=study]'),en,signal,actions.inscribe,()=>address());
  let film:typeof recordings[number]=recordings[0];
  let trip=trips.at(-1),index=0,page:Page='projector', enlarged=false, handoff=false;
  let active=false,source:HTMLElement|null=null,libraryScroll=0;
  const albumKey='cloud-court:photographs';
  try{
    const bookmark=JSON.parse(localStorage.getItem(albumKey)||'{}');
    const marked=trips.find(it=>it.key===bookmark.key);
    if(marked&&marked.shots[bookmark.index]){trip=marked;index=bookmark.index;}
  }catch{}

  function urlTail(){
    if(page==='piano'&&keyboard.page)return 'piano/'+keyboard.page;
    if(page==='score')return 'score/'+stand.page;
    if(page==='study')return 'study/'+lab.current();
    if(page==='projector')return 'projector/'+film.id;
    if(page==='album'&&trip)return 'album/'+encodeURIComponent(trip.key)+'/'+index+(reverse?'/light':'');
    return page;
  }
  function address(push=false) {
    const hash='#cabinet/'+urlTail();
    if(hash===location.hash)return;
    try{
      if(push)history.pushState({...history.state,courtCabinet:true},'',hash);
      else history.replaceState(history.state,'',hash);
    }catch{ /* the collection also works in private previews */ }
  }
  // The Bilibili player owns its own pause/seek/volume controls. Only
  // locally hosted stills get a timer; changing size never reloads a film.
  function frame(){
    const target=page==='album'?expand:picture;
    const inRoom=actions.frame?.(panel.hasAttribute('data-wide')?null:target);
    panel.toggleAttribute('data-silk',!!inRoom);
    if(inRoom)mountedInRoom=true;
  }
  function wide(value:boolean){
    panel.toggleAttribute('data-wide',value);
    size.setAttribute('aria-pressed',String(value));
    size.querySelector('span')!.textContent=value?t('还原','Restore'):t('放大','Enlarge');
    size.setAttribute('aria-label',size.textContent!.trim());
    expand.setAttribute('aria-label',size.textContent!.trim());
    frame();
  }
  function schedule(){
    clearTimeout(timer);
    if(advancing&&!document.hidden&&photo.complete&&photo.naturalWidth)
      timer=window.setTimeout(()=>step(1),5500);
  }
  function run(on:boolean){
    advancing=on;
    auto.setAttribute('aria-pressed',String(on));
    auto.querySelector('span')!.textContent=on?t('暂停','Pause'):t('自动放映','Slideshow');
    schedule();
  }
  function caption(){
    const slides=page==='album', n=slides?index:recordings.indexOf(film);
    const count=slides?trip!.shots.length:recordings.length;
    one('[data-reel-no]').textContent=serial(n)+' / '+serial(count-1);
    one('[data-reel-title]').textContent=slides?trip!.title:(en?film.en:film.title);
    sourceLink.href=watch(film.id);
  }
  function showReel(slides:boolean){
    panel.dataset.showing=slides?'slides':'film';
    one('[data-reel-back]').textContent=slides?t('相册','Album'):t('片单','Films');
    one('[data-reel-step="-1"]').setAttribute('aria-label',slides?t('上一张','Previous slide'):t('上一段','Previous film'));
    one('[data-reel-step="1"]').setAttribute('aria-label',slides?t('下一张','Next slide'):t('下一段','Next film'));
    caption();run(false);wide(false);
    scroll.scrollTop=0;
    (slides?auto:one('[data-film-stop]')).focus({preventScroll:true});
  }
  function paintSlide(){
    if(!trip||reverse)return;
    const {key,title,date,shots}=trip;
    error.hidden=true;
    if(mountedInRoom)actions.project?.({key,title,date,index,src:shots[index].src},photo);
    caption();schedule();
  }
  function showSlides(focus?:string){
    if(focus)open('album',focus);
    if(!trip||reverse)return;
    showReel(true);
    if(photo.complete&&photo.naturalWidth)paintSlide();
  }
  function stopReel(refocus=false) {
    if(!panel.dataset.showing)return;
    run(false);mountedInRoom=false;
    picture.replaceChildren();
    picture.hidden=true;screen.hidden=false;
    delete panel.dataset.showing;delete panel.dataset.silk;delete panel.dataset.wide;
    actions.frame?.(null);
    error.hidden=true;
    expand.setAttribute('aria-label',t('看大图','View full image'));
    if(refocus)(page==='album'?expand:screen).focus({preventScroll:true});
  }
  function showFilm(id?:string){
    film=recordings.find(f=>f.id===id)??film;
    const title=en?film.en:film.title;
    for(const row of all('[data-film]')){
      if(row.dataset.film===film.id)row.setAttribute('aria-current','true');
      else row.removeAttribute('aria-current');
    }
    const num=recordings.indexOf(film);
    one('[data-film-name]').textContent=title;
    one('[data-film-index]').textContent='Nº '+serial(num)+'   /   '+film.duration;
    one<HTMLAnchorElement>('[data-film-link]').href=watch(film.id);
    screen.setAttribute('aria-label',t('播放','Play')+' · '+title);
    const piano=film.kind==='piano';
    const poster=piano?(num%2?'piano':'daylight'):'magic-lantern';
    screen.style.setProperty('--poster','url("'+base+'/world/music/'+poster+'.webp")');
    one('[data-related-project]').hidden=piano;
    one('[data-related-score]').hidden=film.id!==etude.id;
    for(const el of all('[data-related-keys],[data-related-writing]'))el.hidden=!piano;
  }
  function play(){
    if(!active||page!=='projector')return;
    const frame=document.createElement('iframe');
    frame.title=en?film.en:film.title;
    frame.allowFullscreen=true;
    frame.allow='autoplay; fullscreen; picture-in-picture; encrypted-media';
    frame.referrerPolicy='strict-origin';
    frame.src='https://player.bilibili.com/player.html?bvid='+film.id+'&autoplay=1&danmaku=0&high_quality=1';
    picture.replaceChildren(frame);
    picture.hidden=false;screen.hidden=true;
    if(panel.dataset.showing)caption();else showReel(false);
  }
  function advance(by:number){
    if(page==='album'){step(by);return;}
    const next=(recordings.indexOf(film)+by+recordings.length)%recordings.length;
    showFilm(recordings[next].id);address();play();
  }
  function escape(){
    if(!panel.dataset.showing)return false;
    if(panel.hasAttribute('data-wide'))wide(false);else stopReel(true);
    return true;
  }
  function playFilm(id?:string){
    open('projector',id);
    play();
  }
  function zoom(wide:boolean){
    enlarged=wide;panel.classList.toggle('photo-enlarged',wide);
    expand.setAttribute('aria-label',wide?t('收起大图','Close large image'):t('看大图','View full image'));
    if(modal)modal.setAttribute('aria-label',wide?t('查看相片','View photograph'):t('留云阁藏','Cloudrest collection'));
  }
  function contact(item:Trip) {
    strip.replaceChildren(...item.shots.map((shot,i)=>{
      const b=document.createElement('button'),img=new Image();
      img.decoding='async';img.loading='lazy';img.src=shot.thumb;img.alt='';
      b.setAttribute('aria-label',serial(i)+' · '+shot.alt);
      b.type='button';b.dataset.photoAt=String(i);b.append(img);
      return b;
    }));
    strip.dataset.key=item.key;
  }
  function display(item:Trip|undefined,pick:number,back=false){
    if(!item)return;
    trip=item;
    index=Number.isInteger(pick)&&item.shots[pick]?pick:0;
    if(strip.dataset.key!==item.key){
      contact(item);
      one('.road-notes').scrollTop=0;
    }
    const image=item.shots[index];
    expand.style.setProperty('--print-ratio',image.width+' / '+image.height);
    reverse=!!(back&&image.poolLine);
    flip.hidden=!image.poolLine;
    flip.setAttribute('aria-pressed',String(reverse));
    flip.textContent=reverse?t('翻回原片','See the photo'):t('16:37 · 看背面','16:37 · Turn over');
    photo.alt=reverse?t('留云阁庭中，斜阳穿过林梢，照在雾里的荷花上。','Sun through the branches over flowering lotuses at Cloudrest.'):image.alt;
    photo.src=reverse?base+'/world/garden-hour.webp':image.src;
    slide.disabled=!reverse&&(!photo.complete||!photo.naturalWidth);
    slide.toggleAttribute('data-visit',reverse);
    const walk=panel.querySelector<HTMLElement>('[data-pond-walk]');
    if(walk)walk.hidden=!reverse;
    const onCover=panel.closest('[data-state=poster]')!==null;
    const excursion=onCover?t('走进云庭，去荷池','Enter the 3D court at 16:37'):t('借这束光，去荷池','Walk to the pond at 16:37');
    slide.textContent=(reverse?excursion:t('去轩里映这张','Project this photo'))+' →';
    photo.width=reverse?1680:image.width;photo.height=reverse?1260:image.height;
    one('[data-photo-alt]').hidden=!!image.poolLine;
    one('[data-photo-alt]').textContent=image.alt;
    one('[data-photo-count]').textContent=serial(index)+' / '+item.shots.length;
    one('[data-trip-title]').textContent=reverse?t('留云阁 · 荷池','Cloudrest · Lotus Pond'):item.title;
    one('[data-trip-date]').textContent=reverse?'16:37':item.date;
    const quote=one('[data-trip-quote]');
    quote.textContent=image.poolLine??item.quote;quote.hidden=!quote.textContent;
    tripRead.href=item.href;
    tripRead.dataset.joinPost=item.id;
    tripRead.textContent=t('读这篇游记','Read the entry')+(item.original?' · 中文':'')+' →';
    for(const el of all('[data-trip]')){
      if(el.dataset.trip===item.key)el.setAttribute('aria-current','true');
      else el.removeAttribute('aria-current');
    }
    for(const b of all('[data-photo-at]')){
      if(Number(b.dataset.photoAt)===index){
        b.setAttribute('aria-current','true');
        if(!enlarged){
          const dx=b.getBoundingClientRect().left-strip.getBoundingClientRect().left;
          if(dx<0||dx+b.offsetWidth>strip.clientWidth)strip.scrollLeft+=dx-(strip.clientWidth-b.offsetWidth)/2;
        }
      }else b.removeAttribute('aria-current');
    }
    try{localStorage.setItem(albumKey,JSON.stringify({key:item.key,index}));}catch{}
  }
  function step(direction:number){
    if(!trip)return;
    // The button on the reverse and the thumbnails can disappear when
    // turning a leaf. Keep arrow keys working across those boundaries.
    const active=document.activeElement;
    const shifting=active===flip||active===slide||strip.contains(active);
    let next=trip, n=index+direction;
    if(n<0||n>=trip.shots.length){
      next=trips[(trips.indexOf(trip)+direction+trips.length)%trips.length];
      n=n<0?next.shots.length-1:0;
    }
    if(panel.dataset.showing)clearTimeout(timer);
    display(next,n);address();
    if(panel.dataset.showing)caption();
    if(shifting&&(!active?.isConnected||active===flip&&flip.hidden||active===slide)){
      one<HTMLButtonElement>('[data-step="'+direction+'"]').focus({preventScroll:true});
    }
  }
  function open(action:CabinetAction,focus?:string,historyEntry=false){
    if(page==='piano'&&keyRoom.dataset.keyboardView==='library')libraryScroll=scroll.scrollTop;
    const next=action==='etude'?'score':action;
    const opening=!!modal&&!modal.open;
    if(opening){
      source=document.activeElement instanceof HTMLElement?document.activeElement:null;
      actions.change(true);
      modal.showModal();entry.focus({preventScroll:true});
    }
    active=true;handoff=false;
    stopReel();zoom(false);
    page=next;panel.dataset.page=page;
    for(const content of leaves)content.hidden=content.dataset.leaf!==page;
    for(const link of tabs) {
      if(link.dataset.turn===(page==='score'?'piano':page))link.setAttribute('aria-current','page');
      else link.removeAttribute('aria-current');
    }
    scroll.scrollTop=0;
    if(page==='projector')showFilm(focus);
    if(page==='album'){
      const [key,pick,side]=(focus??'').split('/');
      const chosen=trips.find(d=>d.key===decode(key));
      display(chosen??trip,chosen?Number(pick):index,side==='light');
    }
    stand.setView(page,focus);
    keyboard.setActive(page==='piano',focus);
    if(page==='piano'&&keyRoom.dataset.keyboardView==='library')scroll.scrollTop=libraryScroll;
    if(page==='piano'&&focus==='paper')keyboard.showRoll();
    lab.setActive(page==='study',focus);
    if(!historyEntry)address(opening);
  }
  function fromAddress() {
    const match=location.hash.match(/^#cabinet\/([^/]+)(?:\/(.*))?$/);
    const which=leaf(match?.[1]);
    if(which)open(which,match?.[2],true);
    else if(modal?.open)modal.close();
    else if(!modal)open('projector',undefined,true);
  }
  function pause(){
    active=false;stopReel();keyboard.setActive(false);lab.setActive(false);zoom(false);
  }
  function close(){
    if(!modal)return;
    pause();modal.close();
  }
  modal?.addEventListener('close',()=>{
    if(modal.open)return;
    pause();
    if(!handoff&&location.hash.startsWith('#cabinet/')){
      if(history.state?.courtCabinet)history.back();
      else history.replaceState(history.state,'',location.pathname+location.search);
    }
    if(!handoff)source?.focus({preventScroll:true});
    actions.change(false);
  },{signal});
  function shortcut(event:MouseEvent){
    if(event.ctrlKey||event.metaKey||event.altKey||event.shiftKey||event.button!==0||!(event.target instanceof Element))return;
    const link=event.target.closest<HTMLElement>('[data-cabinet-link]');
    const p=leaf(link?.dataset.cabinetLink);
    if(p){event.preventDefault();open(p,link?.dataset.focus);}
  }
  if(modal)document.addEventListener('click',shortcut,{signal});
  panel.addEventListener('click',e=>{
    if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button!==0||!(e.target instanceof Element))return;
    const el=e.target.closest<HTMLElement>('button,a');
    if(!el){if(modal&&e.target===modal)close();return;}
    const {turn,focus,film:filmId,trip:key,photoAt,step:delta,joinPost}=el.dataset;
    if(el===flip&&trip&&trip.shots[index]?.poolLine){
      display(trip,index,!reverse);address();
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
        photo.animate([{opacity:.44,transform:'perspective(900px) rotateY('+(reverse?'-':'')+'9deg)'},{opacity:1,transform:'none'}],
          {duration:340,easing:'cubic-bezier(.18,.65,.28,1)'});
      }
      return;
    }
    const walk = el.hasAttribute('data-visit-keys') ? actions.toKeyboard :
      el.hasAttribute('data-visit-tray') ? actions.toTray : undefined;
    if(modal&&walk){
      e.preventDefault();
      handoff=true;
      walkFromPage();
      close();
      walk();
      return;
    }
    if(el.hasAttribute('data-reel-open')){showSlides();return;}
    if(el===slide&&modal&&actions.project&&trip&&!slide.disabled){
      if(!reverse&&actions.frame?.(expand)){showSlides();return;}
      // The plate is already decoded in the book. Hand it over in this same
      // gesture and return to the court, even if a manuscript led us here.
      const {key,title,date,shots}=trip;
      handoff=true;
      walkFromPage();
      close();
      if(reverse){actions.toPond?.();return;}
      actions.project({key,title,date,index,src:shots[index].src},photo);
      return;
    }
    if(el.hasAttribute('data-experiment')){address();return;}
    if(turn&&leaf(turn)){e.preventDefault();open(leaf(turn)!,focus);return;}
    if(joinPost&&modal&&actions.openPost&&!(en&&el.textContent?.includes('中文'))){
      e.preventDefault();handoff=true;close();
      actions.openPost(joinPost,el instanceof HTMLAnchorElement?el.hash:undefined);return;
    }
    if(el.hasAttribute('data-project-film')&&modal&&actions.projectFilm){
      e.preventDefault();
      const current=film.id;
      handoff=true;
      stopReel();
      walkFromPage();
      close();
      actions.projectFilm(current);
      return;
    }
    if(el.hasAttribute('data-shut'))close();
    else if(el===screen||el.hasAttribute('data-reel-retry'))play();
    else if(el.hasAttribute('data-film-stop'))stopReel(true);
    else if(el.hasAttribute('data-reel-close')){if(modal)close();else stopReel(true);}
    else if(el.hasAttribute('data-reel-step'))advance(Number(el.dataset.reelStep));
    else if(el===auto)run(!advancing);
    else if(el===size||(el===expand&&panel.dataset.showing))wide(!panel.hasAttribute('data-wide'));
    else if(filmId){
      e.preventDefault();showFilm(filmId);address();
      if(scroll.scrollTop>0)scroll.scrollTop=0;
    }
    else if(key){display(trips.find(j=>j.key===key),0);address();}
    else if(photoAt!==undefined){display(trip,Number(photoAt));address();}
    else if(delta)step(Number(delta));
    else if(el===expand)zoom(!enlarged);
  },{signal});
  let startX=0,startY=0;
  expand.addEventListener('touchstart',e=>{startX=e.touches[0].clientX;startY=e.touches[0].clientY;},{passive:true,signal});
  expand.addEventListener('touchend',e=>{
    const dx=e.changedTouches[0].clientX-startX,dy=e.changedTouches[0].clientY-startY;
    if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.3&&e.touches.length===0){e.preventDefault();step(dx<0?1:-1);}
  },{passive:false,signal});
  function press(e:KeyboardEvent){
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    e.stopPropagation();
    if(page==='score'&&stand.key(e)){e.preventDefault();return;}
    if(e.key==='Escape'&&enlarged){e.preventDefault();zoom(false);return;}
    if(panel.dataset.showing){
      if(e.key==='Escape')escape();
      else if(e.key==='ArrowRight'||e.key==='ArrowLeft'){if(!e.repeat)advance(e.key==='ArrowRight'?1:-1);}
      else if(e.code==='KeyZ'){if(!e.repeat)wide(!panel.hasAttribute('data-wide'));}
      else if(e.code==='Space'&&page==='album'&&!(e.target instanceof HTMLButtonElement))run(!advancing);
      else return;
      e.preventDefault();return;
    }
    if(page==='album'&&(e.key==='ArrowRight'||e.key==='ArrowLeft')){
      e.preventDefault();step(e.key==='ArrowRight'?1:-1);
    }
  }
  panel.addEventListener('keydown',press,{signal});
  if(!modal)document.addEventListener('keydown',event=>{
    if(document.activeElement===document.body&&(page==='album'||page==='score'))press(event);
  },{signal});
  panel.addEventListener('keyup',e=>e.stopPropagation(),{signal});
  modal?.addEventListener('cancel',e=>{
    if(page==='score'&&stand.shrink())e.preventDefault();
    else if(enlarged){e.preventDefault();zoom(false);}
    else if(escape())e.preventDefault();
  },{signal});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)keyboard.release();
    if(advancing)schedule();
  },{signal});
  window.addEventListener('pagehide',()=>{stopReel();keyboard.release();},{signal});
  window.addEventListener('hashchange',fromAddress,{signal});
  signal.addEventListener('abort',()=>{stopReel();modal?.close();},{once:true});
  if(!modal||location.hash.startsWith('#cabinet/'))fromAddress();
  return {open,showSlides,playFilm,isOpen:()=>!!modal?.open,upright:keyboard.upright};
}
