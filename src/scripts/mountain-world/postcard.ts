import { printedDate, strikePrint, type ViewLabel } from './postcard-print';

interface CameraOptions {
  base:string;
  en:boolean;
  signal:AbortSignal;
  expose:()=>HTMLCanvasElement;
  label:()=>ViewLabel;
  mount:(photo:HTMLImageElement)=>void;
  opened:(taking:boolean)=>void;
  closed:()=>void;
  failed:()=>void;
}

// A single, visitor-selected impression. A link or a query parameter can
// never provide a URL for the image loader or write a photograph to storage.
export function localPrint(raw:string|null) {
  return raw && raw.length<2_500_000 && /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(raw) ? raw : '';
}

export function bindPostcard(root:HTMLElement,o:CameraOptions) {
  const {signal,en}=o;
  const t=(zh:string,english:string)=>en?english:zh;
  const key='cloud-court:print:'+o.base;
  const original=o.base+'/world/return-print.webp';
  const box=root.querySelector<HTMLDialogElement>('[data-impression]')!;
  const select=<T extends HTMLElement=HTMLElement>(name:string)=>box.querySelector<T>('[data-impression-'+name+']')!;
  const preview=select<HTMLImageElement>('view');
  const title=box.querySelector('h2')!,caption=select('caption');
  const sign=select<HTMLInputElement>('title'),close=select<HTMLButtonElement>('close');
  const pin=select<HTMLButtonElement>('keep'),save=select<HTMLAnchorElement>('download');
  const restore=root.querySelector<HTMLButtonElement>('[data-impression-frame]')!;
  let last='', current='', mounted='', negative:HTMLCanvasElement|undefined, info:ViewLabel|undefined;
  let confirming=false, revision=0;
  function refresh(){
    try{last=localPrint(localStorage.getItem(key));}catch{last='';}
    restore.hidden=!last;
    const src=last||original;
    if(mounted===src)return;
    const image=new Image(),version=++revision;
    image.decoding='async';
    image.onload=()=>{
      if(!signal.aborted&&version===revision){mounted=src;o.mount(image);}
    };
    image.onerror=()=>{
      if(!signal.aborted&&version===revision&&image.src!==new URL(original,location.href).href){
        last='';restore.hidden=true;image.src=original;
      }
    };
    image.src=src;
  }
  refresh();
  window.addEventListener('storage',e=>{if(e.key===key||e.key===null){refresh();if(box.open)describe();}},{signal});

  function describe(){
    confirming=false;
    const draft=!!negative, framed=draft&&!!last&&last===current;
    title.textContent=draft?t('留一张山色','A view to keep'):t('照影轩 · 相框','The picture frame');
    sign.hidden=!draft;
    pin.hidden=!draft&&!last||framed;
    save.hidden=!current;
    if(!draft) {
      current=last;
      preview.src=last||original;
      preview.alt=last?t('这台设备留在照影轩的相片','Photograph kept on this device'):
        t('从照影轩回望日轮台','Looking back at the Sunwheel Terrace');
      pin.textContent=t('取下这张','Remove');
      save.hidden=!current;
      save.download='Cloudrest.jpg';save.href=current||original;
    }else{
      pin.textContent=last?t('换到相框里','Replace print'):t('放进相框','Frame it');
    }
    caption.textContent=framed?t('已放在照影轩西窗下，只留在本机。','On the cabinet by the west window. Only on this device.'):
      draft?t('照影轩里有一只相框。只在本机留一张。','One print fits in the Lantern House frame. It stays on this device.'):
      last?t('相框里留着上次的山色。取下后，本机副本会一同删除。','This is the print saved on this device. Removing it also deletes the local copy.'):
      t('这是上山的归路。按 P 或从设置里取景，可以换成自己喜欢的一幕。','The way back up the hill. Press P or take a picture in Settings to frame a view of your own.');
  }
  function develop(){
    if(!negative||!info)return;
    // Drawing and encoding occur only on a deliberate visit to the print
    // dialog. No persistent WebGL drawing buffer is required.
    const paper=sign.checked?strikePrint(negative,info,en):negative;
    current=paper.toDataURL('image/jpeg',.944);
    preview.src=current;
    preview.alt=en?'Cloudrest Pavilion · '+info.nameEn:'留云阁 · '+info.name;
    save.download='Cloudrest-'+printedDate(info.date)+'.jpg';
    save.href=current;describe();
  }
  function open(frame=false){
    if(signal.aborted||box.open)return;
    refresh();
    try{
      if(!frame){
        info=o.label();negative=o.expose();sign.checked=true;
        develop();
      }else describe();
      o.opened(!frame);
      box.showModal();close.focus({preventScroll:true});
    }catch{release();o.failed();}
  }
  function release(){
    if(negative){negative.width=negative.height=1;}
    negative=undefined;info=undefined;current='';
    preview.removeAttribute('src');save.removeAttribute('href');
  }
  function finish(){
    if(!box.open)return;
    box.close();release();o.closed();
  }
  pin.addEventListener('click',()=>{
    if(!current)return;
    if(last&&!confirming){
      confirming=true;
      pin.textContent=negative?t('确认替换','Confirm swap'):t('确认取下','Confirm removal');
      caption.textContent=t('原来那张会从本机删除。合上相纸可以取消。','The previous copy will be deleted from this device. Close to cancel.');
      return;
    }
    try{
      if(negative) {
        if(!localPrint(current))throw Error('Print too large');
        localStorage.setItem(key,current);
      }else localStorage.removeItem(key);
      refresh();describe();close.focus({preventScroll:true});
    }catch{
      caption.textContent=negative?t('本机放不下这张相片，仍可以下载。','This print could not be kept here. You can still download it.'):
        t('浏览器未能取下这张相片。','The browser could not remove this print.');
    }
  },{signal});
  sign.addEventListener('change',()=>{try{develop();}catch{o.failed();}},{signal});
  close.addEventListener('click',finish,{signal});
  box.addEventListener('cancel',event=>{event.preventDefault();finish();},{signal});
  box.addEventListener('keydown',event=>event.stopPropagation(),{signal});
  signal.addEventListener('abort',()=>{box.close();release();},{once:true});
  return {open};
}
