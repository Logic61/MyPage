import { makeRidgeInstrument } from './instrument-model';
import { analyse, MAX_HARMONICS, NOTE_HZ, originalRidge, recall, SAMPLES, trace } from './instrument-wave';
import { paintRidge, ridgePoint } from './instrument-plot';
import '../../styles/instrument.css';

interface Options {
  isEn: boolean;
  signal: AbortSignal;
  onPost: (id: string) => void;
  onReadingChange: (open: boolean) => void;
}

const sketchKey = 'mountain-study:ridge-v1';
const articleId = '高数/14级数-v--傅里叶级数';

export function createInstrument({ isEn, signal, onPost, onReadingChange }: Options) {
  const t = (zh: string, en: string) => isEn ? en : zh;
  const model = makeRidgeInstrument();
  let saved;
  try { saved = recall(localStorage.getItem(sketchKey)); } catch { /* private browsing */ }
  let ridge: Float32Array = saved?.ridge ?? originalRidge(), terms = saved?.terms ?? 4;
  let spectrum = analyse(ridge, terms);
  model.draw(ridge, spectrum);
  model.pose(spectrum, -.76);

  const article = document.querySelector<HTMLAnchorElement>(`[data-post-id="${articleId}"]`);
  const dialog = document.createElement('dialog');
  dialog.className = 'ridge-instrument';
  dialog.setAttribute('aria-labelledby', 'ridge-title');
  dialog.innerHTML = `
    <header>
      <h2 id="ridge-title">${t('听山仪', 'Singing Ridges')}</h2>
      <span>${t('傅里叶级数', 'Fourier series')}</span>
      <button type="button" data-back>${t('收起', 'Close')}</button>
    </header>
    <p id="ridge-guide">${t('在纸上拖出一线山脊，调节谐波数。听听山势陡峭的地方，声音有什么不同。', 'Draw a skyline, then change the harmonic count. How do steeper peaks change the sound?')}</p>
    <div class="ridge-paper">
      <canvas tabindex="0" role="slider" aria-label="${t('山脊高度，左右键移笔，上下键落笔', 'Ridge height. Move left or right, draw up or down')}" aria-valuemin="-100" aria-valuemax="100" aria-describedby="ridge-guide"></canvas>
      <div class="ridge-legend">
        <span>${t('山脊', 'Ridge')}</span><span>${t('谐波之和', 'Harmonic sum')}</span>
        <button type="button" data-undo disabled>${t('撤笔', 'Undo')}</button>
        <button type="button" data-reset>${t('还原', 'Reset')}</button>
      </div>
    </div>
    <div class="ridge-controls">
      <label for="ridge-terms">${t('谐波数', 'Harmonics')} <output for="ridge-terms"></output></label>
      <input type="range" id="ridge-terms" min="1" max="${MAX_HARMONICS}" step="1">
      <button type="button" data-play>${t('拨弦', 'Pluck')}</button>
    </div>
    <p class="ridge-note" role="status"></p>
    <footer>
      <p>${t('把山脊首尾相接，每秒重放 196 遍。朱线减去平均高度，便是你听到的波形。', 'Join the ends and repeat 196 times a second. The red line, minus its mean height, is the waveform you hear.')}</p>
      <a>${t('翻开《傅里叶级数》', 'Read the Fourier notes')}</a>
    </footer>`;
  document.body.append(dialog);
  const el = <T extends HTMLElement>(selector: string) => dialog.querySelector<T>(selector)!;
  const canvas = el<HTMLCanvasElement>('canvas'), input = el<HTMLInputElement>('input');
  const undo = el<HTMLButtonElement>('[data-undo]'), play = el<HTMLButtonElement>('[data-play]');
  const status = el('.ridge-note'), output = el('output'), link = el<HTMLAnchorElement>('a');
  input.value = String(terms);
  if (article) link.href = article.href;
  else link.hidden = true;

  const previous: Float32Array[] = [];
  let cursor = SAMPLES / 2, pointer: number | undefined, frame = 0;
  let audio: AudioContext | undefined;
  let note: { voice: OscillatorNode; gain: GainNode } | undefined;
  let openingArticle = false, disposed = false, revision = 0;
  function snapshot() {
    previous.push(ridge.slice());
    if (previous.length > 16) previous.shift();
  }
  function save() {
    model.draw(ridge, spectrum);
    try { localStorage.setItem(sketchKey, JSON.stringify({ terms, ridge: [...ridge] })); } catch { /* session only */ }
  }
  function paint() {
    frame = 0;
    if (!dialog.open) return;
    paintRidge(canvas, ridge, spectrum, document.activeElement === canvas ? cursor : undefined);
    const height = Math.round(ridge[cursor] * 100);
    canvas.setAttribute('aria-valuenow', String(height));
    canvas.setAttribute('aria-valuetext', t(`第 ${cursor + 1} 点，高度 ${height}`, `Point ${cursor + 1}, height ${height}`));
    output.textContent = String(terms);
    undo.disabled = !previous.length;
  }
  function repaint() { if (!frame && dialog.open) frame = requestAnimationFrame(paint); }
  function silence() {
    revision++;
    if (note) {
      // A second pluck can arrive halfway through a cycle. Release the old
      // string over a few milliseconds so retriggering does not produce a pop.
      const now = note.voice.context.currentTime;
      const level = note.gain.gain;
      level.cancelScheduledValues(now);
      level.setValueAtTime(level.value, now);
      level.linearRampToValueAtTime(0, now + .012);
      note.voice.stop(now + .014);
      note = undefined;
    }
    play.removeAttribute('data-playing');
  }
  function replot() {
    silence(); status.textContent = '';
    spectrum = analyse(ridge, terms);
    repaint();
  }
  function stroke(event: PointerEvent, start: boolean) {
    const { x, y } = ridgePoint(canvas, event);
    trace(ridge, start ? x : cursor, x, y);
    cursor = x; replot();
  }
  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0 || pointer !== undefined) return;
    canvas.focus({ preventScroll: true }); canvas.setPointerCapture(event.pointerId);
    pointer = event.pointerId;
    snapshot(); stroke(event, true);
  });
  canvas.addEventListener('pointermove', event => {
    if (event.pointerId === pointer) stroke(event, false);
  });
  canvas.addEventListener('lostpointercapture', event => {
    if (event.pointerId === pointer) { pointer = undefined; save(); }
  });
  canvas.addEventListener('focus', repaint);
  canvas.addEventListener('blur', repaint);
  canvas.addEventListener('keydown', event => {
    if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(event.key)) return;
    event.preventDefault();
    const step = event.shiftKey ? 1 : 4;
    if (event.key === 'ArrowLeft') cursor = Math.max(0, cursor - step);
    else if (event.key === 'ArrowRight') cursor = Math.min(SAMPLES - 1, cursor + step);
    else {
      if (!event.repeat) snapshot();
      const target = event.key === 'Home' ? -1 : event.key === 'End' ? 1
        : ridge[cursor] + (event.key === 'ArrowUp' ? 1 : -1) * step * .025;
      ridge[cursor] = Math.min(1, Math.max(-1, target));
      replot();
    }
    repaint();
  });
  input.addEventListener('input', () => { terms = Number(input.value); replot(); });
  input.addEventListener('change', save);
  undo.addEventListener('click', () => {
    const last = previous.pop();
    if (last) { ridge = last; replot(); save(); }
  });
  el('[data-reset]').addEventListener('click', () => {
    snapshot(); ridge = originalRidge(); replot(); save();
  });

  // Only the pluck button can start audio. No soundtrack or network request.
  play.addEventListener('click', async () => {
    silence();
    const request = revision;
    const { cosine, sine } = spectrum;
    if (!cosine.some((a, k) => Math.hypot(a, sine[k]) > .0001)) {
      status.textContent = t('这些谐波都静了。试着画一道峰，或再加几项。', 'These harmonics are silent. Draw a peak or add more terms.');
      return;
    }
    try {
      const ctx = audio ??= new AudioContext();
      if (ctx.state !== 'running') await ctx.resume();
      if (request !== revision || !dialog.open || document.hidden) return;
      const voice = ctx.createOscillator(), gain = ctx.createGain(), now = ctx.currentTime;
      voice.setPeriodicWave(ctx.createPeriodicWave(cosine, sine));
      voice.frequency.value = NOTE_HZ;
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(.16, now + .014);
      gain.gain.exponentialRampToValueAtTime(.0001, now + 2.35);
      voice.connect(gain).connect(ctx.destination);
      voice.onended = () => {
        voice.disconnect(); gain.disconnect();
        if (note?.voice === voice) { note = undefined; play.removeAttribute('data-playing'); }
      };
      note = { voice, gain }; voice.start(); voice.stop(now + 2.4);
      play.dataset.playing = '';
      status.textContent = '';
    } catch {
      status.textContent = t('当前设备无法发声，仍可在纸上试画。', 'Audio is unavailable here. You can still draw on the paper.');
    }
  });

  const resize = new ResizeObserver(repaint);
  // Keep the native dialog and slider defaults. Keys must not reach walking controls.
  dialog.addEventListener('keydown', event => event.stopPropagation());
  dialog.addEventListener('keyup', event => event.stopPropagation());
  el('[data-back]').addEventListener('click', () => dialog.close());
  link.addEventListener('click', event => {
    if (!article || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault(); openingArticle = true; dialog.close();
  });
  dialog.addEventListener('close', () => {
    if (disposed) return;
    silence(); resize.disconnect(); save(); pointer = undefined;
    void audio?.close(); audio = undefined;
    onReadingChange(false);
    if (openingArticle) { openingArticle = false; onPost(articleId); }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && dialog.open) { silence(); save(); }
  }, { signal });
  function open() {
    if (disposed || dialog.open) return;
    onReadingChange(true);
    status.textContent = '';
    dialog.showModal();
    dialog.scrollTop = 0;
    resize.observe(canvas); repaint();
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    if (dialog.open) save();
    silence(); void audio?.close(); cancelAnimationFrame(frame);
    resize.disconnect(); dialog.remove(); model.dispose();
  }
  return {
    root: model.root, open, isOpen: () => dialog.open, dispose,
    update(time: number, reducedMotion: boolean) {
      model.pose(spectrum, reducedMotion ? -.76 : time * .42 - .76);
    },
  };
}
