import { createFolio } from './folio';
import { walkFromPage } from './walk-history';
import { createCabinet } from './cabinet';
import { createWaymarks } from './waymarks';
import { mapGroundAt } from './atlas-navigation';
import type { Point } from './navigation';
import type { Interaction, InteractionKind, WorldConfig, WorldUI } from './types';

interface UIActions {
  onInteract: () => void;
  onReset: () => void;
  onSound: () => boolean;
  onNavigate: (id: string) => void;
  getPose: () => { x: number; z: number; yaw: number } | null;
  onReadingChange?: (open: boolean, map: boolean) => void;
  onTeleport?: (target: Point | string) => boolean;
  onCabinetChange?: (open:boolean) => void;
  onEcho?: (playing:boolean) => void;
  onStudy?: (state:import('./cabinet-maths').Study)=>void;
  onFrame?: (aperture:HTMLElement|null)=>boolean;
  onProjection?: (print:import('./print-cabinet').TravelPrint,image:HTMLImageElement)=>void;
  onProjectFilm?: (filmId:string)=>void;
}

// A shared link may open the reader without a WebGL context. If its visitor
// then walks in, keep the same history, reading marks and unsaved score.
const mounted=new WeakMap<HTMLElement,(actions:UIActions)=>WorldUI>();
export function createWorldUI(root: HTMLElement, config: WorldConfig, actions: UIActions): WorldUI {
  const resume=mounted.get(root);
  if(resume)return resume(actions);
  const one = <T extends Element>(selector: string) => {
    const element = root.querySelector<T>(selector);
    if (!element) throw new Error(`Missing mountain study interface: ${selector}`);
    return element;
  };
  const en = config.isEn;
  const waymarks = createWaymarks(root);
  const controller = new AbortController();
  const { signal } = controller;
  const dialog = one<HTMLDialogElement>('[data-world-reader]');
  const cabinetView=one<HTMLDialogElement>('[data-cabinet]');
  function syncReading(open:boolean,map=false){
    root.classList.toggle('mw-reading',open);
    actions.onReadingChange?.(open,map);
  }
  const folio = createFolio(dialog, {
    isEn: en, prefix: config.prefix, signal, getPose: ()=>actions.getPose(),
    onReadingChange(open,map) {
      syncReading(open||cabinetView.open,map&&!cabinetView.open);
    },
  });
  const cabinet=createCabinet(cabinetView,{
    signal,openPost:folio.openPost,inscribe:state=>actions.onStudy?.(state),onEcho:open=>actions.onEcho?.(open),
    frame:aperture=>actions.onFrame?.(aperture)??false,
    project:(print,image)=>actions.onProjection?.(print,image),
    projectFilm:id=>actions.onProjectFilm?.(id),
    toPond:()=>actions.onNavigate('garden-light'),
    toKeyboard:()=>actions.onNavigate('piano-seat'),
    toTray:()=>actions.onNavigate('tiles'),
    change(open){
      // Keep a single modal in the top layer. Opening the cabinet from the
      // reader saves the page and gives the next manuscript its own Back step.
      if(open && dialog.open) folio.close();
      actions.onCabinetChange?.(open);
      syncReading(open||dialog.open);
    }
  });
  const prompt = one<HTMLButtonElement>('[data-world-interaction]');
  const promptLabel = one<HTMLElement>('[data-world-interaction-label]');
  const locationLabel = one<HTMLElement>('[data-world-location]');
  const toast = one<HTMLElement>('[data-world-toast]');
  const toastMessage = one<HTMLElement>('[data-world-toast-message]');
  const soundButton = one<HTMLButtonElement>('[data-world-action="sound"]');
  let currentInteraction: string | null = null;
  let toastTimer = 0;
  let failed = false;

  function showToast(message: string, kind: 'message' | 'achievement' | 'arrival' = 'message') {
    window.clearTimeout(toastTimer);
    toast.dataset.kind = kind;
    toastMessage.textContent = message;
    toast.hidden = false;
    // Restart the entrance and exit if another action replaces a visible message.
    for (const animation of toast.getAnimations()) animation.currentTime = 0;
    toastTimer = window.setTimeout(() => { toast.hidden = true; }, 3400);
  }

  function setSound(playing: boolean) {
    soundButton.setAttribute('aria-pressed', String(playing));
    soundButton.setAttribute('aria-label', playing ? (en ? 'Mute courtyard sound' : '关闭山中声音') : (en ? 'Enable courtyard sound' : '开启山中声音'));
    const audio=root.querySelector<HTMLInputElement>('[data-world-audio]');
    if (audio) audio.checked=playing;
    one<HTMLElement>('[data-sound-label]').textContent = playing ? (en ? 'Music on' : '音乐开启') : (en ? 'Music off' : '音乐关闭');
  }

  function openContent(kind: InteractionKind, catalogue = false) {
    if (kind === 'books') void folio.show('blog', { catalogue });
    else if (kind === 'projects' || kind === 'about') void folio.show(kind === 'projects' ? 'projects' : 'cv');
  }

  function useWaymark(kind: InteractionKind, id: string) {
    if (kind === 'lantern' || kind === 'bench') actions.onNavigate(id);
    else openContent(kind);
  }

  const isMapOpen=()=>dialog.open&&dialog.dataset.tab==='map';
  function toggleMap(){
    if(isMapOpen()){folio.close();return;}
    if(!dialog.open&&!cabinetView.open)void folio.show('map');
  }
  function useMap(target: Point|string|null){
    const status=one<HTMLElement>('[data-map-travel-status]');
    if(target===null||!actions.onTeleport?.(target)){
      status.textContent=en
        ? 'There is no safe landing here. Choose dry, open ground or a place name.'
        : '这里不能落脚。请点一块空旷的干地，或点一个地名。';
      return;
    }
    walkFromPage();folio.close();
  }

  root.addEventListener('click', event => {
    const element = event.target instanceof Element ? event.target : null;
    if (!element) return;
    const mark = element.closest<HTMLButtonElement>('[data-world-mark]');
    if (mark && !mark.hidden && mark.dataset.destinationId) {
      event.preventDefault();
      useWaymark(mark.dataset.worldMark as InteractionKind, mark.dataset.destinationId);
      return;
    }
    const destination = element.closest<HTMLElement>('[data-world-destination]');
    const plane=element.closest<SVGSVGElement>('svg[data-map-plane]');
    if(isMapOpen()&&root.dataset.state==='ready'&&actions.onTeleport&&
      ((destination&&dialog.contains(destination))||(plane&&dialog.contains(plane)))){
      if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||event.button!==0)return;
      if(!destination&&event.detail===0)return;
      event.preventDefault();
      useMap(destination?.dataset.worldDestination??(plane?mapGroundAt(plane,event.clientX,event.clientY):null));
      return;
    }
    if (destination) {
      if(destination instanceof HTMLAnchorElement&&(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||event.button!==0))return;
      event.preventDefault();
      const id = destination.dataset.worldDestination!;
      if (failed) {
        if (id === 'books' || id === 'projects' || id === 'about') openContent(id);
        else showToast(en ? 'The path needs a browser with 3D support.' : '山间行走需要浏览器支持三维场景。');
      } else {
        if(dialog.open)walkFromPage();
        folio.close();
        actions.onNavigate(id);
      }
      return;
    }
    const actionElement = element.closest<HTMLElement>('[data-world-action]');
    if (actionElement instanceof HTMLAnchorElement && (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0)) return;
    const action = actionElement?.dataset.worldAction;
    if (action) {
      event.preventDefault();
      if (action === 'directory') openContent('books', true);
      else if (action === 'map') toggleMap();
      else if (action === 'close') folio.close();
      else if (action === 'reset') actions.onReset();
      else if (action === 'interact') actions.onInteract();
      else if (action === 'sound') {
        const playing = actions.onSound();
        setSound(playing);
        showToast(playing ? (en ? 'Courtyard sound on.' : '山声已开。') : (en ? 'Sound off.' : '山声已关。'));
      } else if (action === 'dismiss-hint') {
        one<HTMLElement>('[data-world-hint]').hidden = true;
      }
      return;
    }
  }, { signal });

  const ui:WorldUI={
    setSound,
    setWaymarksVisible: waymarks.setVisible,
    updateWaymarks: waymarks.update,
    useCentredWaymark() {
      const item = waymarks.atCentre();
      if (item) useWaymark(item.kind, item.id);
    },
    setReady() {
      failed = false;
      root.dataset.state = 'ready';
      one<HTMLElement>('[data-world-fallback]').hidden = true;
      soundButton.disabled = false;
      one<HTMLButtonElement>('[data-world-action="reset"]').disabled = false;
    },
    setFailed(reason) {
      failed = true;
      root.dataset.state = 'failed';
      one<HTMLElement>('[data-world-loading]').hidden = true;
      one<HTMLElement>('[data-world-fallback]').hidden = false;
      one<HTMLElement>('[data-world-failure]').textContent = en ? 'The 3D scene is unavailable in this browser. You can still read every page below.' : '此浏览器暂时无法展开三维场景，仍可直接翻阅全部文章、项目与简历。';
      root.dataset.failure = reason;
      prompt.hidden = true;
    },
    setLocation(name, nameEn) {
      const value = en ? nameEn : name;
      if (locationLabel.textContent !== value) locationLabel.textContent = value;
    },
    setInteraction(interaction: Pick<Interaction, 'id' | 'label' | 'labelEn'> | null, screen) {
      if (!interaction || failed) { prompt.hidden = true; currentInteraction = null; return; }
      if (toast.dataset.kind==='arrival') toast.hidden=true;
      if (currentInteraction !== interaction.id || promptLabel.textContent !== (en ? interaction.labelEn : interaction.label)) {
        currentInteraction = interaction.id;
        prompt.dataset.object=interaction.id;
        promptLabel.textContent = en ? interaction.labelEn : interaction.label;
        prompt.setAttribute('aria-label', promptLabel.textContent);
      }
      prompt.hidden = false;
      if (screen && Number.isFinite(screen.x) && Number.isFinite(screen.y)) {
        const margin = Math.min(root.clientWidth / 2, Math.max(100, prompt.offsetWidth / 2 + 12));
        prompt.style.left = `${Math.max(margin, Math.min(root.clientWidth - margin, screen.x))}px`;
        prompt.style.top = `${Math.max(110, Math.min(root.clientHeight - 145, screen.y + 24))}px`;
      } else {
        prompt.style.left = '50%';
        // Only the free desktop cursor carries its label. Other input modes
        // use CSS to reserve room for the on-screen controls around the reticle.
        prompt.style.removeProperty('top');
      }
    },
    showToast,
    openContent, openPost: folio.openPost,
    toggleMap, isMapOpen,
    openCabinet:cabinet.open,showSlides:cabinet.showSlides,
    playCabinetFilm: id => cabinet.playFilm(id),
    upright:cabinet.upright,
    isOpen: () => dialog.open||cabinet.isOpen(),
    dispose() {
      mounted.delete(root);
      window.clearTimeout(toastTimer);
      controller.abort();
      folio.dispose();
      root.classList.remove('mw-reading');
    },
  };
  mounted.set(root,next=>{
    actions=next;
    actions.onCabinetChange?.(cabinet.isOpen());
    return ui;
  });
  return ui;
}

export function openSharedPage(root:HTMLElement,failure?:string){
  if(!failure&&(root.dataset.state!=='poster'||mounted.has(root)))return;
  const config=JSON.parse(root.querySelector('#mountain-world-config')!.textContent!);
  const ui=createWorldUI(root,config,{
    onInteract(){},onReset(){},onSound:()=>false,getPose:()=>null,
    onNavigate(id){
      root.dataset.entryPath=id;
      root.querySelector<HTMLButtonElement>('[data-world-load]')!.click();
    },
    onProjectFilm(filmId){
      root.dataset.entryFilm=filmId;
      root.dataset.entryPath='projection';
      root.querySelector<HTMLButtonElement>('[data-world-load]')!.click();
    },
  });
  if(failure)ui.setFailed(failure);
  const release=(event:PageTransitionEvent)=>{
    if(event.persisted)return;
    window.removeEventListener('pagehide',release);
    if(root.dataset.state==='poster'||failure)ui.dispose();
  };
  window.addEventListener('pagehide',release);
}
