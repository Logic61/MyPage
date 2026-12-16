/** A sampled silhouette is one period, with no duplicate point at the seam. */
export const SAMPLES = 256;
export const MAX_HARMONICS = 24;
export const TAU = Math.PI * 2;
export const NOTE_HZ = 196;

export interface Spectrum {
  mean: number;
  cosine: Float32Array;
  sine: Float32Array;
}

export function trace(ridge: Float32Array, from: number, to: number, y: number) {
  const steps = Math.abs(to - from);
  const start = ridge[from];
  for (let j = 1; j < steps; j++) ridge[from + Math.sign(to - from) * j] = start + (y - start) * j / steps;
  ridge[to] = y;
}

export function originalRidge() {
  const ridge = new Float32Array(SAMPLES);
  const points = [
    [0, -.46], [20, -.13], [25, -.2], [52, .51], [69, -.05], [84, .11],
    [103, -.44], [136, -.12], [151, .38], [162, .25], [178, .78],
    [193, .27], [200, .32], [226, -.39], [239, -.22], [255, -.46],
  ];
  points.forEach(([x, y], i) => trace(ridge, points[i - 1]?.[0] ?? x, x, y));
  for (let j = 0; j < SAMPLES; j++) ridge[j] += .026 * Math.sin(.42 * j) + .015 * Math.sin(1.75 * j);
  return ridge;
}

/** Separate DC: height sets the paper baseline but must not drive the speaker. */
export function analyse(ridge: Float32Array, terms: number): Spectrum {
  const cosine = new Float32Array(terms + 1), sine = new Float32Array(terms + 1);
  const mean = ridge.reduce((sum, value) => sum + value, 0) / ridge.length;
  for (let k = 1; k <= terms; k++) {
    let a = 0, b = 0;
    for (let j = 0; j < ridge.length; j++) {
      const theta = TAU * k * j / ridge.length;
      a += ridge[j] * Math.cos(theta);
      b += ridge[j] * Math.sin(theta);
    }
    cosine[k] = 2 * a / ridge.length;
    sine[k] = 2 * b / ridge.length;
  }
  return { mean, cosine, sine };
}

export function heightAt({ mean, cosine, sine }: Spectrum, phase: number) {
  let value = mean;
  for (let k = 1; k < cosine.length; k++) {
    value += cosine[k] * Math.cos(k * phase) + sine[k] * Math.sin(k * phase);
  }
  return value;
}

export function recall(data: string | null) {
  if (!data) return;
  try {
    const { ridge, terms } = JSON.parse(data);
    if (Array.isArray(ridge) && ridge.length === SAMPLES && ridge.every(v => Number.isFinite(v) && Math.abs(v) <= 1)
        && Number.isInteger(terms) && terms > 0 && terms <= MAX_HARMONICS) {
      return { ridge: Float32Array.from(ridge), terms: terms as number };
    }
  } catch { /* A damaged sketch does not prevent entering the world. */ }
}
