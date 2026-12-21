import * as THREE from 'three';
import type { createAmbience } from './music';
import { buildListeningPavilion } from './listening-pavilion';
import { buildLanternHouse } from './lantern-house';
import { bindPostcard } from './postcard';
import { setOutChart } from './workbench';
import { createEnvironment } from './environment';
import { prepareCourtyardModels } from './blender-assets';
import { requestModelFiles } from './model-downloads';
import { createFurnishings } from './furnishings';
import { createSurfaceLibrary } from './materials';
import type { PreparedSurfaces } from './surface-pixels';
import type { Garden } from './terrace-garden';
import { createNavigation, type Point } from './navigation';
import { teleportableGround } from './atlas-navigation';
import { AerialMotion, STANDING_HEAD } from './aerial-motion';
import { createWorldUI } from './ui';
import { fitMetalwork } from './court-metalwork';
import { fitTimberJoints } from './timber-joints';
import { plantTerraces } from './terrace-garden';
import { dressCourt } from './court-light';
import { createStudyLighting } from './lighting';
import { createWeather } from './weather';
import { buildWinterVisit } from './winter-visit';
import { makePoolVapour, GARDEN_HOUR, gardenBank, besidePool } from './pool-vapour';
import { bindManuscript } from './desk';
import { putTray } from './tile-case';
import { putWestWindow } from './window-reader';
import { createLandscapeBackdrop } from './landscape-backdrop';
import type { EntryArt } from './entry-art';
import { createStudyRenderer, type RenderQuality } from './rendering';
import { createInteractionPicker, movementDirection, FLOOR_HEIGHT, EYE_HEIGHT, SEATED_EYE_HEIGHT } from './first-person';
import { CHESS_PAVILION, EAST_BRIDGE, GALLERY, LANTERN_HOUSE, NORTH_HALL_FRONT, NORTH_HALL_SETBACK, TEA_PAVILION, VERANDA_RIM, WING, walkRiseAt } from './hall-terrace';
import { createWallFilm } from './wall-film';
import { COURTYARD_POOL, poolDepthAt, poolFloorAt, POOL_WATER_Y } from './water-court';
import { LookController, DragLookGesture, StanceTransition, pointerToNDC } from './look-controls';
import { createCourtyardMouseLock } from './pointer-lock';
import { createWelcomeGuide } from './welcome-guide';
import type { Interaction, WorldConfig } from './types';

type Mode = 'welcome' | 'guide' | 'exploring' | 'paused' | 'reading' | 'transition' | 'falling' | 'fallen';
type InputMode = 'none' | 'pending' | 'locked' | 'pointer' | 'drag' | 'touch';

// A free cursor can turn the camera inside the outer 15% of each edge.
function edgeTurn(position: number) {
  const amount = Math.max(0, (Math.abs(position) - .7) / .3);
  return Math.sign(position) * amount * amount;
}

/** Floor-level regions of the U-shaped courtyard; open galleries retain outdoor sound. */
function describePlace(x: number, z: number) {
  if (x > 18 && z < -7.8) return { name: '照影轩', nameEn: 'Lantern House', indoor: true };
  if (x > 18 && z < 1.26) return { name: '照影木阶', nameEn: 'Lantern Stair', indoor: false };
  if (x < -19 && z < -4.17) return { name: '听山亭', nameEn: 'Listening Pavilion', indoor: false };
  if (Math.hypot(x-CHESS_PAVILION.x,z-CHESS_PAVILION.z)<=CHESS_PAVILION.radius)
    return { name: '松下棋亭', nameEn: 'Pine Chess Pavilion', indoor: false };
  if (x < -19 || (x <= -12.94 && z >= 4.6 && z <= 6.34))
    return { name: '西崖栈道', nameEn: 'West Cliff Walk', indoor: false };
  const poolFloor = poolFloorAt(x, z);
  if (poolFloor !== null && poolFloor < POOL_WATER_Y)
    return { name: '庭中荷池', nameEn: 'Lotus Pond', indoor: false };
  if (z >= 30 && Math.hypot(x, z - 34) <= 4.2)
    return { name: '候云台', nameEn: 'Cloudwatch Landing', indoor: false };
  if (z > 15.75 && Math.abs(x) <= 1.65)
    return { name: '渡云桥', nameEn: 'Cloud Crossing', indoor: false };
  if (Math.hypot(x - 26, z - 5) <= 4.3)
    return { name: '日轮台', nameEn: 'Sunwheel Terrace', indoor: false };
  if (x > EAST_BRIDGE.start && x < EAST_BRIDGE.end && Math.abs(z - EAST_BRIDGE.z) <= EAST_BRIDGE.width / 2)
    return { name: '东云栈', nameEn: 'East Skywalk', indoor: false };
  const tea=TEA_PAVILION.apron;
  if (x>=tea.x0 && x<=tea.x1 && z>=tea.z0 && z<=tea.z1)
    return { name: '临云茶榭', nameEn: 'Cloudview Tea Pavilion', indoor: false };
  if (Math.abs(x) <= 6.1 && z >= -10 - NORTH_HALL_SETBACK && z <= NORTH_HALL_FRONT)
    return { name: '留云阁', nameEn: 'Cloudrest Pavilion', indoor: true };
  if (Math.abs(x) <= 6.1 && z > NORTH_HALL_FRONT && z <= -5.8)
    return { name: '堂前月台', nameEn: 'Hall terrace', indoor: false };
  const across=Math.abs(x);
  if (across>=WING.inner && across<=WING.outer && z>WING.north && z<=WING.south)
    return x<0 ? { name: '藏书小阁', nameEn: 'The library wing', indoor: true }
      : { name: '临庭观物', nameEn: 'The courtyard workroom', indoor: true };
  if (across>=GALLERY.wall && across<=GALLERY.outerFloor && z>=GALLERY.north && z<=GALLERY.south)
    return { name: '临云长廊', nameEn: 'The cloudside gallery', indoor: false };
  if ((across<=WING.inner && z>WING.north && z<=WING.south)
    || (across<WING.outer && z>WING.south && z<=GALLERY.south)
    || (across<6.35 && z>GALLERY.south && z<=8.4))
    return { name: '天光水庭', nameEn: 'The sunlit water court', indoor: false };
  if (z > 8.4 && z <= 13.17 && Math.abs(x) <= (z <= 9.58 ? 9.48 : 6.27))
    return { name: '山门前庭', nameEn: 'The entrance terrace', indoor: false };
  if (Math.abs(x) >= (z > GALLERY.south ? 6.35 : 7.36) && z >= -8.2 && z <= 8.5)
    return { name: '松间露台', nameEn: 'The pine terrace', indoor: false };
  return { name: '云山石径', nameEn: 'The cloud mountain path', indoor: false };
}

export async function initializeWorld(root: HTMLElement, ambience: ReturnType<typeof createAmbience>,
  entryLock?: ReturnType<typeof createCourtyardMouseLock>, prepared?: Promise<PreparedSurfaces | undefined>, entryArt?: EntryArt,
  modelFiles?: ReturnType<typeof requestModelFiles>, garden?: Promise<Garden | undefined>) {
  const canvas = root.querySelector<HTMLCanvasElement>('#mountain-canvas');
  const configElement = document.getElementById('mountain-world-config');
  if (!canvas || !configElement) { entryLock?.dispose(); return; }
  const pointerLock = entryLock ?? createCourtyardMouseLock(root, canvas);
  const config: WorldConfig = JSON.parse(configElement.textContent || '{}');
  const en = config.isEn;
  const abort = new AbortController(), { signal } = abort;
  const musicPreferenceKey = 'mountain-study:music';

  let alive = true, cabinetOpen=false, playingRoll=false, teardown = () => {};
  let wallFilm: ReturnType<typeof createWallFilm> | undefined;
  let freeFilmPointer=()=>{}, requestFilmPointer=()=>{};
  const quietRoom=()=>{
    const away=document.hidden||playingRoll;
    const quiet=cabinetOpen||(wallFilm?.active()??false);
    ambience.setHidden(away||quiet,quiet&&!away);
  };
  let inscribe: ReturnType<typeof setOutChart>;
  let setFrame: (aperture:HTMLElement|null)=>boolean=()=>false;
  let project: ReturnType<typeof buildLanternHouse>['project'] | undefined;
  let lantern: ReturnType<typeof buildLanternHouse> | undefined;
  let suspendAction = () => {}, resumeAction = () => {};
  let interactionAction = () => {}, resetAction = () => {};
  let navigateAction = (_id: string, _fromGate = false) => {}, readingAction = (_open: boolean, _returnToView?:boolean, _map=false) => {};
  let teleportAction = (_target: Point|string): boolean => false;
  let visitorPose: () => { x: number; z: number; yaw: number } | null = () => null;
  function toggleSound() {
    const playing=ambience.toggle();
    try { localStorage.setItem(musicPreferenceKey, playing ? 'on' : 'off'); } catch {}
    return playing;
  }
  // Starting a film changes the lantern, never the visitor or the camera.
  function showFilmOnSilk(id?:string, atMachine=false){
    if(!wallFilm||!lantern)return;
    const selected=id??wallFilm.selectedFilm();
    const pose=visitorPose();
    if(!atMachine&&(!pose||Math.hypot(pose.x-LANTERN_HOUSE.x,pose.z-LANTERN_HOUSE.z)>12)){
      wallFilm.select(selected);
      ui.showToast(en?'Film selected. Use the projector in Lantern House when you arrive.':'已选好影片，到照影轩按投影机即可播放。');
      return;
    }
    lantern.projectFilm();
    wallFilm.setPointerLocked(document.pointerLockElement===canvas);
    wallFilm.play(selected,atMachine);
  }
  const ui = createWorldUI(root, config, {
    onInteract: () => interactionAction(), onReset: () => resetAction(),
    onSound: toggleSound, onNavigate: id => navigateAction(id), onTeleport: target=>teleportAction(target),
    onCabinetChange:open=>{cabinetOpen=open;if(open)wallFilm?.stop();quietRoom();},
    onEcho:playing=>{playingRoll=playing;quietRoom();},
    onStudy:state=>inscribe?.(state),
    onFrame:aperture=>setFrame(aperture),
    onProjection:(print,image)=>{
      if (!project) return;
      project(print,image,canvas!.clientWidth/canvas!.clientHeight);
      if(!ui.isOpen())navigateAction('projection');
    },
    onProjectFilm:showFilmOnSilk,
    onReadingChange: (open,map) => readingAction(open,undefined,map), getPose: () => visitorPose(),
  });
  if (ui.upright && root.dataset.entryInstrument) {
    ui.upright.virginal = root.dataset.entryInstrument === 'dream';
    delete root.dataset.entryInstrument;
  }
  root.addEventListener('mountain-music-error', () => {
    ui.setSound(false);
    ui.showToast(en ? 'Music could not play. Click the speaker to retry.' : '音乐暂时无法播放，点击喇叭可重试。');
  }, { signal });
  function failWorld(reason: string) {
    pointerLock.dispose();
    ambience.dispose();
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    ui.setFailed(reason);
  }
  document.addEventListener('visibilitychange',quietRoom, { signal });
  quietRoom();
  window.addEventListener('pagehide', event => {
    // BFCache restores this same document and its listeners, so retain its resources.
    if (event.persisted) { suspendAction(); return; }
    alive = false; teardown(); pointerLock.dispose(); abort.abort(); ui.dispose(); ambience.dispose();
  }, { signal });
  window.addEventListener('pageshow', event => { if (event.persisted) resumeAction(); }, { signal });

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  } catch {
    failWorld('WebGL2 could not be initialized.');
    return;
  }
  const resources: (() => void)[] = [() => renderer.dispose()];
  let resourcesDisposed = false;
  let cancelInitializationWait = () => {}, stopWorld = () => {};
  // Register disposal before the first asynchronous initialization step. A page
  // can leave while fonts, artwork, or the GPU compiler are still pending.
  teardown = () => {
    if (resourcesDisposed) return;
    resourcesDisposed = true;
    cancelInitializationWait();
    try { stopWorld(); } catch { /* Still release every owned graphics resource. */ }
    for (const dispose of resources.splice(0)) { try { dispose(); } catch {} }
  };
  function waitForOptionalAsset(promise: Promise<unknown>, maximumMs: number) {
    return new Promise<void>(resolve => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true; window.clearTimeout(timer);
        cancelInitializationWait = () => {};
        resolve();
      };
      const timer = window.setTimeout(finish, maximumMs);
      cancelInitializationWait = finish;
      // Optional assets have their own visual fallback. Neither a failed request
      // nor a stalled connection may hold the usable scene behind the loader.
      void Promise.resolve(promise).then(finish, finish);
    });
  }
  try {
    await new Promise<void>(resolve => {
      const finish = () => { cancelInitializationWait = () => {}; resolve(); };
      const initialFrame = requestAnimationFrame(finish);
      cancelInitializationWait = () => { cancelAnimationFrame(initialFrame); finish(); };
    });
    if (!alive || resourcesDisposed) return;
    const coarse = matchMedia('(pointer: coarse)').matches;
    const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
    const reducedMotion = motionPreference.matches;
    root.dataset.touch = String(coarse);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xc7dfe6);
    scene.fog = new THREE.FogExp2(0xbccdde, 0.0051);
    const camera = new THREE.PerspectiveCamera(coarse ? 72 : 67, 1, 0.055, 230);
    camera.rotation.order = 'YXZ';
    const backdrop = createLandscapeBackdrop(scene, { artwork: entryArt }); resources.unshift(() => backdrop.dispose());
    const models = prepareCourtyardModels(modelFiles ?? requestModelFiles(config.base));
    resources.unshift(() => models.dispose());
    const pixels = prepared ? await prepared : undefined;
    if (!alive || resourcesDisposed) return;
    // The book labels use a local serif fallback if the font is still slow after engine and surface preparation.
    if (entryArt?.fonts) await waitForOptionalAsset(entryArt.fonts, 250);
    if (!alive || resourcesDisposed) return;
    const progressBar = root.querySelector<HTMLElement>('[data-world-progress-bar]');
    const updateProgressBar = (percent: number) => {
      if (!progressBar) return;
      const value = Math.max(0, Math.min(100, Math.round(percent)));
      progressBar.style.setProperty('--mw-progress', value + '%');
      progressBar.setAttribute('aria-valuenow', String(value));
    };
    const handset = coarse && Math.min(window.innerWidth, window.innerHeight) < 600;
    // A transfer making progress can finish on a slower connection. Individual
    // stalled transfers fall back independently; this also bounds decoder waits.
    await waitForOptionalAsset(models.ready, 24000);
    if (!alive || resourcesDisposed) return;
    models.finishLoading();
    const surfaces = createSurfaceLibrary(pixels, handset ? config.handsetPrints : undefined, {
      garden: models.parts.garden, prints: config.gardenPrints, base: config.base,
    });
    resources.unshift(() => surfaces.dispose());
    // Leave breathing room for input, the bridge verse and the static link
    // between the expensive, synchronous parts of model construction.
    const TOTAL_BUILD_STEPS = 8;
    let buildStep = 0;
    async function layingOut(zh:string,english:string) {
      buildStep++;
      const line=root.querySelector<HTMLElement>('[data-world-model-progress]');
      const label=(en?english:zh).replace(/…$/, '');
      if (line) { line.dataset.phase=''; line.textContent=`${label} · ${buildStep} / ${TOTAL_BUILD_STEPS}`; }
      updateProgressBar(52 + (buildStep / TOTAL_BUILD_STEPS) * 46);
      const tasks=(globalThis as typeof globalThis & {scheduler?:{yield?:()=>Promise<void>}}).scheduler;
      if (tasks?.yield) await tasks.yield();
    }
    await layingOut('正在合拢榫卯…','Fitting the timber frames…');
    if (!alive || resourcesDisposed) return;
    const environment = createEnvironment(scene, surfaces, en, models.parts); resources.unshift(() => environment.dispose());
    const furniture = createFurnishings(scene, en, surfaces, models.parts); resources.unshift(() => furniture.dispose());
    await layingOut('正在栽松理石…','Planting the pines…');
    if (!alive || resourcesDisposed) return;
    const wind = { value: 0 };
    let beds: Garden | undefined;
    if (garden) await waitForOptionalAsset(garden.then(result => { beds = result; }), 1200);
    if (!alive || resourcesDisposed) return;
    resources.unshift(plantTerraces(environment.root, environment.colliders, wind, coarse, beds));
    resources.unshift(fitMetalwork(environment.root, wind, Boolean(models.parts.architecture), Boolean(models.parts.hall)));
    resources.unshift(fitTimberJoints(environment.root));
    const finishes = dressCourt(scene, config.base, Boolean(models.parts.fabric && models.parts.hall && models.parts.architecture), surfaces);
    resources.unshift(() => finishes.dispose());
    await layingOut('正在陈琴展卷…','Setting out the instruments…');
    if (!alive || resourcesDisposed) return;
    const pavilion = buildListeningPavilion({ scene, surfaces, environment, furniture, en, signal, coarse,
      onReadingChange: open => readingAction(open), onPost: id => ui.openPost(id), base:config.base });
    resources.unshift(() => pavilion.dispose());
    await layingOut('正在悬挂绢幕…','Hanging the silk screen…');
    if (!alive || resourcesDisposed) return;
    const gallery=buildLanternHouse({scene,surfaces,environment,furniture,en,signal,coarse,base:config.base,roll:ui.upright,
      prints:config.prints??[],showSlides:ui.showSlides,playFilm:()=>{ambience.shutter();showFilmOnSilk(undefined,true);},
      open:(page,focus)=>ui.openCabinet(page,focus)});
    lantern=gallery;
    project=gallery.project;
    resources.unshift(() => {project=undefined;lantern=undefined;gallery.dispose();});
    const film=createWallFilm(root,{
      en,
      onPlayChange:()=>quietRoom(),
      onUnlock:()=>freeFilmPointer(),
      onRequestLock:()=>requestFilmPointer(),
      onReturnFocus:()=>canvas!.focus({preventScroll:true}),
      onStop:()=>gallery.endFilm?.(),
      onProgramme:filmId=>ui.openCabinet('projector',filmId),
    });
    wallFilm=film;
    gallery.onRollUp?.(()=>film.stop());
    resources.unshift(()=>{film.stop();film.dispose();if(wallFilm===film)wallFilm=undefined;});
    inscribe=setOutChart(furniture,ui,en);
    resources.unshift(bindManuscript(root,furniture,ui,en,signal));
    const tray=putTray(furniture,root,ui,config.base,signal,()=>ambience.tile());
    resources.unshift(()=>tray.dispose());
    const west=putWestWindow(root,furniture,ui,config.base,en,signal,on=>scope(on),()=>ambience.rustle());
    resources.unshift(()=>west.dispose());
    await layingOut('正在挂起风铃…','Hanging the wind chimes…');
    if (!alive || resourcesDisposed) return;
    const weather=createWeather(scene,renderer,backdrop.root,coarse);
    resources.unshift(()=>weather.dispose());
    const winter=buildWinterVisit(scene,(dx,dz,powder)=>ambience.wing(dx,dz,look.yaw,powder));
    resources.unshift(()=>winter.dispose());
    const lighting = createStudyLighting(scene, coarse); resources.unshift(() => lighting.dispose());
    lighting.sun.shadow.autoUpdate = false; lighting.sun.shadow.needsUpdate = true;
    const vapour=makePoolVapour(scene,lighting.sun,coarse);
    let borrowedLight:false|true|'snow'=false;
    const snowHour=15.4;
    resources.unshift(()=>vapour.dispose());
    const pipeline = createStudyRenderer(renderer, scene, camera, coarse, lighting.sun); resources.unshift(() => pipeline.dispose());
    await layingOut('正在扫净石阶…','Sweeping the steps…');
    if (!alive || resourcesDisposed) return;
    const navigation = createNavigation(environment.walkAreas, [...environment.colliders, ...furniture.colliders], .32, environment.outline, environment.overheads);
    const picker = createInteractionPicker([environment.root, furniture.root], furniture.interactions);
    const pondRay = new THREE.Raycaster(), surfacePoint = new THREE.Vector3();
    const waterPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -POOL_WATER_Y);
    const pondBounds = new THREE.Box3(
      new THREE.Vector3(COURTYARD_POOL.x0, POOL_WATER_Y - .04, COURTYARD_POOL.z0),
      new THREE.Vector3(COURTYARD_POOL.x1, 1, COURTYARD_POOL.z1),
    );
    const waterPrompt = { id: 'water', label: '拨水', labelEn: 'Stir the water' };
    const lotusPrompt = { id: 'lotus', label: '轻拨花叶', labelEn: 'Brush the lotus' };
    const entrance = { x: 0, z: 34 };
    const arrivalPitch = .085;
    const spawn = navigation.canWalk(entrance.x, entrance.z) ? entrance : navigation.nearest(entrance, 3);
    if (!spawn || !navigation.canWalk(spawn.x, spawn.z)) throw new Error('The courtyard entrance has no safe walking position.');
    const position = new THREE.Vector3(spawn.x, FLOOR_HEIGHT, spawn.z);
    const air = new AerialMotion();
    const velocity = new THREE.Vector2();
    const keys = new Set<string>();
    const joystick = new THREE.Vector2();
    // Layout changes invalidate old world coordinates, while language switches
    // still share the same safe place within this courtyard.
    const stateKey = `mountain-first-person-v5-cloud-pass:${config.base}`;
    const look = new LookController(0, arrivalPitch);
    visitorPose = () => ({ x: position.x, z: position.z, yaw: look.yaw });
    const stance = new StanceTransition(reducedMotion ? .15 : .3);
    let sensitivity = 1, headBob = false;
    let mode: Mode = 'welcome';
    let aperture:HTMLElement|null=null;
    setFrame=target=>{
      if(target&&(mode!=='reading'||describePlace(position.x,position.z).name!=='照影轩'))return false;
      if(target===aperture)return !!target;
      aperture=target;
      root.toggleAttribute('data-screening',!!target);
      requestFrame();
      return !!target;
    };
    let achievementUntil = 0;
    let route: Point[] = [], destination: Interaction | null = null;
    let guideDriftX = 0, guideDriftY = 0;
    let navigateOnLanding: string | null = null;
    let aimed: Interaction | null = null, seatedAt: Interaction | null = null;
    const atKeyboard=()=>seatedAt?.id==='piano-seat';
    const byWindow=()=>seatedAt?.id==='pillow';
    const handsFree=()=>atKeyboard()||byWindow();
    let beforeReading:{yaw:number;pitch:number}|undefined;
    let pondAim: ReturnType<typeof findPondContact> = null, lastPondPick = -Infinity, wadingStride = 0;
    let seatReturn: THREE.Vector3 | null = null;
    let restoreWalkingLock = false, lastSeatUnlock = -Infinity, lastFilmUnlock = -Infinity, relockOnTap = false;
    let blurTimer=0;
    let selectedId: string | null = null, selectedUntil = 0;
    let elapsed = 0, landscapeTime = 0, walked = 0, interactionTimer = 0;
    let lastVaultCheck = -1;
    let frame = 0, previousFrame = performance.now(), lastRender = 0, lastPick = -1, lastSave = 0;
    let loopStarted = false;
    function requestFrame() {
      if (loopStarted && alive && !frame) frame = requestAnimationFrame(tick);
    }
    let sampledTime = 0, frameSamples = 0, slowFrames = 0, qualityAdjustments = 0;
    function resetFrameWindow() {
      sampledTime = 0; frameSamples = 0; slowFrames = 0;
    }
    let hadPointerLock = false, dragLook = false, touchInput = coarse;
    let inputMode: InputMode = 'none', pointerInside = false, aimDirty = true;
    const pointerClient = new THREE.Vector2(), pointerNDC = new THREE.Vector2(), centre = new THREE.Vector2();
    let edgeLookArmed = false, handAtRest = false;
    let press: DragLookGesture | null = null;
    let stickPointer: number | null = null;
    const entry = root.querySelector<HTMLElement>('[data-world-entry]')!;
    const enterButton = root.querySelector<HTMLButtonElement>('[data-world-enter]')!;
    const trackSelect = root.querySelector<HTMLSelectElement>('[data-world-track]')!;
    trackSelect.value = ambience.selection;
    trackSelect.addEventListener('change', () => {
      ambience.select(trackSelect.value);
      try { localStorage.setItem('mountain-study:track', ambience.selection); } catch {}
    }, { signal });
    const stage = root.querySelector<HTMLElement>('.mw-stage')!;
    const hint = root.querySelector<HTMLElement>('[data-world-hint]')!;
    const settings = root.querySelector<HTMLDialogElement>('[data-world-settings]')!;
    const settingsButton = root.querySelector<HTMLButtonElement>('[data-world-settings-open]')!;
    let introTimer = 0, hintTimer = 0, resumeAfterSettings = false;
    const postcards=bindPostcard(root,{
      signal,base:config.base,en,expose:()=>pipeline.impression(),mount:gallery.mount,
      label(){
        const date=new Date();
        const hour=hourSelect?.value&&hourSelect.value!=='auto'?Number(hourSelect.value):date.getHours()+date.getMinutes()/60;
        const here=describePlace(position.x,position.z);
        if (borrowedLight==='snow') return {...here,name:'临云茶榭',nameEn:'Tea Pavilion',date,hour:snowHour,weather:weather.sky};
        if (borrowedLight) return {...here,name:'庭中荷池',nameEn:'Lotus Pond',date,hour:GARDEN_HOUR,weather:weather.sky};
        return {...here,date,hour,weather:weather.sky};
      },
      opened(taking){
        const returnToView=mode==='exploring'||settings.open&&resumeAfterSettings;
        if(settings.open)settings.close();
        if(taking)ambience.shutter();
        readingAction(true,returnToView);
      },
      closed:()=>readingAction(false),
      failed(){ui.showToast(en?'Unable to make a print right now.':'此刻未能取景。');},
    });
    root.querySelector('[data-impression-take]')?.addEventListener('click',()=>postcards.open(),{signal});
    root.querySelector('[data-impression-frame]')?.addEventListener('click',()=>postcards.open(true),{signal});
    const immersive = root.querySelector<HTMLInputElement>('[data-world-immersive]')!;
    const standButton = root.querySelector<HTMLButtonElement>('[data-world-stand]');
    const scoreButton = root.querySelector<HTMLButtonElement>('[data-world-score-library]');
    const scopeButton = root.querySelector<HTMLButtonElement>('[data-world-scope]');
    const wideAngle = camera.fov;
    let zoom = 1, magnified = false;
    let beforeKeys:{yaw:number;pitch:number}|undefined;
    function keyZoom(){
      const span=Math.min(44,(canvas!.clientWidth-22)/9);
      // One playable octave on a portrait phone. Account for the distance
      // to the keybed and the actual camera field of view after rotation.
      const width=ui.upright?.virginal?.0226:.02352;
      const pixels=canvas!.clientHeight*width/(2*.94*Math.tan(wideAngle*Math.PI/360));
      return Math.max(1.5,Math.min(4.45,span/Math.max(1,pixels)));
    }
    function snowSeatYaw(item:Interaction) {
      const tall=canvas!.clientWidth/canvas!.clientHeight<.84;
      return (item.sitYaw??look.yaw)-(tall?.237:.129);
    }
    function scope(on: boolean) {
      // The glass points at the snow bough only when raised from the
      // seat's original view. Never override a visitor's own aim.
      if(on&&!magnified&&seatedAt&&(seatedAt.id==='bench'||seatedAt.id==='snow')
        &&weather.sky==='snow'&&Math.abs(look.yaw-snowSeatYaw(seatedAt))<.012&&Math.abs(look.pitch-.053)<.012){
        const tall=canvas!.clientWidth/canvas!.clientHeight<.84;
        const angle=(seatedAt.sitYaw??look.yaw)-(tall?.369:.314),pitch=tall?.013:.034;
        if(reducedMotion)look.snap(angle,pitch);else look.turnTo(angle,pitch);
      }
      if(byWindow()){
        const guide=west.view(on);
        if(reducedMotion){look.snap(guide.yaw,guide.pitch);stance.reset()}
        else{look.turnTo(guide.yaw,guide.pitch);stance.rebase(camera.position,eyePosition())}
      }
      if(atKeyboard()&&magnified!==on){
        if(on)beforeKeys={yaw:look.yaw,pitch:look.pitch};
        const view=on?{yaw:-Math.PI/2-(ui.upright?.virginal?.186:.032),pitch:ui.upright?.virginal?-.626:-.659}:beforeKeys;
        if(view){
          if(reducedMotion)look.snap(view.yaw,view.pitch);
          else look.turnTo(view.yaw,view.pitch);
        }
        if(!on)beforeKeys=undefined;
      }
      magnified = on; root.dataset.scope = String(on);
      scopeButton?.setAttribute('aria-pressed', String(on));
      if (on) cancelRoute();
      syncGuideVisibility();
      aimDirty = true;
    }
    scopeButton?.addEventListener('click', () => scope(!magnified), { signal });
    const jumpButton = root.querySelector<HTMLButtonElement>('[data-world-jump]')!;
    const lockButton = root.querySelector<HTMLButtonElement>('[data-world-lock]');
    const stick = root.querySelector<HTMLElement>('[data-world-stick]')!;
    const stickThumb = root.querySelector<HTMLElement>('[data-world-stick-thumb]')!;
    const qualitySelect = root.querySelector<HTMLSelectElement>('[data-world-quality]')!;
    const sensitivityInput = root.querySelector<HTMLInputElement>('[data-world-sensitivity]')!;
    const bobInput = root.querySelector<HTMLInputElement>('[data-world-bob]')!;
    const hourSelect = root.querySelector<HTMLSelectElement>('[data-world-hour]');
    const weatherSelect = root.querySelector<HTMLSelectElement>('[data-world-weather]');
    const natureVolume = root.querySelector<HTMLInputElement>('[data-world-ambience]');
    const trackVolume = root.querySelector<HTMLInputElement>('[data-world-volume]');
    const audio = root.querySelector<HTMLInputElement>('[data-world-audio]');
    audio?.addEventListener('change', () => { if (audio.checked !== ambience.enabled) ui.setSound(toggleSound()); }, { signal });
    function adjustSound() {
      ambience.setLevels(natureVolume?.valueAsNumber, trackVolume?.valueAsNumber);
      savePreferences();
    }
    natureVolume?.addEventListener('input', adjustSound, { signal });
    trackVolume?.addEventListener('input', adjustSound, { signal });
    const guideLabelsInput = root.querySelector<HTMLInputElement>('[data-world-guide-labels]')!;
    qualitySelect.value = coarse ? 'smooth' : 'detail';
    guideLabelsInput.checked = true; immersive.checked = false;
    try {
      const saved = JSON.parse(sessionStorage.getItem(stateKey) || 'null');
      const restored=saved && Number.isFinite(saved.x) && Number.isFinite(saved.z) ? navigation.nearest(saved,1.35) : null;
      if (restored) {
        position.set(restored.x, FLOOR_HEIGHT, restored.z);
        look.snap(Number.isFinite(saved.yaw) ? saved.yaw : 0, Number.isFinite(saved.pitch) ? saved.pitch : -0.035);
      } else if (location.hash === '#study') {
        look.snap(0, -.035);
        const inside = navigation.nearest({ x: 0, z: -4.6 }, 2);
        if (inside && navigation.canWalk(inside.x, inside.z)) position.set(inside.x, FLOOR_HEIGHT, inside.z);
      }
    } catch { /* Session storage is optional. */ }
    try {
      const preferences = JSON.parse(localStorage.getItem('mountain-first-person:preferences') || 'null');
      if (preferences) {
        if (preferences.quality === 'detail' || preferences.quality === 'smooth') qualitySelect.value = preferences.quality;
        if (Number.isFinite(preferences.sensitivity)) sensitivity = THREE.MathUtils.clamp(preferences.sensitivity, 0.4, 1.8);
        headBob = !reducedMotion && preferences.headBob === true;
        if (hourSelect && ['auto','6.4','12','17.9','22'].includes(preferences.hour)) hourSelect.value = preferences.hour;
        if (weatherSelect && ['auto','clear','rain','mist','snow'].includes(preferences.weather)) weatherSelect.value = preferences.weather;
        if (natureVolume && Number.isFinite(preferences.nature)) natureVolume.valueAsNumber=preferences.nature;
        if (trackVolume && Number.isFinite(preferences.music)) trackVolume.valueAsNumber=preferences.music;
        guideLabelsInput.checked = preferences.guideLabels !== false;
        immersive.checked = preferences.immersive === true;
      }
    } catch { /* Storage is optional. */ }
    sensitivityInput.value = String(sensitivity); bobInput.checked = headBob;
    function syncGuideVisibility() {
      root.dataset.immersive = String(immersive.checked);
      ui.setWaymarksVisible(guideLabelsInput.checked && !immersive.checked && !magnified);
    }
    function selectHour() {
      lighting.setHour(!hourSelect || hourSelect.value === 'auto' ? null : Number(hourSelect.value));
    }
    // The daylight on the back of the garden picture belongs to the pond.
    // Leave the visitor's hour and weather controls (and storage) untouched.
    const restoreLight=root.querySelector<HTMLButtonElement>('[data-return-day]');
    const originalRestore=restoreLight?.textContent??'';
    function borrow(on:boolean|'snow'){
      if(borrowedLight===on)return;
      borrowedLight=on;
      if(restoreLight){
        restoreLight.hidden=!on;
        restoreLight.textContent=on==='snow'?(en?'A Song of Snow · Return to my settings ↗':'《雪词》　恢复下方设置 ↗'):originalRestore;
      }
      if(on==='snow'){
        root.dataset.borrowed='snow';
        lighting.setHour(snowHour);
        weather.select('snow');
      }else if(on){
        root.dataset.borrowed='16:37';
        lighting.setHour(GARDEN_HOUR);
        weather.select('clear');
      }else{
        delete root.dataset.borrowed;
        selectHour();
        weather.select(weatherSelect?.value);
      }
      requestFrame();
    }
    restoreLight?.addEventListener('click',()=>{borrow(false);hourSelect?.focus();},{signal});
    selectHour();
    weather.select(weatherSelect?.value);
    weather.update(0,0,0,motionPreference.matches,true);
    lighting.update(0, backdrop, true, weather.air);
    winter.update(0,0,camera.position,weather.air.snow,false,true,lighting.night);
    root.dataset.weather=weather.sky;
    weatherSelect?.addEventListener('change',()=>{
      borrow(false);
      weather.select(weatherSelect.value);
      savePreferences(); requestFrame();
    },{signal});
    hourSelect?.addEventListener('change', () => { borrow(false); selectHour(); savePreferences(); requestFrame(); }, { signal });
    syncGuideVisibility();
    pipeline.setQuality(qualitySelect.value as RenderQuality);
    root.addEventListener('mountain-mouse-fallback', () => {
      if (mode !== 'exploring' || ui.isOpen() || document.pointerLockElement === canvas) return;
      dragLook = true; relockOnTap = false;
      syncInputMode();
      if (performance.now() < achievementUntil) return;
      ui.showToast(en ? 'Move the pointer to an edge or drag to look around. Click open ground to retry mouse lock.' : '鼠标靠近画面边缘或按住拖动都能环顾。点击空处可重试锁定。');
    }, { signal });

    function clearAim() {
      pondAim = null; lastPondPick = -Infinity;
      aimed = null; ui.setInteraction(null); root.dataset.aimed = 'false'; aimDirty = true;
    }
    function setInputMode(value: InputMode) {
      if (inputMode !== value) clearAim();
      inputMode = value; root.dataset.inputMode = value;
      // This attribute reports native state, never a CSS approximation of a lock.
      root.dataset.pointerLocked = String(document.pointerLockElement === canvas);
    }
    function syncInputMode() {
      if (mode !== 'exploring' || ui.isOpen()) setInputMode('none');
      else if (document.pointerLockElement === canvas) setInputMode('locked');
      else if (touchInput || press?.source === 'touch') setInputMode('touch');
      else if (!dragLook) setInputMode('pending');
      else setInputMode(press?.moved || handAtRest ? 'drag' : 'pointer');
    }
    function clearPointer() { pointerInside = false; edgeLookArmed = handAtRest = false; clearAim(); }
    function rememberMouse(event: PointerEvent) {
      if (event.pointerType === 'mouse' && document.pointerLockElement !== canvas) {
        pointerLock.remember(event.clientX, event.clientY);
      }
    }
    // Toolbar buttons may acquire the lock outside the canvas's own pointer handlers.
    document.addEventListener('pointerdown', rememberMouse, { capture: true, signal });
    function beginLockedLook() {
      look.begin('locked', performance.now(), pointerLock.warp);
    }
    function trackPointer(event: PointerEvent) {
      if (document.pointerLockElement === canvas) return;
      rememberMouse(event);
      handAtRest = false;
      if (event.pointerType) {
        // A coarse primary pointer does not mean the user has no physical mouse.
        touchInput = event.pointerType === 'touch'; root.dataset.touch = String(touchInput);
        syncInputMode();
      }
      if (touchInput) { clearPointer(); return; }
      const point = pointerToNDC(event.clientX, event.clientY, canvas!.getBoundingClientRect());
      pointerInside = point !== null;
      pointerClient.set(event.clientX, event.clientY);
      if (point) pointerNDC.copy(point);
      else if (inputMode === 'pointer') clearAim();
      aimDirty = true;
    }
    function clearDrag() {
      const pointerId = press?.id;
      if (press) look.end(press.source);
      press = null;
      if (pointerId !== undefined && canvas!.hasPointerCapture(pointerId)) canvas!.releasePointerCapture(pointerId);
      syncInputMode();
    }
    function clearMovement() {
      if(atKeyboard())gallery.stool.clear(canvas!);
      if (magnified) scope(false);
      keys.clear(); joystick.set(0, 0); velocity.set(0, 0);
      clearDrag();
      const thumbId = stickPointer; stickPointer = null;
      if (thumbId !== null && stick.hasPointerCapture(thumbId)) stick.releasePointerCapture(thumbId);
      stickThumb.style.transform = 'translate(-50%, -50%)';
    }
    freeFilmPointer=()=>{clearMovement();clearPointer();dragLook=true;pointerLock.cancel();unlock();syncInputMode();};
    requestFilmPointer=()=>requestLock();
    function cancelRoute() {
      if (route.length) edgeLookArmed = false;
      route = []; destination = null; navigateOnLanding = null;
      guideDriftX = guideDriftY = 0;
      delete root.dataset.guided;
    }
    const fallDialog = root.querySelector<HTMLDialogElement>('[data-world-fall]');
    const respawnButton = root.querySelector<HTMLButtonElement>('[data-world-respawn]');
    let fallTime = 0, fallDX = 0, fallDZ = 0, fallFeet = 0, fallVerticalSpeed = 0, awardedThisVisit = false;
    function inFall() { return mode === 'falling' || mode === 'fallen'; }
    function save() {
      if (inFall() || air.kind !== 'grounded') return;
      const p = seatReturn || position;
      const facing=beforeReading??look;
      try { sessionStorage.setItem(stateKey, JSON.stringify({ x: p.x, z: p.z, yaw: facing.yaw, pitch: facing.pitch })); } catch {}
    }
    function setMode(value: Mode,preserveFilm=false) {
      if (mode !== value) resetFrameWindow();
      if ((mode === 'reading' || mode === 'guide' || mode === 'fallen') && value !== mode) {
        previousFrame = performance.now();
        requestFrame();
      }
      mode = value; root.dataset.mode = value;
      entry.hidden = value !== 'paused';
      if (value !== 'exploring' && value !== 'welcome') {
        window.clearTimeout(introTimer); window.clearTimeout(hintTimer);
        delete root.dataset.arriving; hint.hidden = true;
      }
      if (value !== 'exploring') {
        if(!preserveFilm)wallFilm?.stop();
        ui.upright?.stop();
        delete root.dataset.canVault;
        pointerLock.cancel(); look.suspend();
        clearMovement(); clearPointer();
      }
      syncInputMode();
    }
    function unlock() { if (document.pointerLockElement === canvas) document.exitPointerLock(); }
    function pause() {
      if (mode === 'reading' || mode === 'guide' || mode === 'welcome' || inFall()) return;
      wallFilm?.stop();
      window.clearTimeout(interactionTimer); cancelRoute(); setMode('paused'); unlock(); save();
      enterButton.focus({ preventScroll: true });
    }
    function requestLock() {
      if (mode !== 'exploring' || ui.isOpen()) return;
      clearDrag(); clearPointer(); canvas!.focus({ preventScroll: true });
      if (document.pointerLockElement === canvas) {
        dragLook = false; syncInputMode(); beginLockedLook(); return;
      }
      look.suspend();
      if (touchInput || handsFree() || !canvas!.requestPointerLock) { dragLook = true; syncInputMode(); return; }
      dragLook = false; syncInputMode();
      // Keep the native request in the click handler's user activation.
      pointerLock.start();
    }
    function startArrival() {
      const entryFilm=root.dataset.entryFilm;
      const entryPath=root.dataset.entryPath;
      if(entryFilm){
        delete root.dataset.entryFilm;
        delete root.dataset.entryPath;
        showFilmOnSilk(entryFilm);
      } else if(entryPath){
        delete root.dataset.entryPath;
        navigateAction(entryPath, true);
      }
      root.dataset.arriving = 'true';
      introTimer = window.setTimeout(() => {
        delete root.dataset.arriving; hint.hidden = false;
        hintTimer = window.setTimeout(() => { hint.hidden = true; }, 5000);
      }, motionPreference.matches ? 0 : 950);
    }
    const welcome = createWelcomeGuide(root.querySelector<HTMLDialogElement>('[data-world-welcome]')!, signal, requestMouse => {
      if (!alive || mode !== 'guide') return;
      if (requestMouse && !document.hidden) {
        setMode('exploring');
        if (!root.dataset.entryPath) requestLock();
        startArrival();
      } else {
        setMode('paused');
        enterButton.focus({ preventScroll: true });
      }
    });
    function showWelcome() {
      if (document.hidden || root.dataset.state !== 'ready' || !welcome.showIfNew()) return false;
      setMode('guide'); unlock();
      return true;
    }
    function enter() {
      if (ui.isOpen() || mode === 'guide' || showWelcome()) return;
      setMode('exploring');
      if (root.dataset.entryPath) startArrival();
      else requestLock();
    }
    function floorAt(p: Point) { return poolFloorAt(p.x, p.z) ?? (FLOOR_HEIGHT + walkRiseAt(p.x, p.z)); }
    function tryJumpOrVault() {
      if (mode !== 'exploring' || seatedAt || ui.isOpen() || air.kind !== 'grounded') return;
      save(); cancelRoute(); look.cancelTurn(); clearAim();
      const opening = navigation.findVault(position, look.yaw);
      if (opening) {
        air.vault(position, floorAt(position), opening, floorAt(opening.landing));
        velocity.set(0, 0);
      } else {
        const floor = floorAt(position);
        if (poolDepthAt(position.x, position.z, floor) > 0) environment.disturbWater(position.x, position.z, .52);
        air.jump(floor);
      }
      delete root.dataset.canVault;
    }
    function eyePosition() {
      if(byWindow()){
        const pose=west.eye();
        if(pose)return pose;
      }
      const feet = inFall() ? fallFeet + fallVerticalSpeed * fallTime - 4.9 * fallTime * fallTime
        : air.kind === 'grounded' ? floorAt(position) : air.feet;
      const standingEye = feet + EYE_HEIGHT - air.eyeLowering;
      return { x: position.x, y: seatedAt ? position.y + SEATED_EYE_HEIGHT : standingEye, z: position.z };
    }
    function standUp(resumeMouse = false) {
      if (!seatedAt) return;
      if(borrowedLight==='snow')borrow(false);
      if(atKeyboard()){
        gallery.stool.clear(canvas!);
        delete root.dataset.pianist;
        if(scoreButton)scoreButton.hidden=true;
        standButton?.setAttribute('aria-keyshortcuts','E');
        const label=standButton?.querySelector('kbd');if(label)label.textContent='E';
        scopeButton?.setAttribute('aria-keyshortcuts','Z');
        scopeButton?.setAttribute('aria-label',en?'Telescope':'望远镜');
        relockOnTap=false;
      }
      if (magnified) scope(false);
      if(byWindow()){
        west.leave();
        scopeButton?.setAttribute('aria-label',en?'Telescope':'望远镜');
        relockOnTap=false;
      }
      position.copy(seatReturn || seatedAt.approach); position.y = FLOOR_HEIGHT;
      seatedAt = null; seatReturn = null; look.cancelTurn();
      if(beforeReading){
        if(reducedMotion)look.snap(beforeReading.yaw,beforeReading.pitch);
        else look.turnTo(beforeReading.yaw,beforeReading.pitch);
        beforeReading=undefined;
      }
      delete root.dataset.seated;
      if (standButton) standButton.hidden = true;
      clearAim();
      stance.rebase(camera.position, eyePosition());
      if (resumeMouse && restoreWalkingLock && document.pointerLockElement !== canvas) requestLock();
      restoreWalkingLock = false;
    }
    function face(item: Interaction) {
      // The displayed camera may still be between sitting and standing positions.
      const eye = eyePosition();
      const dx = item.position.x - eye.x, dy = item.position.y - eye.y, dz = item.position.z - eye.z;
      look.turnTo(Math.atan2(-dx, -dz), Math.atan2(dy, Math.hypot(dx, dz)));
    }
    function updateCamera(delta: number, speed = 0) {
      const target = byWindow()?west.zoom(wideAngle,camera.aspect):magnified ? atKeyboard()?keyZoom():3 : 1;
      if (zoom !== target) {
        zoom = reducedMotion ? target : THREE.MathUtils.lerp(zoom, target, 1 - Math.exp(-delta*13));
        if(Math.abs(zoom-target)<.003) zoom=target;
        camera.fov = 360 / Math.PI * Math.atan(Math.tan(wideAngle*Math.PI/360)/zoom);
        camera.updateProjectionMatrix(); aimDirty=true;
      }
      const eye = stance.apply(eyePosition(), delta);
      const bob = headBob && !seatedAt && air.kind === 'grounded' && speed > 0.3 ? Math.sin(walked * 8) * 0.014 * Math.min(1, speed / 2.2) : 0;
      camera.position.set(eye.x, eye.y + bob, eye.z);
      camera.rotation.set(look.pitch, look.yaw, 0, 'YXZ');
      camera.updateMatrixWorld();
      backdrop.setViewpoint(camera.position);
    }
    function aimPoint() {
      if (mode !== 'exploring' || ui.isOpen() || seatedAt || air.kind !== 'grounded') return null;
      // Loss of native lock is authoritative even before lockchange is dispatched.
      if (inputMode === 'locked') return document.pointerLockElement === canvas ? centre : null;
      if (document.pointerLockElement === canvas) return null;
      if (inputMode === 'pointer') return pointerInside ? pointerNDC : null;
      return inputMode === 'drag' || inputMode === 'touch' ? centre : null;
    }
    function findAimed() {
      const point = aimPoint();
      if (!point) return null;
      scene.updateMatrixWorld();
      return picker.pick(camera, point);
    }
    function findPondContact(point: THREE.Vector2) {
      const reach = 2.9;
      if (pondBounds.distanceToPoint(camera.position) > reach) return null;
      pondRay.setFromCamera(point, camera);
      const ray = pondRay.ray;
      if (!ray.intersectBox(pondBounds, surfacePoint) || ray.origin.distanceTo(surfacePoint) > reach) return null;
      const onWater = ray.intersectPlane(waterPlane, surfacePoint) !== null && pondBounds.containsPoint(surfacePoint)
        && ray.origin.distanceTo(surfacePoint) <= reach;
      // A petal can be within reach above the surface. The coping and lamps can also block the hand.
      const hit = picker.firstSurface(ray, onWater ? ray.origin.distanceTo(surfacePoint) : reach);
      if (hit) {
        for (let part: THREE.Object3D | null = hit.object; part; part = part.parent) {
          if (part.userData.pondPlant) return { x: hit.point.x, z: hit.point.z, prompt: lotusPrompt };
        }
        return null;
      }
      return onWater ? { x: surfacePoint.x, z: surfacePoint.z, prompt: waterPrompt } : null;
    }
    function stirAt(point: THREE.Vector2) {
      const contact = findPondContact(point);
      if (!contact) return false;
      environment.disturbWater(contact.x, contact.z, .86);
      return true;
    }
    function showInteraction() {
      aimDirty = false; lastPick = elapsed; aimed = findAimed();
      const rect = inputMode === 'pointer' ? root.getBoundingClientRect() : null;
      const screen = rect ? { x: pointerClient.x - rect.left, y: pointerClient.y - rect.top } : undefined;
      const point = aimPoint();
      if (aimed || !point) pondAim = null;
      else if (elapsed - lastPondPick >= .08) {
        pondAim = findPondContact(point); lastPondPick = elapsed;
      }
      ui.setInteraction(aimed ?? pondAim?.prompt ?? null, screen);
      root.dataset.aimed = String(Boolean(aimed || pondAim));
    }
    function activate(item: Interaction) {
      cancelRoute(); clearMovement(); selectedId = item.id; selectedUntil = elapsed + 1.35;
      item.activate?.(); lighting.sun.shadow.needsUpdate = true;
      if(item.id==='impression'){postcards.open(true);return;}
      if(item.id==='guestbook'){ui.openCabinet('letters');return;}
      if (item.id==='silk'||item.id==='slides') ambience.shutter();
      if (item.kind === 'lantern' || item.kind === 'instrument' || item.kind === 'print') return;
      if (item.kind === 'bench') {
        delete root.dataset.canVault;
        seatReturn = position.clone();
        seatedAt = item; root.dataset.seated = 'true';
        if (standButton) standButton.hidden = false;
        restoreWalkingLock = document.pointerLockElement === canvas;
        clearAim(); syncInputMode();
        if (item.sitPosition) position.copy(item.sitPosition);
        stance.rebase(camera.position, eyePosition());
        if ((item.id==='bench'||item.id==='snow')&&weather.sky==='snow') {
          // On a tall screen the regular moon view crops the branch.
          const yaw=snowSeatYaw(item);
          if(reducedMotion)look.snap(yaw,.053);
          else look.turnTo(yaw,.053);
        }
        else if (reducedMotion&&item.sitPitch!==undefined)look.snap(item.sitYaw??look.yaw,item.sitPitch);
        else if (reducedMotion) look.cancelTurn();
        else look.turnTo(item.sitYaw ?? look.yaw,item.sitPitch??.05);
        if(byWindow()){
          beforeReading={yaw:look.yaw,pitch:look.pitch};
          west.sit();
          clearPointer();dragLook=true;unlock();syncInputMode();
          scopeButton?.setAttribute('aria-label',en?'Look closer':'细看');
          ui.showToast(touchInput?(en?'Tap the book or an illustrated leaf.':'轻触诗笺或书封，可俯身细看。'):
            (en?'← → Turn  ·  Z Look closer  ·  B Book  ·  Enter Read':'← → 翻笺　Z 细看　B 翻书　回车读原文'));
          save();return;
        }
        if(atKeyboard()){
          root.dataset.pianist='true';
          if(scoreButton)scoreButton.hidden=false;
          standButton?.setAttribute('aria-keyshortcuts','Escape');
          const label=standButton?.querySelector('kbd');if(label)label.textContent='Esc';
          scopeButton?.setAttribute('aria-keyshortcuts','Space');
          scopeButton?.setAttribute('aria-label',en?'Enlarge the keys':'放大琴键');
          // The stool needs independent fingers, including when arriving
          // under native pointer lock. Stand restores the walking controls.
          gallery.stool.prepare();
          clearPointer();dragLook=true;unlock();syncInputMode();
          ui.showToast(touchInput?(en?'Touch the keys. The piano icon brings them closer.':'轻触琴键。右下角的琴键图标可拉近。'):
            (en?'Z / A / Q = C3 / C4 / C5 · Shift ♯ · Space zooms · Esc stands':'低中高三排 Z / A / Q 起 · Shift 升音 · 空格拉近 · Esc 起身'));
          return;
        }
        ui.showToast(touchInput ? (en ? 'Drag to look around. Tap Stand up to leave.' : '拖动环顾，轻触「起身」离座。')
          : (en ? 'Z to zoom · E to stand up.' : '按 Z 远眺，按 E 起身。'));
      } else {
        setMode('transition'); unlock();
        interactionTimer = window.setTimeout(() => {
          if (alive && mode === 'transition') ui.openContent(item.kind);
        }, reducedMotion ? 0 : 620);
      }
      save();
    }
    interactionAction = () => {
      const point = aimPoint();
      if (!point) return;
      const item = findAimed();
      if (item) activate(item);
      else if (!stirAt(point) && inputMode === 'locked') ui.useCentredWaymark();
    };
    // A dismissed sheet or settings dialog must not immediately
    // request a new native lock, including when dismissed with Escape.
    function backAtHand(){
      dragLook=true;relockOnTap=false;
      setMode('exploring'); canvas!.focus({preventScroll:true});
    }
    let returnToObject=false,throughLens=false;
    readingAction = (open,restore,map=false) => {
      if (inFall()) return;
      ambience.setReading(open);
      if (!cabinetOpen && open !== (mode==='reading')) ambience.rustle();
      if (open) {
        if(!map)wallFilm?.stop();
        if(mode!=='reading'){
          throughLens=magnified;
          returnToObject=restore??(mode==='transition'
            ||mode==='exploring'&&(map||cabinetOpen||touchInput||byWindow()||inputMode==='pointer'));
        }
        window.clearTimeout(interactionTimer); cancelRoute(); setMode('reading',map); unlock(); save();
      } else if (mode === 'reading') {
        if (returnToObject && !document.hidden && !ui.isOpen()) {
          backAtHand();
          if(throughLens)scope(true);
        } else {
          setMode('paused'); enterButton.focus({ preventScroll: true });
        }
        returnToObject=false;
      }
    };
    navigateAction = (id, fromGate = false) => {
      if (inFall()) return;
      if (air.kind !== 'grounded') {
        navigateOnLanding = id;
        if (mode !== 'exploring') enter();
        return;
      }
      const bench=id==='snow'?furniture.interactions.find(i=>i.id==='bench'):undefined;
      const item = bench ? {...bench,id:'snow'} : id==='projection' ? gallery.projection : id==='garden-light'
        ? gardenBank(canvas!.clientWidth/canvas!.clientHeight,EYE_HEIGHT)
        : furniture.interactions.find(item => item.id === id || item.kind === id);
      const approach = item?.approach ?? (id === 'sunwheel' ? { x: 25.2, z: 5 } : null);
      if (!approach) return;
      standUp(); cancelRoute();
      const path = navigation.findPath(position, approach, (x,z) => poolFloorAt(x,z) === null);
      if (!path.length) {
        setMode('paused'); ui.showToast(en ? 'There is no clear path from here. Return to Cloudwatch Landing and try again.' : '这里暂时没有通路，可以先回到候云台。'); return;
      }
      route = path; destination = item ?? null; root.dataset.guided = 'true';
      const label = id==='snow' ? (en?'the tea pavilion':'临云茶榭')
        : id==='pillow' ? (en?'the west window':'西窗')
        : id==='tiles' ? (en?'the Go pavilion':'松下棋亭')
        : id==='piano-seat' ? (en?'the keyboard':'照影轩琴前')
        : en ? (item?.labelEn.toLowerCase() ?? 'Sunwheel Terrace') : (item?.label ?? '日轮台');
      // Invitations can take half a minute to walk. Leave the visitor's
      // cursor free while the camera guides them, including after the
      // first-visit introduction. In-world directions keep native lock.
      if (fromGate || id==='snow' || id==='pillow' || id==='projection') {
        if(mode!=='exploring')setMode('exploring');
        dragLook = true;
        canvas!.focus({preventScroll:true});
        syncInputMode();
      } else enter();
      if(id!=='projection'||path.length>3)ui.showToast(en ? `Walking to ${label}. Look around or move to take control.` : `向${label}走去。转动视线或自行走动即可接管。`);
    };
    teleportAction = (target) => {
      if (inFall()||mode==='guide'||mode==='welcome'||mode==='transition') return false;
      const named = typeof target === 'string';
      const requested = !named ? target : target==='landing' ? spawn : target==='sunwheel' ? {x:25.2,z:5}
        : furniture.interactions.find(item=>item.id===target)?.approach;
      if(!requested)return false;
      const p = named ? navigation.nearest(requested,.8) : requested;
      if(!p)return false;
      const floor=floorAt(p);
      if(!teleportableGround(p,floor,navigation,poolFloorAt(p.x,p.z)!==null,EYE_HEIGHT))return false;
      const {yaw,pitch}=look;
      window.clearTimeout(interactionTimer);
      borrow(false);standUp();cancelRoute();clearMovement();clearPointer();air.reset();
      delete root.dataset.canVault;
      position.set(p.x,floor,p.z);
      look.snap(yaw,pitch);
      stance.reset();
      returnToObject=true;throughLens=false;
      updateCamera(1);requestFrame();save();
      // The map closes through the usual reading flow. It restores a free
      // cursor; the existing Lock mouse button is the explicit way back.
      return true;
    };
    const resetToLanding = () => {
      borrow(false);
      window.clearTimeout(interactionTimer);
      if (mode === 'transition') setMode('paused');
      standUp(); cancelRoute(); clearMovement(); air.reset(); delete root.dataset.canVault;
      position.set(spawn.x, FLOOR_HEIGHT, spawn.z); look.snap(0, arrivalPitch); stance.reset();
      updateCamera(1); save();
    };
    const returned = en ? 'Back at Cloudwatch Landing.' : '已回到候云台。';
    resetAction = () => {
      if (inFall()) return;
      resetToLanding();
      ui.showToast(returned);
    };
    function returnFromClouds() {
      if (mode !== 'fallen') return;
      const key = 'mountain-study:achievement:first-fall';
      let first = !awardedThisVisit;
      try {
        first = first && !localStorage.getItem(key);
        if (first) localStorage.setItem(key, '1');
      } catch { /* The visit flag also works without persistent storage. */ }
      awardedThisVisit = true;
      if (first) achievementUntil = performance.now() + 3400;
      fallDialog?.close();
      setMode('paused');
      resetToLanding();
      enter();
      // Conceal the last frame below the rim while the landing is redrawn.
      // Keep mouse capture in the button's original activation event.
      if (!motionPreference.matches) {
        root.querySelector('.mw-vignette')?.animate(
          [{ backgroundColor: '#fae8ce' }, { backgroundColor: 'transparent' }],
          { duration: 520, easing: 'ease-out' },
        );
      }
      if (first) ui.showToast(en ? 'A Flying Leap of Three Thousand Feet' : '飞人直下三千尺', 'achievement');
      else ui.showToast(returned);
    }
    fallDialog?.addEventListener('cancel', event => {
      event.preventDefault();
      returnFromClouds();
    }, { signal });
    respawnButton?.addEventListener('click', returnFromClouds, { signal });
    function savePreferences() {
      try { localStorage.setItem('mountain-first-person:preferences', JSON.stringify({
        hour:hourSelect?.value, weather:weatherSelect?.value, quality:qualitySelect.value,
        music:trackVolume?.valueAsNumber, nature:natureVolume?.valueAsNumber,
        sensitivity, headBob, guideLabels:guideLabelsInput.checked, immersive:immersive.checked,
      })); } catch {}
    }
    qualitySelect.addEventListener('change', () => {
      pipeline.setQuality(qualitySelect.value as RenderQuality); qualityAdjustments = 0; resetFrameWindow(); savePreferences();
      requestFrame();
    }, { signal });
    sensitivityInput.addEventListener('input', () => { sensitivity = Number(sensitivityInput.value); savePreferences(); }, { signal });
    bobInput.addEventListener('change', () => { headBob = bobInput.checked && !reducedMotion; savePreferences(); }, { signal });
    guideLabelsInput.addEventListener('change', () => {
      syncGuideVisibility();
      savePreferences();
    }, { signal });
    settingsButton.addEventListener('click', () => {
      if (mode !== 'exploring' && mode !== 'paused') return;
      resumeAfterSettings = mode === 'exploring';
      if (resumeAfterSettings) {
        // Touch visitors reach the shutter through this panel. Keep the
        // composition they had in the telescope until a photograph is taken.
        const usingLens=magnified;
        pause();
        if(usingLens)scope(true);
      }
      settings.showModal();
    }, { signal });
    root.querySelector('[data-guide-again]')?.addEventListener('click', () => {
      settings.close();
      setMode('guide');
      unlock();
      welcome.show();
    }, { signal });
    function finishSettings(){
      settings.close();
      if(resumeAfterSettings&&!document.hidden&&mode==='paused'&&!ui.isOpen())backAtHand();
      else settingsButton.focus({preventScroll:true});
    }
    root.querySelector('[data-world-settings-close]')!.addEventListener('click',finishSettings,{signal});
    settings.addEventListener('cancel',event=>{event.preventDefault();finishSettings()},{signal});
    enterButton.addEventListener('click', enter, { signal });
    standButton?.addEventListener('click', () => {
      if (mode === 'exploring' && seatedAt) { standUp(true); canvas!.focus({ preventScroll: true }); }
    }, { signal });
    scoreButton?.addEventListener('click',()=>{
      if(mode==='exploring'&&atKeyboard()&&!settings.open&&!ui.isOpen())ui.openCabinet('piano','library');
    },{signal});
    immersive.addEventListener('change', () => {
      syncGuideVisibility(); savePreferences();
      if (mode === 'exploring') canvas!.focus({ preventScroll: true });
    }, { signal });
    lockButton?.addEventListener('click', requestLock, { signal });
    document.addEventListener('pointerlockchange', () => {
      const locked = document.pointerLockElement === canvas;
      const wasLocked = hadPointerLock;
      hadPointerLock = locked;
      wallFilm?.setPointerLocked?.(locked);
      if (locked) {
        if (mode === 'welcome') return;
        clearDrag(); clearPointer();
        if (!alive || ui.isOpen() || mode !== 'exploring') {
          look.suspend(); syncInputMode(); document.exitPointerLock(); return;
        }
        beginLockedLook(); dragLook = false; relockOnTap = false;
      } else {
        // Releasing the walking mouse at the stool must not cancel the
        // seated camera's turn from the cushion to the music rest.
        const screening=wallFilm?.active()??false;
        if((handsFree()||screening)&&mode==='exploring')look.end('locked');
        else look.suspend();
        dragLook = true;
        if (wasLocked) relockOnTap = true;
        if (wasLocked && mode === 'exploring') {
          if(screening){relockOnTap=false;lastFilmUnlock=performance.now();}
          else if(handsFree())relockOnTap=false;
          else if (seatedAt && !immersive.checked) lastSeatUnlock = performance.now();
          else pause();
        }
        clearDrag(); clearPointer();
      }
      syncInputMode();
    }, { signal });
    function eventTime(event: Event) {
      // Older engines use epoch timestamps; keep input and performance.now on one clock.
      return event.timeStamp > performance.timeOrigin ? event.timeStamp - performance.timeOrigin : event.timeStamp;
    }
    document.addEventListener('mousemove', event => {
      if (mode !== 'exploring' || document.pointerLockElement !== canvas || ui.isOpen()) return;
      if (!look.sample('locked', event.movementX, event.movementY, eventTime(event), performance.now(), sensitivity/zoom)) return;
      if (route.length) {
        // Tiny mouse tremors used to strand the visitor mid-route. Count net
        // travel so a slow turn still takes over, even in one-pixel packets.
        guideDriftX += event.movementX;
        guideDriftY += event.movementY;
        if (Math.hypot(guideDriftX, guideDriftY) < 4) return;
      }
      cancelRoute();
    }, { signal });
    canvas.addEventListener('pointerdown', event => {
      edgeLookArmed = false;
      rememberMouse(event);
      // The pause overlay passes the exposed scene through to this canvas.
      if (mode === 'paused' && !ui.isOpen() && event.pointerType === 'mouse' && event.button === 0) {
        relockOnTap = true; touchInput = false; root.dataset.touch = 'false'; enter(); return;
      }
      if (mode !== 'exploring' || ui.isOpen() || (event.button !== 0 && event.button !== 2)) return;
      canvas.focus({ preventScroll: true });
      if (document.pointerLockElement === canvas) { if (event.button === 0) interactionAction(); return; }
      trackPointer(event);
      if(atKeyboard()&&gallery.stool.down(event,canvas,camera)){
        event.preventDefault();return;
      }
      if (!dragLook && !touchInput) return;
      if (press) return;
      press = new DragLookGesture(event.pointerId, event.clientX, event.clientY, event.pointerType === 'touch' ? 'touch' : 'drag');
      look.begin(press.source, eventTime(event));
      syncInputMode();
      canvas.setPointerCapture(event.pointerId);
    }, { signal });
    function dragMove(event: PointerEvent) {
      if (!press || press.id !== event.pointerId || mode !== 'exploring' || document.pointerLockElement === canvas || ui.isOpen()) return;
      const { dx, dy } = press.move(event.clientX, event.clientY);
      if (look.sample(press.source, dx, dy, eventTime(event), performance.now(), sensitivity/zoom)) cancelRoute();
      syncInputMode();
    }
    canvas.addEventListener('pointermove', event => {
      if(atKeyboard()&&gallery.stool.move(event,canvas,camera))return;
      if (!press && event.pointerType === 'mouse' && document.pointerLockElement !== canvas &&
          (!pointerInside || event.clientX !== pointerClient.x || event.clientY !== pointerClient.y)) edgeLookArmed = true;
      trackPointer(event); dragMove(event);
    }, { signal });
    canvas.addEventListener('pointerleave', clearPointer, { signal });
    canvas.addEventListener('pointerup', event => {
      if(atKeyboard()&&gallery.stool.up(event.pointerId))return;
      if (!press || press.id !== event.pointerId) return;
      trackPointer(event);
      dragMove(event);
      const tap = !press.moved && event.button === 0, mouse = press.source === 'drag';
      clearDrag();
      if (!tap) return;
      if(byWindow()){
        const hit=pointerToNDC(event.clientX,event.clientY,canvas.getBoundingClientRect());
        if(hit)west.tap(camera,hit.x,hit.y);
        return;
      }
      if(atKeyboard()){
        const hit=pointerToNDC(event.clientX,event.clientY,canvas.getBoundingClientRect());
        if(hit){
          const item=picker.pick(camera,pointerNDC.set(hit.x,hit.y));
          if(item&&(item.id==='piano-roll'||item.id==='etude'||item.id==='dream'))activate(item);
        }
        return;
      }
      showInteraction();
      if (!mouse) {
        const rect = canvas.getBoundingClientRect();
        const touch = pointerToNDC(event.clientX, event.clientY, rect);
        if (!aimPoint() || !touch) return;
        const point = pointerNDC.set(touch.x, touch.y);
        // Honour the actual fingertip first. A broad tap on the dot or
        // the separate action button still reaches the centred object.
        const item = picker.pick(camera, point);
        if (item) { activate(item); return; }
        if (stirAt(point)) return;
        if (aimed && Math.hypot(touch.x * rect.width, touch.y * rect.height) <= 80) activate(aimed);
        return;
      }
      if (typeof canvas.requestPointerLock === 'function' && (relockOnTap || seatedAt)) {
        requestLock(); return;
      }
      if (aimed) { activate(aimed); return; }
      const point = aimPoint();
      if (point && stirAt(point)) return;
      if (typeof canvas.requestPointerLock === 'function') requestLock();
    }, { signal });
    const endDrag = (event: PointerEvent) => {
      if(atKeyboard())gallery.stool.up(event.pointerId);
      if (event.pointerId === press?.id) clearDrag();
    };
    canvas.addEventListener('pointercancel', endDrag, { signal });
    canvas.addEventListener('lostpointercapture', endDrag, { signal });
    canvas.addEventListener('contextmenu', event => event.preventDefault(), { signal });
    canvas.addEventListener('webglcontextlost', event => {
      event.preventDefault(); window.clearTimeout(interactionTimer);
      cancelRoute(); setMode('paused'); teardown();
      failWorld('The graphics context was lost. Reload the page to restart the study.');
    }, { signal });
    function updateStick(event: PointerEvent) {
      const rect = stick.getBoundingClientRect();
      const x = (event.clientX - rect.left - rect.width / 2) / 39;
      const y = (event.clientY - rect.top - rect.height / 2) / 39;
      const length = Math.max(1, Math.hypot(x, y));
      joystick.set(x / length, -y / length);
      stickThumb.style.transform = `translate(calc(-50% + ${joystick.x * 29}px), calc(-50% - ${joystick.y * 29}px))`;
    }
    stick.addEventListener('pointerdown', event => {
      if (mode !== 'exploring') return;
      event.preventDefault(); stickPointer = event.pointerId; cancelRoute(); look.cancelTurn();
      stick.setPointerCapture(event.pointerId); updateStick(event);
    }, { signal });
    stick.addEventListener('pointermove', event => { if (mode === 'exploring' && event.pointerId === stickPointer) updateStick(event); }, { signal });
    const endStick = (event: PointerEvent) => {
      if (event.pointerId !== stickPointer) return;
      stickPointer = null; joystick.set(0, 0); stickThumb.style.transform = 'translate(-50%, -50%)';
    };
    stick.addEventListener('pointerup', endStick, { signal });
    stick.addEventListener('pointercancel', endStick, { signal });
    stick.addEventListener('lostpointercapture', endStick, { signal });
    // A second finger can jump while the first still holds the walking stick.
    jumpButton.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      event.preventDefault(); tryJumpOrVault();
    }, { signal });
    jumpButton.addEventListener('click', event => {
      if (event.detail === 0) tryJumpOrVault();
    }, { signal });
    window.addEventListener('keydown', event => {
      const target=event.target;
      const editing=target instanceof HTMLElement &&
        (target.isContentEditable||/^(INPUT|SELECT|TEXTAREA|IFRAME)$/.test(target.tagName));
      // A deliberate seat owns the letters before map, walk, scope or film.
      // Keyup always runs below, even after focus or a modifier has changed.
      if(atKeyboard()&&mode==='exploring'&&!settings.open&&!ui.isOpen()){
        if(event.defaultPrevented||editing||event.isComposing||event.key==='Process'||event.ctrlKey||event.metaKey||event.altKey)return;
        if(gallery.stool.type(event,canvas!)){if(event.key!=='Shift')event.preventDefault();return;}
        if(event.code==='Escape'){
          event.preventDefault();
          if(!event.repeat)standUp(false);
          return;
        }
        if(event.code==='Space'&&!(target instanceof HTMLButtonElement)){
          event.preventDefault();if(!event.repeat)scope(!magnified);
          return;
        }
      }
      if(event.code==='KeyM'&&!settings.open&&!editing&&!event.isComposing&&
        !event.ctrlKey&&!event.metaKey&&!event.altKey&&!event.shiftKey&&
        (ui.isMapOpen?.()||(mode==='exploring'&&!ui.isOpen()))){
        event.preventDefault();
        if(!event.repeat)ui.toggleMap?.();
        return;
      }
      if (settings.open || mode === 'guide' || mode === 'reading') return;
      if (event.code === 'KeyI' && mode === 'exploring' && !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey) {
        immersive.checked = !immersive.checked; syncGuideVisibility(); savePreferences(); return;
      }
      if (event.code === 'KeyH' && mode === 'exploring' && !hint.hidden) { hint.hidden = true; return; }
      if (ui.isOpen() || event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement || event.ctrlKey || event.metaKey || event.altKey) return;
      if (wallFilm?.active() && (wallFilm.handleKey(event) ||
        (event.code==='Escape'&&performance.now()-lastFilmUnlock<250))) return;
      if (event.code === 'Escape' && mode === 'exploring' && seatedAt && !immersive.checked && (document.pointerLockElement === canvas || performance.now() - lastSeatUnlock < 180)) {
        if (document.pointerLockElement === canvas) unlock();
        return;
      }
      if (event.code === 'Escape') { if (mode === 'exploring' || mode === 'transition') pause(); return; }
      if (mode !== 'exploring') return;
      if(byWindow()&&west.type(event)){event.preventDefault();return;}
      if (event.code === 'Space') {
        if (event.target !== canvas && event.target !== document.body && event.target !== document.documentElement && event.target !== window) return;
        event.preventDefault();
        if (!event.repeat) tryJumpOrVault();
        return;
      }
      if (event.code === 'KeyZ') { event.preventDefault(); if (!event.repeat) scope(!magnified); return; }
      if (event.code === 'KeyP') { event.preventDefault(); if (!event.repeat) postcards.open(); return; }
      if (event.code === 'KeyE') { event.preventDefault(); if (!event.repeat) { if (seatedAt) standUp(true); else interactionAction(); } return; }
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight'].includes(event.code)) {
        if (seatedAt && ['KeyW','KeyA','KeyS','KeyD'].includes(event.code)) standUp(true);
        event.preventDefault(); keys.add(event.code); cancelRoute(); look.cancelTurn();
      }
    }, { signal });
    window.addEventListener('keyup', event => {
      keys.delete(event.code);
      if(atKeyboard()&&mode==='exploring')gallery.stool.type(event,canvas!);
    }, { signal });
    window.addEventListener('blur', () => {
      clearMovement();
      if(mode!=='exploring')return;
      if(!wallFilm?.active()){pause();return;}
      // Clicking a control inside a cross-origin iframe also blurs our
      // window. Let focus settle; don't pause the courtyard or unmount it.
      window.clearTimeout(blurTimer);
      blurTimer=window.setTimeout(()=>{
        if(!alive||mode!=='exploring'||!wallFilm?.active()||wallFilm.hasFrameFocus())return;
        if(document.hidden||!document.hasFocus())freeFilmPointer();
      },0);
    }, { signal });
    document.addEventListener('visibilitychange', () => {
      clearMovement();
      if (document.hidden) {
        save();
        if (mode === 'exploring') {
          if (wallFilm?.active()) freeFilmPointer(); else pause();
        }
      }
      else requestFrame();
      previousFrame = performance.now();
    }, { signal });
    suspendAction = () => {
      save(); clearMovement();
      if(wallFilm?.active())freeFilmPointer();else pause();
      ambience.setHidden(true);
    };
    resumeAction = () => {
      clearMovement(); previousFrame = performance.now(); lastRender = 0;
      quietRoom();
      requestFrame();
    };

    function resize() {
      const rect = canvas!.getBoundingClientRect(); pipeline.resize(rect.width, rect.height);
      requestFrame();
      clearPointer();
    }
    const resizeObserver = new ResizeObserver(resize); resizeObserver.observe(canvas); resize();
    resources.unshift(() => resizeObserver.disconnect());
    updateCamera(1);
    vapour.update(0,lighting.hour,weather.air,camera.position);
    pavilion.update(0, camera.position, lighting.night, true);
    tray.update(camera.position);
    gallery.update(0, camera.position, lighting.night, true);
    scene.updateMatrixWorld(true);
    let shaderFailed = false;
    renderer.debug.onShaderError = (gl, program, vertex, fragment) => {
      shaderFailed = true; console.error('Mountain study material could not compile:', gl.getProgramInfoLog(program), gl.getShaderInfoLog(vertex), gl.getShaderInfoLog(fragment));
    };
    stopWorld = () => {
      save(); window.clearTimeout(interactionTimer); window.clearTimeout(introTimer); window.clearTimeout(hintTimer); window.clearTimeout(blurTimer); cancelAnimationFrame(frame);
      wallFilm?.stop();
      pointerLock.cancel(); look.suspend(); clearMovement(); unlock();
    };
    // Start shader preparation immediately. The first frame needs the painted ridgeline;
    // cabinet artwork, finer surface textures and the full sky can finish independently.
    void Promise.allSettled([finishes.ready, environment.assetsReady, furniture.assetsReady, backdrop.ready]);
    await layingOut('正在点亮檐灯…','Lighting the lanterns…');
    if (!alive || resourcesDisposed) return;
    await Promise.all([pipeline.compile(), waitForOptionalAsset(backdrop.firstPaint, 1500)]);
    if (!alive || resourcesDisposed) return;
    await layingOut('正在展开山色…','Unfolding the landscape…');
    if (!alive || resourcesDisposed) return;
    pipeline.render(0);
    if (shaderFailed) throw new Error('A scene material shader could not compile.');
    updateProgressBar(100);
    ui.setReady(); ui.setSound(ambience.enabled);
    root.querySelector<HTMLElement>('[data-world-arrival]')!.hidden = true;
    stage.inert = false;
    hadPointerLock = document.pointerLockElement === canvas;
    dragLook = !hadPointerLock;
    setMode(ui.isOpen() ? 'reading' : document.hidden ? 'paused' : 'exploring');
    if (!ui.isOpen() && !document.hidden && !showWelcome()) {
      canvas.focus({ preventScroll: true });
      if (hadPointerLock) beginLockedLook();
      startArrival();
    } else { unlock(); }

    function tick(now: number) {
      frame = 0;
      if (!alive) return;
      // The scroll completely covers the canvas. Resume on return via setMode.
      if (mode === 'fallen') return;
      if (mode === 'reading' || mode === 'guide') {
        // Keep the last courtyard image behind the reader. A resize may repaint
        // it once, but a long article should not keep the GPU or scene clock busy.
        if (!document.hidden){
          if(aperture)gallery.frame(camera,aperture.clientWidth,canvas!.clientHeight,()=>{
            backdrop.setViewpoint(camera.position);
            pipeline.render(0);
          });
          else pipeline.render(0);
          if(aperture)backdrop.setViewpoint(camera.position);
        }
        return;
      }
      requestFrame();
      if (document.hidden) { previousFrame = now; return; }
      const minimumInterval = mode === 'paused' || mode === 'welcome' ? 33 : 0;
      if (now - lastRender < minimumInterval) return;
      const rawDelta = (now - previousFrame) / 1000;
      const delta = Math.min(0.04, Math.max(0.001, rawDelta));
      previousFrame = now; lastRender = now;
      elapsed += delta;
      const continuingFall = mode === 'falling';
      let speed = 0;
      if (mode === 'exploring') {
        if (inputMode === 'pointer' && edgeLookArmed && pointerInside && !press && !handsFree() && !route.length) {
          const pan = edgeTurn(pointerNDC.x), tilt = edgeTurn(pointerNDC.y);
          if (pan || tilt) {
            look.rotate(-pan * delta * 1.8 * sensitivity / zoom, tilt * delta * 1.15 * sensitivity / zoom);
            cancelRoute();
          }
        }
        look.rotate((Number(keys.has('ArrowLeft')) - Number(keys.has('ArrowRight'))) * delta * 1.45 / zoom,
          (Number(keys.has('ArrowUp')) - Number(keys.has('ArrowDown'))) * delta * 1.05 / zoom);
        let forward = Number(keys.has('KeyW')) - Number(keys.has('KeyS')) + joystick.y;
        let right = Number(keys.has('KeyD')) - Number(keys.has('KeyA')) + joystick.x;
        if (Math.abs(forward) + Math.abs(right) > 0.01) standUp();
        let movement = movementDirection(look.yaw, forward, right);
        let pace = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 3.6 : 2.2;
        const guided = route.length > 0 && !seatedAt;
        if (guided) {
          let next = route[0];
          if (Math.hypot(next.x - position.x, next.z - position.z) < 0.055) { route.shift(); next = route[0]; }
          if (next) {
            const dx = next.x - position.x, dz = next.z - position.z, distance = Math.hypot(dx, dz);
            movement = { x: dx / distance, z: dz / distance }; pace = Math.min(2, distance / delta);
            look.turnTo(Math.atan2(-dx, -dz), -0.035);
          } else {
            if (destination?.id==='projection'){
              face(destination);
              destination.activate?.();
            } else if (destination?.id==='snow'){
              borrow('snow');
              activate(destination);
            } else if (destination?.id === 'piano-seat' || destination?.id === 'pillow') {
              // This walk is requested explicitly from the programme.
              // The normal manual approach still leaves sitting optional.
              activate(destination);
            } else if (destination) {
              face(destination);
              // A keyboard visitor can use E at the end of an unlocked
              // walk. The first deliberate pointer movement takes over.
              if (inputMode === 'pointer') {
                edgeLookArmed = false;
                handAtRest = true;
                syncInputMode();
              }
              const prompt = touchInput ? (en ? 'Tap the object prompt.' : '轻触物件提示。') : (en ? `Press E · ${destination.labelEn}` : `按 E ${destination.label}。`);
              if(destination.id==='garden-light'){
                borrow(true);
                ui.showToast(en?'16:37 · Time returns as you leave the pond.':'一刻斜阳，走远了便还给园博苑。');
              }else ui.showToast(prompt,'arrival');
            }
            cancelRoute(); movement = { x: 0, z: 0 }; velocity.set(0, 0);
          }
        }
        look.advance(rawDelta);
        if (!guided) movement = movementDirection(look.yaw, forward, right);
        if (air.kind === 'vault') {
          air.advanceVault(position, delta);
        } else if (!seatedAt) {
          const damping = guided ? 1 : 1 - Math.exp(-delta * 14);
          velocity.x = THREE.MathUtils.lerp(velocity.x, movement.x * pace, damping);
          velocity.y = THREE.MathUtils.lerp(velocity.y, movement.z * pace, damping);
          const jumping = air.kind === 'jump';
          const next = navigation.move(position, velocity.x * delta, velocity.y * delta, !guided, jumping ? air.feet + STANDING_HEAD : -Infinity);
          const distance = Math.hypot(next.x - position.x, next.z - position.z);
          const lastFloor = floorAt(position);
          const wasWet = poolDepthAt(position.x, position.z, jumping ? air.feet : lastFloor) > 0;
          position.x = next.x; position.z = next.z;
          const supported = navigation.hasFloor(next.x, next.z);
          const dropping = jumping
            ? air.advanceJump(delta, supported ? floorAt(next) : null, navigation.ceilingAt(next.x, next.z))
            : !supported;
          if (!jumping) { speed = distance / delta; walked += distance; }
          const wet = poolDepthAt(next.x, next.z, air.kind === 'jump' ? air.feet : floorAt(next)) > 0;
          if (!wet) wadingStride = 0;
          else if (!wasWet) {
            environment.disturbWater(next.x, next.z, jumping ? 1 : .68);
            wadingStride = 0;
          } else if (!jumping) {
            wadingStride += distance;
            if (wadingStride >= .52) {
              environment.disturbWater(next.x, next.z, Math.min(.84, .43 + speed * .11));
              wadingStride %= .52;
            }
          }
          if (dropping) {
            fallFeet = jumping ? air.feet : lastFloor;
            fallVerticalSpeed = jumping ? air.verticalSpeed : 0;
            fallTime = 0; fallDX = velocity.x; fallDZ = velocity.y;
            air.reset();
            cancelRoute(); clearAim(); setMode('falling'); unlock(); fallDialog?.showModal();
          }
        }
        if (air.kind === 'grounded' && !inFall()) {
          if (navigateOnLanding) navigateAction(navigateOnLanding);
          if (!seatedAt && elapsed - lastVaultCheck >= .10) {
            lastVaultCheck = elapsed;
            if (navigation.findVault(position, look.yaw)) root.dataset.canVault = 'true';
            else delete root.dataset.canVault;
          }
        }
      }
      if (continuingFall) {
        const dt = Math.min(.12, Math.max(0,rawDelta));
        fallTime += dt; position.x += fallDX*dt; position.z += fallDZ*dt;
        if (fallTime >= (motionPreference.matches ? .12 : 1.15)) {
          setMode('fallen');
          respawnButton?.focus({ preventScroll: true });
        }
      }
      updateCamera(Math.min(0.05, Math.max(0, rawDelta)), speed);
      const place = describePlace(position.x, position.z), indoor = place.indoor;
      if(borrowedLight===true&&!besidePool(position.x,position.z))borrow(false);
      // Clouds keep the same pace across frame rates. A preference change freezes the current view.
      const landscapeDelta = motionPreference.matches ? 0 : Math.min(.25, Math.max(0, rawDelta));
      landscapeTime += landscapeDelta;
      weather.update(landscapeTime,delta,lighting.night,motionPreference.matches);
      environment.update(landscapeTime, landscapeDelta, indoor, motionPreference.matches, camera.position);
      wind.value = landscapeTime;
      if(root.dataset.weather!==weather.sky)root.dataset.weather=weather.sky;
      lighting.update(delta, backdrop, motionPreference.matches, weather.air);
      vapour.update(landscapeTime,lighting.hour,weather.air,camera.position);
      pavilion.update(landscapeTime, camera.position, lighting.night, motionPreference.matches);
      winter.update(landscapeTime,landscapeDelta,camera.position,weather.air.snow,seatedAt?.id==='bench'||seatedAt?.id==='snow',motionPreference.matches,lighting.night);
      tray.update(camera.position);
      west.update(camera.position,delta,motionPreference.matches);
      gallery.update(landscapeTime, camera.position, lighting.night, motionPreference.matches);
      if (wallFilm?.active() && Math.hypot(camera.position.x - LANTERN_HOUSE.x, camera.position.z - LANTERN_HOUSE.z) > 12) wallFilm.stop();
      wallFilm?.update(camera, canvas!.clientWidth, canvas!.clientHeight, gallery.screenReady?.() ?? false, pointerLock.active);
      backdrop.update(landscapeTime);
      const highlighted = elapsed < selectedUntil ? selectedId : mode === 'exploring' ? aimed?.id ?? null : null;
      furniture.update(elapsed, delta, highlighted);
      if (elapsed < selectedUntil) lighting.sun.shadow.needsUpdate = true;
      ambience.update(indoor, speed, delta, camera.position, look.yaw, lighting.night,
        weather.air.rain,weather.shelterAt(position.x,camera.position.y,position.z));
      if (aimDirty || elapsed - lastPick > 0.075) showInteraction();
      if (mode === 'exploring' && !seatedAt && !magnified) ui.updateWaymarks(camera, furniture.interactions, aimed?.id, Math.abs(position.x) > VERANDA_RIM.outer);
      if (seatedAt?.id === 'listening-seat') ui.setLocation('凭栏听山', 'Listening to the hills');
      else if(byWindow())ui.setLocation('西窗 · 枕书','West window');
      else if(atKeyboard())ui.setLocation('照影轩 · 琴前','Lantern House · At the keyboard');
      else if (seatedAt?.id === 'window-seat') ui.setLocation('照影轩 · 窗下', 'Lantern House · Window seat');
      else if(borrowedLight==='snow')ui.setLocation('临云茶榭 · 雪词','Tea Pavilion · A Song of Snow');
      else if (seatedAt) ui.setLocation('临崖小坐', 'Among the clouds');
      else if(borrowedLight)ui.setLocation('庭中荷池 · 16:37','Lotus Pond · 16:37');
      else ui.setLocation(place.name, place.nameEn);
      pipeline.render(delta);
      if (elapsed - lastSave > 5) { lastSave = elapsed; save(); }
      if (mode === 'exploring' && qualityAdjustments < 3 && rawDelta > 0) {
        sampledTime += Math.min(rawDelta, .25); frameSamples++;
        if (rawDelta > .029) slowFrames++;
        // A short wall-clock window also works at very low frame rates. A single GC
        // pause or a return from a background tab cannot move the pixel budget.
        if (sampledTime >= 1.4 && frameSamples >= 8) {
          if (slowFrames >= frameSamples * .70 && pipeline.easeResolution()) qualityAdjustments++;
          resetFrameWindow();
        }
      }
    }
    previousFrame = performance.now(); loopStarted = true; requestFrame();
  } catch (error) {
    teardown();
    if (alive) {
      console.error('The mountain study could not open:', error);
      failWorld(error instanceof Error ? error.message : 'The 3D scene could not start.');
    }
  }
}
