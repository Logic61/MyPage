import type { PerspectiveCamera } from 'three';
import { LANTERN_FLOOR, LANTERN_HOUSE } from './hall-terrace';
import { recordings, watch } from '../../data/recordings';

type Recording = (typeof recordings)[number];
interface Point { x: number; y: number }

export interface WallFilmOptions {
  en: boolean;
  onPlayChange?: (active: boolean) => void;
  onProgramme?: (filmId: string) => void;
  onStop?: () => void;
  onUnlock?: () => void;
  onRequestLock?: () => void;
  onReturnFocus?: () => void;
}

// The four corners of the projected light cone where it meets the lowered
// north silk blind. They match buildRoller() and lightCone() in magic-lantern.ts.
const PLANE_WIDTH = 880;
const PLANE_HEIGHT = 500;
const WALL_X = LANTERN_HOUSE.x;
const WALL_Z = LANTERN_HOUSE.z - 3.39;
const PROJECTION_CORNERS: readonly (readonly [number, number, number])[] = [
  [WALL_X - 1.72, LANTERN_FLOOR + 2.744, WALL_Z + 0.025],
  [WALL_X + 1.72, LANTERN_FLOOR + 2.744, WALL_Z + 0.025],
  [WALL_X + 1.72, LANTERN_FLOOR + 0.784, WALL_Z + 0.025],
  [WALL_X - 1.72, LANTERN_FLOOR + 0.784, WALL_Z + 0.025],
];
const PLANE_CORNERS: readonly Point[] = [
  { x: 0, y: 0 },
  { x: PLANE_WIDTH, y: 0 },
  { x: PLANE_WIDTH, y: PLANE_HEIGHT },
  { x: 0, y: PLANE_HEIGHT },
];

function projectCorner(camera: PerspectiveCamera, corner: readonly [number, number, number], width: number, height: number): Point | null {
  const view = camera.matrixWorldInverse.elements, lens = camera.projectionMatrix.elements;
  const [x, y, z] = corner;
  const vx = view[0] * x + view[4] * y + view[8] * z + view[12];
  const vy = view[1] * x + view[5] * y + view[9] * z + view[13];
  const vz = view[2] * x + view[6] * y + view[10] * z + view[14];
  if (vz >= -0.05) return null;
  const w = lens[3] * vx + lens[7] * vy + lens[11] * vz + lens[15];
  if (!(w > 1e-6)) return null;
  const nx = (lens[0] * vx + lens[4] * vy + lens[8] * vz + lens[12]) / w;
  const ny = (lens[1] * vx + lens[5] * vy + lens[9] * vz + lens[13]) / w;
  if (!Number.isFinite(nx) || !Number.isFinite(ny)) return null;
  return { x: (nx + 1) * 0.5 * width, y: (1 - ny) * 0.5 * height };
}

/** Solves the 2D projective map between the fixed plane and its projected quad. */
function solveHomography(from: readonly Point[], to: readonly Point[]): number[] | null {
  const rows: number[][] = [];
  for (let i = 0; i < 4; i++) {
    const { x, y } = from[i], { x: X, y: Y } = to[i];
    rows.push([x, y, 1, 0, 0, 0, -X * x, -X * y, X]);
    rows.push([0, 0, 0, x, y, 1, -Y * x, -Y * y, Y]);
  }
  for (let col = 0; col < 8; col++) {
    let pivot = col;
    for (let row = col + 1; row < 8; row++) {
      if (Math.abs(rows[row][col]) > Math.abs(rows[pivot][col])) pivot = row;
    }
    if (!(Math.abs(rows[pivot][col]) > 1e-9)) return null;
    if (pivot !== col) {
      const swap = rows[col]; rows[col] = rows[pivot]; rows[pivot] = swap;
    }
    const divisor = rows[col][col];
    for (let j = col; j <= 8; j++) rows[col][j] /= divisor;
    for (let row = 0; row < 8; row++) {
      if (row === col) continue;
      const factor = rows[row][col];
      if (!factor) continue;
      for (let j = col; j <= 8; j++) rows[row][j] -= factor * rows[col][j];
    }
  }
  const h = rows.map(row => row[8]);
  if (!h.every(Number.isFinite)) return null;
  for (const corner of PLANE_CORNERS) {
    if (!(h[6] * corner.x + h[7] * corner.y + 1 > 1e-4)) return null;
  }
  return h;
}

function matrix3d(h: number[]) {
  // CSS matrix3d is column-major: (h00,h10,0,h20, h01,h11,0,h21, 0,0,1,0, h02,h12,0,1).
  const f = (value: number) => value.toFixed(6);
  return `matrix3d(${f(h[0])},${f(h[3])},0,${f(h[6])},${f(h[1])},${f(h[4])},0,${f(h[7])},0,0,1,0,${f(h[2])},${f(h[5])},0,1)`;
}

export function createWallFilm(root: HTMLElement, options: WallFilmOptions) {
  const en = options.en;
  const listeners = new AbortController();
  let active = false;
  let current: Recording = recordings[0];
  let layer: HTMLDivElement | undefined;
  let screen: HTMLDivElement | undefined;
  let frame: HTMLIFrameElement | undefined;
  let bar: HTMLDivElement | undefined;
  let title: HTMLElement | undefined;
  let meta: HTMLElement | undefined;
  let watchLink: HTMLAnchorElement | undefined;
  let shown = false, wide = false, viewReady = false, readable = false;
  let controls = false, pointerLocked = false;
  let sizeButton: HTMLButtonElement | undefined, pauseButton: HTMLButtonElement | undefined, lockButton: HTMLButtonElement | undefined;
  let controlHint: HTMLElement | undefined;

  function destroyFrame() {
    if (!frame) return;
    try { frame.src = 'about:blank'; } catch { /* The frame may already be detached. */ }
    frame.remove();
    frame = undefined;
  }

  function mountFrame(tryAutoplay = false) {
    if (!screen) return;
    destroyFrame();
    screen.replaceChildren();
    const film = current;
    const next = document.createElement('iframe');
    next.className = 'wall-film-frame';
    next.title = en ? film.en : film.title;
    next.tabIndex = pointerLocked ? -1 : 0;
    next.allowFullscreen = true;
    next.setAttribute('allowfullscreen', '');
    next.allow = 'autoplay; fullscreen; picture-in-picture; encrypted-media';
    next.referrerPolicy = 'strict-origin';
    next.src = `https://player.bilibili.com/player.html?bvid=${encodeURIComponent(film.id)}&autoplay=${tryAutoplay ? '1' : '0'}&danmaku=0&high_quality=1&as_wide=1`;
    const veil = document.createElement('div');
    veil.className = 'wall-film-veil';
    veil.setAttribute('aria-hidden', 'true');
    screen.append(next, veil);
    frame = next;
  }

  function syncBar() {
    if (title) title.textContent = en ? current.en : current.title;
    if (meta) {
      const number = Math.max(0, recordings.findIndex(film => film.id === current.id)) + 1;
      meta.textContent = 'Nº ' + String(number).padStart(2, '0') + ' · ' + current.duration;
    }
    if (watchLink) watchLink.href = watch(current.id);
  }

  function select(id: string) { current = recordings.find(film => film.id === id) ?? current; }

  function step(direction: number) {
    if (!active) return;
    const at = recordings.findIndex(film => film.id === current.id);
    const next = recordings[(at + direction + recordings.length) % recordings.length];
    if (!next || next.id === current.id) return;
    current = next;
    mountFrame(true);
    syncBar();
  }

  function ensureDom() {
    if (layer || bar) return;
    layer = document.createElement('div');
    layer.className = 'wall-film-layer';
    layer.dataset.visible = 'false';
    screen = document.createElement('div');
    screen.className = 'wall-film-screen';
    layer.append(screen);

    bar = document.createElement('div');
    bar.className = 'wall-film-bar';
    bar.hidden = true;
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', en ? 'Lantern House screening' : '照影轩放映');

    const now = document.createElement('div');
    now.className = 'wall-film-now';
    const prev = document.createElement('button');
    prev.type = 'button';
    prev.className = 'wall-film-step';
    prev.dataset.wallFilmStep = '-1';
    prev.textContent = '‹';
    prev.setAttribute('aria-label', en ? 'Previous film' : '上一卷');
    const info = document.createElement('span');
    info.className = 'wall-film-info';
    title = document.createElement('strong');
    title.className = 'wall-film-title';
    meta = document.createElement('small');
    meta.className = 'wall-film-meta';
    info.append(title, meta);
    const next = document.createElement('button');
    next.type = 'button';
    next.className = 'wall-film-step';
    next.dataset.wallFilmStep = '1';
    next.textContent = '›';
    next.setAttribute('aria-label', en ? 'Next film' : '下一卷');
    now.append(prev, info, next);

    const actions = document.createElement('div');
    actions.className = 'wall-film-actions';
    const programme = document.createElement('button');
    programme.type = 'button';
    programme.dataset.wallFilmProgramme = '';
    programme.textContent = en ? 'Film programme' : '映影录';
    watchLink = document.createElement('a');
    watchLink.target = '_blank';
    watchLink.rel = 'noopener noreferrer';
    watchLink.textContent = en ? 'On Bilibili ↗' : '去 B 站看 ↗';
    const stopButton = document.createElement('button');
    stopButton.type = 'button';
    stopButton.dataset.wallFilmStop = '';
    stopButton.textContent = en ? 'End screening' : '收映';
    sizeButton = document.createElement('button');
    sizeButton.type = 'button';
    sizeButton.dataset.wallFilmSize = '';
    sizeButton.setAttribute('aria-keyshortcuts', 'Z');
    pauseButton = document.createElement('button');
    pauseButton.type = 'button';
    pauseButton.dataset.wallFilmPause = '';
    pauseButton.textContent = en ? 'Pause / play…' : '暂停／继续…';
    pauseButton.setAttribute('aria-keyshortcuts', 'K');
    pauseButton.setAttribute('aria-expanded', 'false');
    pauseButton.setAttribute('aria-controls', 'wall-film-control-hint');
    lockButton = document.createElement('button');
    lockButton.type = 'button';
    lockButton.dataset.wallFilmLock = '';
    lockButton.setAttribute('aria-keyshortcuts', 'L');
    controlHint = document.createElement('small');
    controlHint.id = 'wall-film-control-hint';
    controlHint.className = 'wall-film-hint';
    controlHint.setAttribute('role','status');
    controlHint.hidden = true;
    controlHint.textContent = en
      ? 'Use Pause or Play at the lower left of the video. Choose Resume exploring to lock the mouse again.'
      : '用播放器左下角的暂停／播放键。点「继续游览」可重新锁定鼠标。';
    actions.append(pauseButton, lockButton, sizeButton, programme, watchLink, stopButton);
    bar.append(now, actions, controlHint);

    const { signal } = listeners;
    prev.addEventListener('click', () => step(-1), { signal });
    next.addEventListener('click', () => step(1), { signal });
    programme.addEventListener('click', () => {
      const id = current.id;
      stop();
      options.onProgramme?.(id);
    }, { signal });
    sizeButton.addEventListener('click', toggleWide, { signal });
    pauseButton.addEventListener('click', toggleControls, { signal });
    lockButton.addEventListener('click', returnToWalk, { signal });
    stopButton.addEventListener('click', () => stop(true), { signal });
    root.append(layer, bar);
    syncPointer();
  }

  function setShown(visible: boolean) {
    if (shown === visible || !layer) return;
    shown = visible;
    layer.dataset.visible = visible ? 'true' : 'false';
  }

  function setWide(value: boolean) {
    wide = value;
    layer?.toggleAttribute('data-wide', wide);
    root.toggleAttribute('data-wall-film-wide', active && wide);
    if (sizeButton) {
      sizeButton.textContent = wide ? (en ? 'Silk view' : '还原绢幕') : (en ? 'Enlarge' : '放大');
      sizeButton.setAttribute('aria-pressed', String(wide));
    }
    setShown(wide || viewReady);
  }

  function setViewReady(ready: boolean, usable=false) {
    viewReady = ready;
    readable = usable;
    setShown(wide || ready);
  }

  function syncPointer() {
    if (screen) screen.style.pointerEvents = pointerLocked ? 'none' : 'auto';
    if (frame) frame.tabIndex = pointerLocked ? -1 : 0;
    if (lockButton) {
      lockButton.textContent = pointerLocked ? (en ? 'Mouse locked' : '鼠标已锁定') : (en ? 'Resume exploring [L]' : '继续游览 [L]');
      lockButton.setAttribute('aria-pressed', String(pointerLocked));
    }
  }

  function setPointerLocked(locked: boolean) {
    if (pointerLocked === locked) return;
    pointerLocked = locked;
    syncPointer();
    if (locked) closeControls();
  }

  function setControls(value: boolean) {
    controls = value;
    root.toggleAttribute('data-wall-film-controls', active && controls);
    if (controlHint) controlHint.hidden = !controls;
    pauseButton?.setAttribute('aria-expanded', String(controls));
  }

  function closeControls() {
    setControls(false);
    setWide(false);
  }

  function toggleControls() {
    if (controls) {
      closeControls();
      options.onReturnFocus?.();
      return;
    }
    setControls(true);
    // For this VOD iframe Bilibili owns pause/play. When the silk is too
    // small, expose its native controls in the same, enlarged iframe.
    if (!readable) setWide(true);
    options.onUnlock?.();
    pauseButton?.focus({preventScroll:true});
  }

  function toggleWide() {
    if (wide) {closeControls();options.onReturnFocus?.();return;}
    setWide(true);
    options.onUnlock?.();
  }

  function returnToWalk() {
    closeControls();
    options.onReturnFocus?.();
    if (!pointerLocked) options.onRequestLock?.();
  }

  function handleKey(event: KeyboardEvent) {
    if (!active || event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented) return false;
    if (event.code === 'Escape') {
      if (wide || controls) { closeControls(); options.onReturnFocus?.(); }
      else if (pointerLocked) options.onUnlock?.();
      else return false;
    } else if (event.code === 'KeyK') {
      if (!event.repeat) toggleControls();
    } else if (event.code === 'KeyL') {
      if (!event.repeat) returnToWalk();
    } else if (event.code === 'KeyZ') {
      if (!event.repeat) toggleWide();
    } else if (bar?.contains(document.activeElement) && (event.code === 'ArrowLeft' || event.code === 'ArrowRight')) {
      if (!event.repeat) step(event.code === 'ArrowLeft' ? -1 : 1);
    } else if (!((wide || controls) && /^(Key[WASDE]|Space|Arrow)/.test(event.code) && !(event.target instanceof HTMLButtonElement))) return false;
    event.preventDefault();
    return true;
  }

  function play(id: string, tryAutoplay = false) {
    ensureDom();
    const chosen = recordings.find(film => film.id === id) ?? current;
    const first = !active;
    const changed = chosen.id !== current.id;
    current = chosen;
    if (first || changed || !frame) mountFrame(tryAutoplay);
    syncBar();
    if (bar) bar.hidden = false;
    if (first) {
      active = true;
      root.setAttribute('data-wall-film', '');
      setWide(false);
      options.onPlayChange?.(true);
      setControls(false);
    }
  }

  function stop(returnFocus = false) {
    const wasActive = active;
    active = false;
    destroyFrame();
    screen?.replaceChildren();
    viewReady = false;
    readable = false;
    root.removeAttribute('data-wall-film');
    closeControls();
    if (bar) bar.hidden = true;
    if (wasActive) {
      options.onPlayChange?.(false);
      options.onStop?.();
      if (returnFocus) options.onReturnFocus?.();
    }
  }

  function update(camera: PerspectiveCamera, width: number, height: number, screenReady: boolean, pointerLocked: boolean) {
    if (!layer || !screen) return;
    setPointerLocked(pointerLocked);
    if (!active) return;
    if (wide) return;
    if (!screenReady || width < 2 || height < 2 || camera.position.z <= WALL_Z + 0.05) {
      setViewReady(false);
      return;
    }
    const projected: Point[] = [];
    for (const corner of PROJECTION_CORNERS) {
      const point = projectCorner(camera, corner, width, height);
      if (!point) { setViewReady(false); return; }
      projected.push(point);
    }
    const xs = projected.map(p => p.x), ys = projected.map(p => p.y);
    // Don't leave a sliver of a clickable video floating over the rail.
    if (Math.max(...xs) < 24 || Math.min(...xs) > width - 24
      || Math.max(...ys) < 24 || Math.min(...ys) > height - 24) {
      setViewReady(false);
      return;
    }
    const h = solveHomography(PLANE_CORNERS, projected);
    if (!h) { setViewReady(false); return; }
    const transform = matrix3d(h);
    if (screen.style.transform !== transform) screen.style.transform = transform;
    const visibleWidth = Math.min(Math.max(...xs),width)-Math.max(Math.min(...xs),0);
    const visibleHeight = Math.min(Math.max(...ys),height)-Math.max(Math.min(...ys),0);
    setViewReady(true,visibleWidth>=260&&visibleHeight>=140);
  }

  function dispose() {
    stop();
    listeners.abort();
    destroyFrame();
    layer?.remove();
    bar?.remove();
    layer = undefined; screen = undefined; bar = undefined;
    title = undefined; meta = undefined; watchLink = undefined;
  }

  return { play, stop, select, handleKey, setPointerLocked, hasFrameFocus:()=>!!frame&&document.activeElement===frame,
    active: () => active, selectedFilm: () => current.id, update, dispose };
}
