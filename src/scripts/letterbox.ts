/** A separate same-site leaf owns the official client lifecycle. It can neither
 * replace the current article hash nor leak a reply form into the next article. */
export function bindLetterbox(box:HTMLElement) {
  const button=box.querySelector<HTMLButtonElement>('[data-unfold]')!;
  const text=button.querySelectorAll('span');
  const holder=box.querySelector<HTMLElement>('[data-letter-frame]')!;
  const link=box.querySelector<HTMLAnchorElement>('[data-letter-link]')!;
  const guest=box.dataset.guest==='true';
  let frame:HTMLIFrameElement|undefined;
  function fromLeaf(event:MessageEvent){
    if(!frame||event.source!==frame.contentWindow||event.origin!==location.origin||event.data?.type!=='letter-height')return;
    const height=event.data.height;
    if(Number.isFinite(height))frame.height=String(Math.min(38000,Math.max(180,Math.ceil(height))));
  }
  function close(){
    holder.replaceChildren(); frame=undefined;
    window.removeEventListener('message',fromLeaf);
    button.setAttribute('aria-expanded','false');
    holder.parentElement!.hidden=true;text[0].hidden=false;text[1].hidden=true;
  }
  button.addEventListener('click',()=>{
    if(frame){close();return;}
    if(!guest&&!box.dataset.entry)return;
    const url=new URL(box.dataset.endpoint!,location.origin);
    if(url.origin!==location.origin)return;
    if(!guest)url.searchParams.set('entry',box.dataset.entry!);
    link.href=url.href;
    frame=document.createElement('iframe');
    frame.title=box.getAttribute('aria-label')!;
    frame.referrerPolicy='same-origin';frame.src=url.href;frame.height='285';
    window.addEventListener('message',fromLeaf);
    holder.replaceChildren(frame);
    button.setAttribute('aria-expanded','true');
    holder.parentElement!.hidden=false;text[0].hidden=true;text[1].hidden=false;
  });
  new MutationObserver(close).observe(box,{attributes:true,attributeFilter:['data-entry','hidden']});
  box.closest('dialog')?.addEventListener('close',close);
  const page=box.closest('[data-leaf]');
  if(page)new MutationObserver(()=>{if((page as HTMLElement).hidden)close();}).observe(page,{attributes:true,attributeFilter:['hidden']});
}
