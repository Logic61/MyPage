import * as THREE from 'three';
import { seeded } from './environment-geometry';
import { FORECOURT_PLANTER } from './water-court';
import { TEA_PAVILION } from './hall-terrace';

const V = THREE.Vector3;
const C = THREE.Color;
const tau = Math.PI * 2;
const polar = (a: number, r: number, h: number) => new V(Math.cos(a) * r, h, Math.sin(a) * r);

/** Only the inner rectangle under the eastern tea setting is paved. Allow
 * for the full spread of each plant or rock, not just its insertion point. */
export function touchesTeaFloor(x: number, z: number, rx: number, rz = rx) {
  const { x0, x1, z0, z1 } = TEA_PAVILION.apron;
  return x + rx > x0 - 0.018 && x - rx < x1 + 0.018 && z + rz > z0 - 0.018 && z - rz < z1 + 0.018;
}

// Bounding footprints of the two limestone sculptures in garden-landscape.glb.
// Keep room for the relative motion of the plants against the fixed stone.
export function touchesScholarStone(x: number, z: number, radius: number) {
  const west = x < 0;
  const margin = radius + 0.025;
  return (
    Math.abs(x) > 5.2 - margin &&
    Math.abs(x) < 5.5 + margin &&
    Math.abs(z - (west ? 11.14 : 10.095)) < (west ? 0.31 : 0.23) + margin
  );
}

// A bed is a single, opaque, double-sided mesh. Coordinates across the
// lamina and from base to tip follow the folds even when the plant sways.
export function gardenBorder(side: number, coarse: boolean) {
  const random = seeded(6917 + side * 29);
  const range = (a: number, b: number) => a + (b - a) * random();
  const pos: number[] = [],
    colors: number[] = [],
    uv: number[] = [];
  const index: number[] = [],
    close: number[] = [];
  const pine = FORECOURT_PLANTER;
  const buffer = 0.14 + 0.018;
  let inside = true;

  // Leaves at the outer lip arch back over the soil. A soft limit bends
  // the tips, without cutting triangles or dragging the roots out of place.
  function ease(x: number, lo: number, hi: number) {
    if (x < lo + 0.077) return lo + 0.077 + 0.077 * Math.tanh((x - lo - 0.077) / 0.077);
    if (x > hi - 0.077) return hi - 0.077 + 0.077 * Math.tanh((x - hi + 0.077) / 0.077);
    return x;
  }
  function add(q: THREE.Vector3, c: THREE.Color, value: number, u = 0, v = -1) {
    let { x, y, z } = q;
    if (inside) {
      x = side * ease(x * side, -pine.x1 + buffer, -pine.x0 - buffer);
      z = ease(z, pine.z0 + buffer, pine.z1 - buffer);
    } else if (side > 0) {
      x = ease(x, 6.32, TEA_PAVILION.apron.x0 - 0.052);
    }
    pos.push(x, y, z);
    colors.push(c.r * value, c.g * value, c.b * value);
    uv.push(u, v);
    return pos.length / 3 - 1;
  }
  function strip(k: number, n: number, into = index) {
    for (let i = k - n + 1; i < k; i++) into.push(i - n, i, i - n + 1, i, i + 1, i - n + 1);
  }

  const stemColor = new C('#859449'),
    budColor = new C('#97a455');
  const green = new C('#427459'),
    tipGreen = new C('#b3c852');
  function sprig(points: THREE.Vector3[], r: number, c = stemColor) {
    for (let j = 0; j < points.length; j++) {
      for (let i = 0; i < 3; i++) {
        const k = add(
          points[j].clone().add(polar((i * tau) / 3, r * (1 - (0.44 * j) / (points.length - 1)), 0)),
          c,
          0.56 + (0.4 * j) / (points.length - 1),
        );
        if (j) {
          const l = i === 2 ? k - 2 : k + 1;
          index.push(k - 3, k, l, l, l - 3, k - 3);
        }
      }
    }
  }

  // The petiole and blade share a midrib. In silhouette the lower lobes
  // are wider, with smaller teeth on the two unequal margins.
  const sage = new C('#356453'),
    olive = new C('#98ad4f');
  const lobes = coarse
    ? [0.038, 0.055, 0.83, 0.53, 1, 0.5, 0.79, 0.56, 0.08]
    : [0.038, 0.034, 0.055, 0.55, 0.84, 0.66, 0.48, 0.86, 1, 0.72, 0.46, 0.7, 0.79, 0.52, 0.59, 0.29, 0.024];
  function leaf(node: THREE.Vector3, angle: number, size: number, height: number) {
    const tint = sage.clone().lerp(olive, range(0.02, 0.25) + height * 0.38);
    const along = polar(angle, size, size * (height * 0.78 - range(0.24, 0.6)));
    const across = polar(angle + Math.PI / 2, size * range(0.25, 0.39), 0);
    const bend = size * range(0.19, 0.35),
      twist = range(-0.61, 0.61);
    for (let j = 0; j < lobes.length; j++) {
      const t = j / (lobes.length - 1);
      const m = node
        .clone()
        .addScaledVector(along, t)
        .addScaledVector(across, twist * t * t);
      m.y += bend * Math.sin(t * 2.9);
      for (let u = -1; u <= 1; u++) {
        const w = lobes[j] * u;
        const p = m
          .clone()
          .addScaledVector(across, w * (1 + u * 0.11 * Math.cos(17 * t)))
          .addScaledVector(along, Math.abs(w) * (0.19 * t - 0.068 + u * 0.027));
        p.y += size * (0.055 * w * w + 0.43 * twist * t * w + 0.023 * Math.sin(14 * t + u) * Math.abs(w));
        const k = add(p, tint, (0.3 + 0.52 * height + 0.49 * t) * (1 + 0.12 * u), u, t);
        if (j && u === 1) strip(k, 3);
      }
    }
  }

  // Paired pinnae connect to the actual segments of the arching rachis.
  function fern(base: THREE.Vector3, h: number) {
    const count = coarse ? 4 : 6;
    for (let f = 0; f < count; f++) {
      const a = f * 2.4 + random() * 0.57;
      const reach = h * range(0.61, 1.12),
        lift = h * range(0.44, 0.88);
      const rachis = Array.from({ length: 9 }, (_, i) => {
        const t = i / 8;
        return base.clone().add(polar(a, reach * t * (0.66 + 0.34 * t), lift * Math.sin(t * 2.27)));
      });
      sprig(rachis, 0.0024, budColor);
      const col = tipGreen.clone().lerp(green, range(0.32, 0.82));
      const pairs = coarse ? 8 : 13;
      for (let j = 1; j <= pairs; j++) {
        const t = 0.13 + (0.84 * j) / pairs;
        for (const sign of [-1, 1]) {
          const at = (t + sign * 0.011) * 8,
            l = Math.floor(at);
          const node = rachis[l].clone().lerp(rachis[l + 1], at - l);
          const len = (0.031 + (0.147 + 0.019 * Math.sin(17 * t + f)) * Math.sin(Math.PI * t) ** 0.72) * h;
          const phi = a + sign * (1.25 - 0.44 * t + 0.046 * Math.sin(j + f));
          const dir = polar(phi, len, len * (0.48 - 0.72 * t + 0.133 * Math.cos(f + sign * 3 * t)));
          const w = polar(phi + Math.PI / 2, h * (0.009 + 0.016 * Math.sin(Math.PI * t)), 0);
          const steps = coarse ? 2 : 4;
          for (let i = 0; i <= steps; i++) {
            const s = i / steps;
            const m = node.clone().addScaledVector(dir, s);
            m.y += len * 0.14 * Math.sin(Math.PI * s);
            for (let u = -1; u <= 1; u++) {
              const offset = u * (0.042 + Math.sin(Math.PI * s) * (1.35 - 0.78 * s));
              const p = m.clone().addScaledVector(w, offset);
              p.y += w.length() * ((0.14 + 0.26 * Math.cos(f * 3.8 + 7 * t)) * u - 0.24 * offset * offset);
              const k = add(p, col, (0.55 + 0.36 * t + 0.26 * s) * (1 + u * 0.1), u, s);
              if (i && u === 1) strip(k, 3);
            }
          }
        }
      }
    }
  }

  // Garden chrysanthemums. The tip of the stem is the origin of the
  // receptacle. Everything above it is measured in units of head radius.
  const ivory = new C('#fffdf1'),
    apricot = new C('#fc9034');
  const honey = new C('#febe32'),
    amber = new C('#cc5817');
  const bract = new C('#70843b');
  function flower(head: THREE.Vector3, up: THREE.Vector3, radius: number, opening: number, warmth: number) {
    const axis = new V(-up.z, 0, up.x).normalize();
    const other = up.clone().cross(axis);
    const out = new V(),
      across = new V(),
      q = new V();
    function turn(a: number) {
      out.copy(axis).multiplyScalar(Math.cos(a)).addScaledVector(other, Math.sin(a));
      across.crossVectors(up, out);
    }
    function at(r: number, y: number, w = 0) {
      return q
        .copy(head)
        .addScaledVector(out, r * radius)
        .addScaledVector(up, y * radius)
        .addScaledVector(across, w * radius);
    }
    const phase = random() * tau;
    const bud = opening < 0.22;
    const edge = ivory.clone().lerp(apricot, warmth);
    const heart = honey.clone().lerp(amber, warmth);
    // Overlapping green bracts fold up around a closed bud and turn
    // back below an open flower, so side views have no exposed stalk.
    const scales = bud ? 9 : 7;
    for (let i = 0; i < scales; i++) {
      turn(phase + (tau * i) / scales);
      const k = add(at(0, -0.22), bract, 0.55);
      add(at(0.24, -0.085, -0.125), bract, 0.75);
      add(at(0.24, -0.085, 0.125), bract, 0.92);
      add(at(bud ? 0.25 : 0.36, bud ? 0.23 : 0.066), budColor, 0.96);
      index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
    if (bud) {
      // The first colour shows through the overlapping tips.
      for (let i = 0; i < 7; i++) {
        turn(phase + 2.39996 * i);
        const k = add(at(0.21, -0.05), bract, 0.71);
        add(at(0.28, 0.19, -0.143), budColor, 0.98);
        add(at(0.28, 0.19, 0.143), budColor, 0.91);
        add(at(0.14, 0.35, -0.081), edge, 0.77);
        add(at(0.14, 0.35, 0.081), edge, 0.88);
        add(at(0, 0.389), edge, 0.96);
        index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4, k + 3, k + 5, k + 4);
      }
      return;
    }

    // Short, incurved inner rays nest inside the older reflexed outer
    // petals. The oldest rays carry the silhouette even from the bridge.
    const shade = new C();
    const whorls = [21, 17, 13, 10];
    const steps = coarse ? 3 : 6;
    for (let layer = 0; layer < whorls.length; layer++) {
      const n = whorls[layer];
      const inner = layer / 3;
      const extra = !coarse && (layer === 1 || layer === 2);
      if (coarse && layer === 2) continue;
      for (let i = 0; i < n; i++) {
        turn(phase + layer * 2.4 + (tau * (i + range(-0.14, 0.14))) / n);
        const reach = (1 - 0.63 * inner) * range(0.89, 1.1);
        const lift = range(-0.215, 0.142) + inner * 0.49 + (1 - opening) * 0.81;
        const arch = range(0.16, 0.31) * (1 - 0.43 * inner);
        const twist = range(-0.54, 0.54),
          drift = range(-0.138, 0.138);
        const width = range(0.097, 0.143) * (1 - 0.42 * inner);
        const tone = range(0.85, 1.11);
        for (let j = 0; j <= steps; j++) {
          const t = j / steps,
            bow = Math.sin(t * Math.PI);
          const r = 0.099 + reach * (opening * t + (1 - opening) * bow * 0.48) - inner * 0.109 * t ** 4;
          const h = 0.015 + lift * t + arch * bow + 0.089 * inner;
          const w = width * (0.24 + Math.sin(Math.PI * t * 0.985) ** 0.54 * (0.39 + 1.03 * t));
          shade.copy(heart).lerp(edge, (1 - 0.7 * inner * inner) * (1 - (1 - t) ** 1.55));
          for (let u = -1; u <= 1; u++) {
            const p = at(
              r - 0.029 * u * u * t ** 6,
              h + w * (0.46 * u * u + u * twist * t),
              w * u + drift * t * t,
            );
            const k = add(p, shade, tone * (0.42 + 0.94 * Math.sqrt(t)) * (1 + 0.083 * u), u, t + 2);
            if (j && u === 1) strip(k, 3, extra ? close : index);
          }
        }
      }
    }

    // Individual tightly furled florets along a spiral. Taller ones catch light above the surrounding rays.
    const n = coarse ? 13 : 27;
    for (let i = 0; i < n; i++) {
      turn(phase + i * 2.39996);
      const r = 0.209 * Math.sqrt(i / n);
      const y = 0.52 + (1 - opening) * 0.79 - r * 0.67 + range(-0.067, 0.07);
      const w = coarse ? 0.082 : 0.057;
      const tint = heart.clone().lerp(edge, range(0.034, 0.21));
      const k = add(at(r * 0.61, 0.04), amber, 0.54);
      add(at(r + w, y, -w), tint, 0.94);
      add(at(r + w, y, w), tint, 1.05);
      add(at(r - w, y + 0.052), tint, 1.12);
      index.push(k, k + 1, k + 2, k, k + 2, k + 3, k, k + 3, k + 1, k + 1, k + 3, k + 2);
    }
  }

  function plume(base: THREE.Vector3, h: number) {
    const soft = new C('#ead3a1'),
      straw = new C('#ac8550');
    for (let i = 0; i < (coarse ? 3 : 6); i++) {
      const phi = i * 2.4 + random(),
        l = h * range(0.68, 1.07);
      const stalk = (t: number) => base.clone().add(polar(phi, l * t * t * 0.31, l * (t - 0.11 * t ** 5)));
      sprig([base, stalk(0.47), stalk(0.77), stalk(1)], 0.0028, straw);
      for (let j = 0; j < (coarse ? 12 : 27); j++) {
        const t = 0.74 + (0.25 * j) / (coarse ? 12 : 27);
        const axis = stalk(t),
          a = 2.399 * j + i;
        const tip = stalk(t + 0.056).add(polar(a, 0.047 * (1.18 - t) * 1.45, 0.029));
        const mid = axis.clone().lerp(tip, 0.62);
        const w = polar(a + 1.57, range(0.002, 0.006), 0);
        const k = add(axis, straw, 0.86);
        add(mid.clone().sub(w), soft, 1);
        add(mid.clone().add(w), soft, 1.35);
        add(tip, soft, 1.65);
        index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      }
    }
  }
  // A few low mats between the roots and the curb. Use a separate stream
  // so thinning the small leaves never shifts a flowering shoot.
  function groundCover() {
    const scatter = seeded(4813 + side * 94);
    for (const [x, z] of [
      [4.59, 9.76],
      [5.13, 9.66],
      [4.56, 10.32],
      [4.62, 11.39],
      [4.92, 11.68],
      [4.64, 10.94],
      [5.61, 10.49],
    ]) {
      for (let i = 0; i < 6; i++) {
        const a = scatter() * tau;
        const base = new V(x * side, 0.327, z).add(polar(a, scatter() * 0.186, 0));
        const length = 0.083 + scatter() * 0.087;
        const col = green.clone().lerp(tipGreen, scatter() * 0.43);
        for (let f = 0; f < (coarse ? 4 : 7); f++) {
          const phi = a + f * 2.4;
          const w = polar(phi + 1.57, length * 0.099, 0);
          const h = length * (0.57 + 0.44 * Math.sin(f * 3.6 + a));
          for (let j = 0; j <= 4; j++) {
            const t = j / 4;
            const p = base.clone().add(polar(phi, length * t * (0.52 + 0.44 * t), h * Math.sin(t * 2.23)));
            for (let u = -1; u <= 1; u++) {
              const v = p.clone().addScaledVector(w, u * (0.03 + Math.sin(t * Math.PI) ** 0.7));
              v.y += w.length() * u * (0.23 * u + 0.26 * Math.sin(phi)) * Math.sin(Math.PI * t);
              const k = add(v, col, (0.19 + 0.87 * t) * (1 + 0.18 * u), u, t);
              if (j && u === 1) strip(k, 3);
            }
          }
        }
      }
    }
  }

  // Keep the branching plan independent of petal, grass and fern detail.
  // Switching quality must not rearrange the plants around the player.
  const plan = seeded(703 + side * 218);
  const pick = (a: number, b: number) => a + plan() * (b - a);
  const west = side < 0;
  // The two GLB scholar stones sit on opposite sides of their pines.
  // Allow for a blossom's spread and for relative motion against the rock
  // and the smaller cymbidiums already growing in the original beds.
  function fits(head: THREE.Vector3, r: number) {
    const x = Math.abs(head.x),
      z = head.z;
    if (!inside) return side < 0 || x + r < TEA_PAVILION.apron.x0 - 0.13;
    if (x < -pine.x1 + 0.3 || x > -pine.x0 - 0.3 || z < pine.z0 + 0.3 || z > pine.z1 - 0.3) return false;
    if (Math.hypot(x - 5.1, z - 10.645) < 0.33 + r) return false;
    if (touchesScholarStone(head.x, z, r)) return false;
    return Math.hypot(x - (west ? 4.76 : 4.9), z - (west ? 9.97 : 11.34)) > 0.153 + r;
  }
  const placed: { head: THREE.Vector3; spread: number }[] = [];
  function clump(x: number, z: number, height: number, warmth: number, shoots: number) {
    const root = new V(x * side, inside ? 0.324 : 0.268, z);
    const phase = plan() * tau;
    for (let s = 0; s < shoots; s++) {
      const angle = phase + s * 2.4 + pick(-0.35, 0.35);
      const h = height * (s === 0 ? 1 : pick(0.606, 0.965));
      const reach = s === 0 ? pick(0.018, 0.073) : pick(0.09, 0.169);
      const points = Array.from({ length: 7 }, (_, j) => {
        const t = j / 6;
        return root.clone().add(polar(angle, reach * (0.14 + 0.86 * Math.sin(t * 1.69)), t * h * 0.76));
      });
      sprig(points, 0.0055);
      for (let j = 1; j <= 6; j++) {
        leaf(
          points[j],
          angle + 2.4 * j,
          pick(0.109, 0.165) * (1.17 - (0.54 * j) / 6 - 0.28 * (j / 6) ** 3),
          j / 7,
        );
      }
      const branches = s === 0 ? 4 : 3;
      for (let j = 0; j < branches; j++) {
        const fork = points[6 - j];
        const opening = j === 0 ? pick(0.82, 1) : j === 3 || plan() < 0.26 ? 0 : pick(0.39, 1);
        const radius = pick(0.037, 0.058);
        const spread = radius * (0.36 + 0.8 * opening);
        // Reserve space for the whole head before growing the side shoot.
        // This also keeps the easing at the stone edge off the petals.
        const head = new V();
        let dir = angle + 2.4 * j + pick(-0.75, 0.75);
        for (let attempt = 0; attempt < 6; attempt++, dir += 2.4) {
          head.copy(fork).add(polar(dir, j ? pick(0.069, 0.126) : pick(0.021, 0.057), 0));
          head.y = root.y + h * (j ? pick(0.762, 0.97) : 1);
          if (!fits(head, spread)) continue;
          if (placed.some((p) => p.head.distanceToSquared(head) < (p.spread + spread + 0.01) ** 2)) continue;
          placed.push({ head, spread });
          const up = polar(dir + pick(-0.63, 0.63), pick(0.18, j ? 1.44 : 0.91), 1).normalize();
          const mid = fork
            .clone()
            .lerp(head, 0.54)
            .add(polar(dir, j ? 0.017 : 0.004, -0.014));
          sprig([fork, mid, head.clone().addScaledVector(up, -0.021), head], 0.0035);
          leaf(mid, dir + pick(0.87, 1.93), pick(0.028, 0.051), 0.73);
          flower(head, up, radius, opening, THREE.MathUtils.clamp(warmth + pick(-0.065, 0.083), 0, 1));
          break;
        }
      }
    }
  }

  if (west) {
    clump(4.95, 9.78, 0.62, 0.79, 4);
    clump(4.69, 10.19, 0.47, 0.5, 2);
    clump(4.74, 11.23, 0.701, 0.052, 5);
    clump(4.94, 11.49, 0.45, 0.11, 2);
    clump(5.38, 11.607, 0.6, 0.28, 3);
  } else {
    clump(4.78, 9.88, 0.49, 0.12, 4);
    clump(4.69, 10.19, 0.47, 0.03, 2);
    clump(4.72, 11.15, 0.635, 0.81, 4);
    clump(4.75, 11.58, 0.45, 0.43, 2);
    clump(5.38, 11.39, 0.72, 0.06, 3);
  }
  for (const [x, z] of [
    west ? [5.36, 10.06] : [5.5, 9.668],
    [4.595, 10.84],
    west ? [5.5, 11.61] : [5.52, 11.18],
    [4.77, 11.48],
    [4.81, 9.72],
  ]) {
    fern(new V(side * x, 0.32, z), x > 5.4 || x < 4.6 ? range(0.23, 0.28) : range(0.35, 0.45));
  }
  for (const [x, z] of [
    west ? [5.28, 9.92] : [5.31, 9.69],
    west ? [5.61, 11.5] : [5.49, 11.08],
    [4.62, 10.56],
  ])
    plume(new V(side * x, 0.32, z), range(0.59, 0.77));

  groundCover();
  inside = false;
  for (const [x, z] of [
    [6.84, 10.18],
    [7.42, 10.04],
    [7.75, 10.54],
    [8.29, 10.07],
    [8.48, 11.05],
  ]) {
    clump(x, z, pick(0.47, 0.66), pick(0.07, 0.74), 3);
    fern(new V(side * (x + 0.035), 0.27, z - 0.13), range(0.39, 0.55));
  }
  for (const [x, z] of [
    [7.33, 10.56],
    [8.28, 11.39],
  ])
    plume(new V(side * x, 0.29, z), 0.96);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.setAttribute('leafUV', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index.concat(close));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return { geometry: g, distanceCount: index.length };
}
