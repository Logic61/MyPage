import { SAMPLES, TAU, heightAt, type Spectrum } from './instrument-wave';

/** The same map is used for pointer coordinates and the two traces. */
export function ridgePoint(canvas: HTMLCanvasElement, event: PointerEvent) {
  const { left, top, width, height } = canvas.getBoundingClientRect();
  return {
    x: Math.min(SAMPLES - 1, Math.max(0, Math.round((event.clientX - left) / width * SAMPLES))),
    y: Math.min(1, Math.max(-1, (.52 - (event.clientY - top) / height) / .40)),
  };
}

/** Ink wash below the analysis curve. Repaint only when input or size changes. */
export function paintRidge(canvas: HTMLCanvasElement, ridge: Float32Array, spectrum: Spectrum, marker?: number) {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  const scale = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = w * scale; canvas.height = h * scale;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);
  const y = (v: number) => (.52 - .40 * v) * h;
  function fill(top: number, bottom: number, sky: string, fog: string) {
    const grad = ctx.createLinearGradient(0, top, 0, bottom);
    grad.addColorStop(0, sky); grad.addColorStop(1, fog);
    ctx.fillStyle = grad;
  }
  ctx.fillStyle = '#9c79442b';
  for (let k = 1; k < 32; k++) ctx.fillRect(w * k / 32, 0, k % 8 === 0 ? 1 : .5, h);
  for (let k = -5; k <= 5; k++) ctx.fillRect(0, y(k / 5), w, k ? .5 : 1);
  const moon = Math.min(w * .049, h * .128);
  ctx.fillStyle = '#d19455a6';
  ctx.beginPath(); ctx.arc(w * .384, h * .205, moon, 0, TAU); ctx.fill();
  for (let layer = 0; layer < 2; layer++) {
    ctx.beginPath(); ctx.moveTo(0, h);
    for (let j = 0; j <= w; j++) {
      const t = j / w * TAU + .41 * layer;
      const value = .27 - layer * .27 + .29 * Math.cos(t * 2.8) + .16 * Math.sin(t * 8.7 + 3)
        + .052 * Math.sin(t * 19) + .026 * Math.sin(t * 59) + .011 * Math.sin(t * 188);
      ctx.lineTo(j, y(value));
    }
    ctx.lineTo(w, h);
    fill(h * .17, h * .74, layer ? '#63776ec4' : '#94a197b0', '#efe3ca55');
    ctx.fill();
  }
  ctx.beginPath(); ctx.moveTo(0, h);
  ridge.forEach((v, j) => ctx.lineTo(j * w / SAMPLES, y(v)));
  ctx.lineTo(w, y(ridge[0])); ctx.lineTo(w, h);
  fill(h * .1, h, '#173738', '#85918a42'); ctx.fill();
  // Keep a high-contrast ridge line even on a perfectly flat sketch.
  ctx.beginPath();
  ridge.forEach((v, j) => ctx.lineTo(j * w / SAMPLES, y(v)));
  ctx.lineTo(w, y(ridge[0]));
  ctx.lineJoin = 'round'; ctx.lineWidth = 1.5; ctx.strokeStyle = '#193d3b'; ctx.stroke();
  ctx.beginPath();
  for (let j = 0; j <= SAMPLES; j++) {
    ctx.lineTo(j * w / SAMPLES, y(heightAt(spectrum, j * TAU / SAMPLES)));
  }
  ctx.lineWidth = 4; ctx.strokeStyle = '#fff2d4bf'; ctx.stroke();
  ctx.lineWidth = 2; ctx.strokeStyle = '#a33520'; ctx.stroke();
  if (marker !== undefined) {
    const x = marker * w / SAMPLES;
    ctx.fillStyle = '#1a4043'; ctx.fillRect(x, 0, 1, h);
    ctx.beginPath(); ctx.arc(x, y(ridge[marker]), 5, 0, TAU);
    ctx.fill(); ctx.strokeStyle = '#f6efd4'; ctx.stroke();
  }
}
