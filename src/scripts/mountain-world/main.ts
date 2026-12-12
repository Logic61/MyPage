import * as THREE from 'three';
import type { createAmbience } from './music';
import { createEnvironment } from './environment';
import { prepareCourtyardModels } from './blender-assets';
import { requestModelFiles } from './model-downloads';
import { createFurnishings } from './furnishings';
import { createSurfaceLibrary } from './materials';
import type { PreparedSurfaces } from './surface-pixels';
import { createNavigation, type Point } from './navigation';
import { AerialMotion, STANDING_HEAD } from './aerial-motion';
import { createWorldUI } from './ui';
import { fitMetalwork } from './court-metalwork';
import { fitTimberJoints } from './timber-joints';
import { plantTerraces } from './terrace-garden';
import { dressCourt } from './court-light';
import { createStudyLighting } from './lighting';
import { createLandscapeBackdrop } from './landscape-backdrop';
import type { EntryArt } from './entry-art';
import { createStudyRenderer, type RenderQuality } from './rendering';
import { createInteractionPicker, movementDirection, FLOOR_HEIGHT, EYE_HEIGHT, SEATED_EYE_HEIGHT } from './first-person';
import { CHESS_PAVILION, EAST_BRIDGE, GALLERY, NORTH_HALL_FRONT, NORTH_HALL_SETBACK, TEA_PAVILION, WING, chessRiseAt, walkRiseAt } from './hall-terrace';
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
  if (chessRiseAt(x,z)>=CHESS_PAVILION.rise-.004)
    return { name: '松下棋亭', nameEn: 'Pine Chess Pavilion', indoor: false };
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
  modelFiles?: ReturnType<typeof requestModelFiles>) {
  const canvas = root.querySelector<HTMLCanvasElement>('#mountain-canvas');
  const configElement = document.getElementById('mountain-world-config');
  if (!canvas || !configElement) { entryLock?.dispose(); return; }
  const pointerLock = entryLock ?? createCourtyardMouseLock(root, canvas);
  const config: WorldConfig = JSON.parse(configElement.textContent || '{}');
  const en = config.isEn;
  const abort = new AbortController(), { signal } = abort;
  const musicPreferenceKey = 'mountain-study:music';

  let alive = true, teardown = () => {};
  let suspendAction = () => {}, resumeAction = () => {};
  let interactionAction = () => {}, resetAction = () => {};
  let navigateAction = (_id: string) => {}, readingAction = (_open: boolean) => {};
  let visitorPose: () => { x: number; z: number; yaw: number } | null = () => null;
  const ui = createWorldUI(root, config, {
    onInteract: () => interactionAction(), onReset: () => resetAction(),
    onSound: () => {
      const playing = ambience.toggle();
      try { localStorage.setItem(musicPreferenceKey, playing ? 'on' : 'off'); } catch {}
      return playing;
    }, onNavigate: id => navigateAction(id),
    onReadingChange: open => readingAction(open), getPose: () => visitorPose(),
  });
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
  document.addEventListener('visibilitychange', () => ambience.setHidden(document.hidden), { signal });
  ambience.setHidden(document.hidden);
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
    const surfaces = createSurfaceLibrary(pixels); resources.unshift(() => surfaces.dispose());
    // A transfer making progress can finish on a slower connection. Individual
    // stalled transfers fall back independently; this also bounds decoder waits.
    await waitForOptionalAsset(models.ready, 24000);
    if (!alive || resourcesDisposed) return;
    models.finishLoading();
    const environment = createEnvironment(scene, surfaces, en, models.parts); resources.unshift(() => environment.dispose());
    const furniture = createFurnishings(scene, en, surfaces, models.parts); resources.unshift(() => furniture.dispose());
    const wind = { value: 0 };
    resources.unshift(plantTerraces(environment.root, environment.colliders, wind, coarse));
    resources.unshift(fitMetalwork(environment.root, wind, Boolean(models.parts.architecture), Boolean(models.parts.hall)));
    resources.unshift(fitTimberJoints(environment.root));
    const finishes = dressCourt(scene, config.base, Boolean(models.parts.fabric && models.parts.hall && models.parts.architecture));
    resources.unshift(() => finishes.dispose());
    const lighting = createStudyLighting(scene, coarse); resources.unshift(() => lighting.dispose());
    lighting.sun.shadow.autoUpdate = false; lighting.sun.shadow.needsUpdate = true;
    const pipeline = createStudyRenderer(renderer, scene, camera, coarse, lighting.sun); resources.unshift(() => pipeline.dispose());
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
    let achievementUntil = 0;
    let route: Point[] = [], destination: Interaction | null = null;
    let guideDriftX = 0, guideDriftY = 0;
    let navigateOnLanding: string | null = null;
    let aimed: Interaction | null = null, seatedAt: Interaction | null = null;
    let pondAim: ReturnType<typeof findPondContact> = null, lastPondPick = -Infinity, wadingStride = 0;
    let seatReturn: THREE.Vector3 | null = null;
    let restoreWalkingLock = false, lastSeatUnlock = -Infinity, relockOnTap = false;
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
    let edgeLookArmed = false;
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
    const immersive = root.querySelector<HTMLInputElement>('[data-world-immersive]')!;
    const standButton = root.querySelector<HTMLButtonElement>('[data-world-stand]');
    const jumpButton = root.querySelector<HTMLButtonElement>('[data-world-jump]')!;
    const lockButton = root.querySelector<HTMLButtonElement>('[data-world-lock]');
    const stick = root.querySelector<HTMLElement>('[data-world-stick]')!;
    const stickThumb = root.querySelector<HTMLElement>('[data-world-stick-thumb]')!;
    const qualitySelect = root.querySelector<HTMLSelectElement>('[data-world-quality]')!;
    const sensitivityInput = root.querySelector<HTMLInputElement>('[data-world-sensitivity]')!;
    const bobInput = root.querySelector<HTMLInputElement>('[data-world-bob]')!;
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
        guideLabelsInput.checked = preferences.guideLabels !== false;
        immersive.checked = preferences.immersive === true;
      }
    } catch { /* Storage is optional. */ }
    sensitivityInput.value = String(sensitivity); bobInput.checked = headBob;
    function syncGuideVisibility() {
      root.dataset.immersive = String(immersive.checked);
      ui.setWaymarksVisible(guideLabelsInput.checked && !immersive.checked);
    }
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
      else setInputMode(press?.moved ? 'drag' : 'pointer');
    }
    function clearPointer() { pointerInside = false; edgeLookArmed = false; clearAim(); }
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
      keys.clear(); joystick.set(0, 0); velocity.set(0, 0);
      clearDrag();
      const thumbId = stickPointer; stickPointer = null;
      if (thumbId !== null && stick.hasPointerCapture(thumbId)) stick.releasePointerCapture(thumbId);
      stickThumb.style.transform = 'translate(-50%, -50%)';
    }
    function cancelRoute() {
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
      try { sessionStorage.setItem(stateKey, JSON.stringify({ x: p.x, z: p.z, yaw: look.yaw, pitch: look.pitch })); } catch {}
    }
    function setMode(value: Mode) {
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
        delete root.dataset.canVault;
        pointerLock.cancel(); look.suspend();
        clearMovement(); clearPointer();
      }
      syncInputMode();
    }
    function unlock() { if (document.pointerLockElement === canvas) document.exitPointerLock(); }
    function pause() {
      if (mode === 'reading' || mode === 'guide' || mode === 'welcome' || inFall()) return;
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
      if (touchInput || !canvas!.requestPointerLock) { dragLook = true; syncInputMode(); return; }
      dragLook = false; syncInputMode();
      // Keep the native request in the click handler's user activation.
      pointerLock.start();
    }
    function startArrival() {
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
        requestLock();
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
      requestLock();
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
      const feet = inFall() ? fallFeet + fallVerticalSpeed * fallTime - 4.9 * fallTime * fallTime
        : air.kind === 'grounded' ? floorAt(position) : air.feet;
      const standingEye = feet + EYE_HEIGHT - air.eyeLowering;
      return { x: position.x, y: seatedAt ? position.y + SEATED_EYE_HEIGHT : standingEye, z: position.z };
    }
    function standUp(resumeMouse = false) {
      if (!seatedAt) return;
      position.copy(seatReturn || seatedAt.approach); position.y = FLOOR_HEIGHT;
      seatedAt = null; seatReturn = null; look.cancelTurn();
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
      if (item.kind === 'lantern') return;
      if (item.kind === 'bench') {
        delete root.dataset.canVault;
        seatReturn = position.clone();
        seatedAt = item; root.dataset.seated = 'true';
        if (standButton) standButton.hidden = false;
        restoreWalkingLock = document.pointerLockElement === canvas;
        clearAim(); syncInputMode();
        if (item.sitPosition) position.copy(item.sitPosition);
        stance.rebase(camera.position, eyePosition());
        if (reducedMotion) look.cancelTurn();
        else look.turnTo(item.sitYaw ?? look.yaw,.05);
        ui.showToast(touchInput ? (en ? 'Drag to look around. Tap Stand up to leave.' : '拖动环顾，轻触「起身」离座。')
          : (en ? 'Look around. Press E to stand up.' : '环顾山色，按 E 起身。'));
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
    readingAction = open => {
      if (inFall()) return;
      if (open) {
        window.clearTimeout(interactionTimer); cancelRoute(); setMode('reading'); unlock(); save();
      } else if (mode === 'reading') {
        setMode('paused'); enterButton.focus({ preventScroll: true });
      }
    };
    navigateAction = id => {
      if (inFall()) return;
      if (air.kind !== 'grounded') {
        navigateOnLanding = id;
        if (mode !== 'exploring') enter();
        return;
      }
      const item = furniture.interactions.find(item => item.id === id || item.kind === id);
      const approach = item?.approach ?? (id === 'sunwheel' ? { x: 25.2, z: 5 } : null);
      if (!approach) return;
      standUp(); cancelRoute();
      const path = navigation.findPath(position, approach, (x,z) => poolFloorAt(x,z) === null);
      if (!path.length) {
        setMode('paused'); ui.showToast(en ? 'There is no clear path from here. Return to Cloudwatch Landing and try again.' : '这里暂时没有通路，可以先回到候云台。'); return;
      }
      route = path; destination = item ?? null; root.dataset.guided = 'true';
      const label = en ? (item?.labelEn.toLowerCase() ?? 'Sunwheel Terrace') : (item?.label ?? '日轮台');
      enter(); ui.showToast(en ? `Walking to ${label}. Look around or move to take control.` : `向${label}走去。转动视线或自行走动即可接管。`);
    };
    const resetToLanding = () => {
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
      try { localStorage.setItem('mountain-first-person:preferences', JSON.stringify({ quality: qualitySelect.value, sensitivity, headBob, guideLabels: guideLabelsInput.checked, immersive: immersive.checked })); } catch {}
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
      if (resumeAfterSettings) pause();
      settings.showModal();
    }, { signal });
    root.querySelector('[data-world-settings-close]')!.addEventListener('click', () => {
      settings.close();
      if (resumeAfterSettings) enter();
      else settingsButton.focus();
    }, { signal });
    enterButton.addEventListener('click', enter, { signal });
    standButton?.addEventListener('click', () => {
      if (mode === 'exploring' && seatedAt) { standUp(true); canvas!.focus({ preventScroll: true }); }
    }, { signal });
    immersive.addEventListener('change', () => {
      syncGuideVisibility(); savePreferences();
      if (mode === 'exploring') canvas!.focus({ preventScroll: true });
    }, { signal });
    lockButton?.addEventListener('click', requestLock, { signal });
    document.addEventListener('pointerlockchange', () => {
      const locked = document.pointerLockElement === canvas;
      const wasLocked = hadPointerLock;
      hadPointerLock = locked;
      if (locked) {
        if (mode === 'welcome') return;
        clearDrag(); clearPointer();
        if (!alive || ui.isOpen() || mode !== 'exploring') {
          look.suspend(); syncInputMode(); document.exitPointerLock(); return;
        }
        beginLockedLook(); dragLook = false; relockOnTap = false;
      } else {
        look.suspend(); dragLook = true;
        if (wasLocked) relockOnTap = true;
        if (wasLocked && mode === 'exploring') {
          if (seatedAt && !immersive.checked) lastSeatUnlock = performance.now();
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
      if (!look.sample('locked', event.movementX, event.movementY, eventTime(event), performance.now(), sensitivity)) return;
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
      if (look.sample(press.source, dx, dy, eventTime(event), performance.now(), sensitivity)) cancelRoute();
      syncInputMode();
    }
    canvas.addEventListener('pointermove', event => {
      if (!press && event.pointerType === 'mouse' && document.pointerLockElement !== canvas &&
          (!pointerInside || event.clientX !== pointerClient.x || event.clientY !== pointerClient.y)) edgeLookArmed = true;
      trackPointer(event); dragMove(event);
    }, { signal });
    canvas.addEventListener('pointerleave', clearPointer, { signal });
    canvas.addEventListener('pointerup', event => {
      if (!press || press.id !== event.pointerId) return;
      trackPointer(event);
      dragMove(event);
      const tap = !press.moved && event.button === 0, mouse = press.source === 'drag';
      clearDrag();
      if (!tap) return;
      showInteraction();
      if (!mouse) {
        const touch = pointerToNDC(event.clientX, event.clientY, canvas.getBoundingClientRect());
        if (aimPoint() && touch && stirAt(pointerNDC.set(touch.x, touch.y))) return;
        if (aimed) activate(aimed);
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
    const endDrag = (event: PointerEvent) => { if (event.pointerId === press?.id) clearDrag(); };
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
      if (settings.open || mode === 'guide') return;
      if (event.code === 'KeyH' && mode === 'exploring' && !hint.hidden) { hint.hidden = true; return; }
      if (ui.isOpen() || event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.code === 'Escape' && mode === 'exploring' && seatedAt && !immersive.checked && (document.pointerLockElement === canvas || performance.now() - lastSeatUnlock < 180)) {
        if (document.pointerLockElement === canvas) unlock();
        return;
      }
      if (event.code === 'Escape') { if (mode === 'exploring' || mode === 'transition') pause(); return; }
      if (mode !== 'exploring') return;
      if (event.code === 'Space') {
        if (event.target !== canvas && event.target !== document.body && event.target !== document.documentElement && event.target !== window) return;
        event.preventDefault();
        if (!event.repeat) tryJumpOrVault();
        return;
      }
      if (event.code === 'KeyM') { event.preventDefault(); ui.openContent('books', true); return; }
      if (event.code === 'KeyE') { event.preventDefault(); if (!event.repeat) { if (seatedAt) standUp(true); else interactionAction(); } return; }
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight'].includes(event.code)) {
        if (seatedAt && ['KeyW','KeyA','KeyS','KeyD'].includes(event.code)) standUp(true);
        event.preventDefault(); keys.add(event.code); cancelRoute(); look.cancelTurn();
      }
    }, { signal });
    window.addEventListener('keyup', event => keys.delete(event.code), { signal });
    window.addEventListener('blur', () => { clearMovement(); if (mode === 'exploring') pause(); }, { signal });
    document.addEventListener('visibilitychange', () => {
      clearMovement();
      if (document.hidden) { save(); if (mode === 'exploring') pause(); }
      else requestFrame();
      previousFrame = performance.now();
    }, { signal });
    suspendAction = () => {
      save(); clearMovement(); pause(); ambience.setHidden(true);
    };
    resumeAction = () => {
      clearMovement(); previousFrame = performance.now(); lastRender = 0;
      ambience.setHidden(document.hidden);
      requestFrame();
    };

    function resize() {
      const rect = canvas!.getBoundingClientRect(); pipeline.resize(rect.width, rect.height);
      requestFrame();
      clearPointer();
    }
    const resizeObserver = new ResizeObserver(resize); resizeObserver.observe(canvas); resize();
    resources.unshift(() => resizeObserver.disconnect());
    updateCamera(1); scene.updateMatrixWorld(true);
    let shaderFailed = false;
    renderer.debug.onShaderError = (gl, program) => {
      shaderFailed = true; console.error('Mountain study material could not compile:', gl.getProgramInfoLog(program));
    };
    stopWorld = () => {
      save(); window.clearTimeout(interactionTimer); window.clearTimeout(introTimer); window.clearTimeout(hintTimer); cancelAnimationFrame(frame);
      pointerLock.cancel(); look.suspend(); clearMovement(); unlock();
    };
    // Start shader preparation immediately. The first frame needs the painted ridgeline;
    // cabinet artwork, finer surface textures and the full sky can finish independently.
    void Promise.allSettled([finishes.ready, environment.assetsReady, furniture.assetsReady, backdrop.ready]);
    await Promise.all([pipeline.compile(), waitForOptionalAsset(backdrop.firstPaint, 1500)]);
    if (!alive || resourcesDisposed) return;
    pipeline.render(0);
    if (shaderFailed) throw new Error('A scene material shader could not compile.');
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
        if (!document.hidden) pipeline.render(0);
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
        if (inputMode === 'pointer' && edgeLookArmed && pointerInside && !press) {
          const pan = edgeTurn(pointerNDC.x), tilt = edgeTurn(pointerNDC.y);
          if (pan || tilt) {
            look.rotate(-pan * delta * 1.8 * sensitivity, tilt * delta * 1.15 * sensitivity);
            cancelRoute();
          }
        }
        look.rotate((Number(keys.has('ArrowLeft')) - Number(keys.has('ArrowRight'))) * delta * 1.45,
          (Number(keys.has('ArrowUp')) - Number(keys.has('ArrowDown'))) * delta * 1.05);
        let forward = Number(keys.has('KeyW')) - Number(keys.has('KeyS')) + joystick.y;
        let right = Number(keys.has('KeyD')) - Number(keys.has('KeyA')) + joystick.x;
        if (Math.abs(forward) + Math.abs(right) > 0.01) standUp();
        let movement = movementDirection(look.yaw, forward, right);
        let pace = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 3.6 : 2.2;
        const guided = route.length > 0 && !seatedAt;
        if (guided) {
          let next = route[0];
          if (Math.hypot(next.x - position.x, next.z - position.z) < 0.12) { route.shift(); next = route[0]; }
          if (next) {
            const dx = next.x - position.x, dz = next.z - position.z, distance = Math.hypot(dx, dz);
            movement = { x: dx / distance, z: dz / distance }; pace = Math.min(2, distance / delta);
            look.turnTo(Math.atan2(-dx, -dz), -0.035);
          } else {
            if (destination) {
              face(destination);
              const prompt = touchInput ? (en ? 'Tap the object prompt.' : '轻触物件提示。') : (en ? `Press E · ${destination.labelEn}` : `按 E ${destination.label}。`);
              ui.showToast(prompt);
            }
            cancelRoute(); movement = { x: 0, z: 0 }; velocity.set(0, 0);
          }
        }
        look.advance(rawDelta);
        if (!guided) movement = movementDirection(look.yaw, forward, right);
        if (air.kind === 'vault') {
          air.advanceVault(position, delta);
        } else if (!seatedAt) {
          const damping = 1 - Math.exp(-delta * 14);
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
      // Clouds keep the same pace across frame rates. A preference change freezes the current view.
      const landscapeDelta = motionPreference.matches ? 0 : Math.min(.25, Math.max(0, rawDelta));
      landscapeTime += landscapeDelta;
      environment.update(landscapeTime, landscapeDelta, indoor, motionPreference.matches, camera.position);
      wind.value = landscapeTime;
      backdrop.update(landscapeTime);
      const highlighted = elapsed < selectedUntil ? selectedId : mode === 'exploring' ? aimed?.id ?? null : null;
      furniture.update(elapsed, delta, highlighted);
      if (elapsed < selectedUntil) lighting.sun.shadow.needsUpdate = true;
      ambience.update(indoor, speed, delta);
      if (aimDirty || elapsed - lastPick > 0.075) showInteraction();
      if (mode === 'exploring' && !seatedAt) ui.updateWaymarks(camera, furniture.interactions, aimed?.id);
      if (seatedAt) ui.setLocation('临崖小坐', 'Among the clouds');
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
