import * as THREE from 'three';
import { distanceIndex, seeded } from './environment-geometry';
import { gardenBorder, touchesScholarStone, touchesTeaFloor } from './garden-border';
import { CHESS_PATH, COURT_OUTLINE } from './hall-terrace';
import type { Collider } from './types';

const V = THREE.Vector3,
  C = THREE.Color,
  tau = 2 * Math.PI;
const radial = (angle: number, radius: number, y: number) =>
  new V(Math.cos(angle) * radius, y, Math.sin(angle) * radius);

/** Indexed strips, shared normals along a stem, separate shaded lobes on the foliage. */
class Bed {
  positions: number[] = [];
  colors: number[] = [];
  index: number[] = [];
  leafUV: number[] = [];
  barkUV: number[] = [];
  vertex(p: THREE.Vector3, c: THREE.Color, light = 1) {
    this.positions.push(p.x, p.y, p.z);
    this.colors.push(c.r * light, c.g * light, c.b * light);
    return this.positions.length / 3 - 1;
  }
  quad(a: number, b: number, c: number, d: number) {
    this.index.push(a, b, d, b, c, d);
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    if (this.leafUV.length) g.setAttribute('leafUV', new THREE.Float32BufferAttribute(this.leafUV, 2));
    if (this.barkUV.length) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.barkUV, 2));
    g.setIndex(this.index);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
}

type Finish = 'foliage' | 'mapleWood' | 'grasses' | 'grove' | 'pots' | 'stone';
type GardenSheet = {
  name: string;
  finish: Finish;
  shadow: boolean;
  vertices: [string, THREE.TypedArray, number][];
  indices: THREE.TypedArray;
  centre: [number, number, number];
  radius: number;
  canopy?: { rim: Uint32Array; metres: number; x: number; z: number };
  density?: { centre: [number, number, number]; cutoff: number; count: number };
};
export interface Garden {
  coarse: boolean;
  beds: GardenSheet[];
  colliders: Collider[];
}

export function plantTerraces(
  root: THREE.Group,
  colliders: Collider[],
  clock: { value: number },
  coarse: boolean,
  ready?: Garden,
) {
  const materials: THREE.Material[] = [],
    geometries: THREE.BufferGeometry[] = [];
  function surface(name: string, roughness: number, metalness = 0) {
    const m = new THREE.MeshStandardMaterial({
      name,
      vertexColors: true,
      side: THREE.DoubleSide,
      roughness,
      metalness,
    });
    materials.push(m);
    return m;
  }
  const foliage = surface('Maple canopy leaves', 0.76);
  const mapleWood = surface('Maple fissured bark', 0.84);
  const grasses = surface('Bank grasses and woodland flowers', 0.84);
  const grove = surface('Botanical autumn chrysanthemums and ferns', 0.73);
  for (const m of [foliage, grasses, grove]) {
    m.onBeforeCompile = (shader) => {
      shader.uniforms.courtWind = clock;
      if (m === foliage) {
        shader.vertexShader =
          'attribute vec2 leafUV; varying vec2 blade;\n' +
          shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nblade=leafUV;');
        shader.fragmentShader =
          'varying vec2 blade;\n' +
          shader.fragmentShader.replace(
            '#include <color_fragment>',
            `
          #include <color_fragment>
          // Veins fan out from the petiole toward the five tips. Fade the fine
          // lateral veins before they become subpixel lines at the gate.
          vec2 p=blade-vec2(0.,.08);
          float a=atan(p.x,p.y);
          float lateral=abs(fract(a/.74+.5)-.5)*length(p);
          float footprint=max(fwidth(blade.y),fwidth(blade.x));
          float midrib=1.-smoothstep(.002,.008+footprint,lateral);
          float secondary=1.-smoothstep(.015,.075,abs(fract(9.*length(p)-lateral*4.)-.5));
          float veins=(midrib*.42+.17*secondary)*(1.-smoothstep(.01,.10,footprint));
          diffuseColor.rgb*=vec3(1.,1.+veins*.35,1.)*(.78+.42*length(blade)+veins);
        `,
          );
      }
      if (m === grove) {
        shader.vertexShader =
          'attribute vec2 leafUV; varying vec2 lamina;\n' +
          shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nlamina=leafUV;');
        shader.fragmentShader =
          'varying vec2 lamina;\n' +
          shader.fragmentShader.replace(
            '#include <color_fragment>',
            `
          #include <color_fragment>
          float x=abs(lamina.x), y=lamina.y;
          float resolution=1.-smoothstep(.055,.24,fwidth(y)+fwidth(x)*.48);
          if(y>=0. && y<1.5){
            float rib=1.-smoothstep(.01,.09,x);
            float sideVein=abs(fract((y-x*(.086+.109*y))*5.2+.5)-.5);
            float vein=1.-smoothstep(.014,.11,sideVein);
            diffuseColor.rgb*=1.+resolution*(vein*.19*(1.-x)+rib*.38);
          }
          if(y>1.5){
            float ribs=sin(lamina.x*12.+y*.63)*.043*resolution;
            diffuseColor.rgb*=(1.+ribs+.12*x*x)*vec3(1.11,1.09,1.08);
          }
        `,
          );
      }
      shader.vertexShader =
        'uniform float courtWind;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        vec3 p=position;
        float weight=${m === foliage ? 'smoothstep(.6,4.6,p.y)' : 'smoothstep(.32,.85,p.y)*.32'};
        float phase=dot(p,vec3(.87,.16,.46));
        float breeze=sin(courtWind*1.52+phase)+.29*sin(courtWind*2.43+p.x*3.9+p.z*3.);
        transformed+=weight*breeze*vec3(.036,.011,.009);
      `,
        );
    };
    m.customProgramCacheKey = () => m.name;
  }
  const finish = {
    foliage, mapleWood, grasses, grove,
    stone: surface('Mossy granite outcrops', 0.89),
    pots: surface('Celadon glaze', 0.31, 0.09),
  };
  const garden = ready?.coarse === coarse ? ready : drawTerraces(coarse);
  colliders.push(...garden.colliders);
  for (const item of garden.beds) {
    const g = new THREE.BufferGeometry();
    for (const [key, array, size] of item.vertices) g.setAttribute(key, new THREE.BufferAttribute(array, size));
    g.setIndex(new THREE.BufferAttribute(item.indices, 1));
    g.boundingSphere = new THREE.Sphere(new V(...item.centre), item.radius);
    geometries.push(g);
    const m = finish[item.finish];
    const mesh = new THREE.Mesh(g, m);
    mesh.name = item.name;
    mesh.castShadow = item.shadow;
    mesh.receiveShadow = true;
    mesh.userData.ignoreInteractionRay = m === foliage || m === grove || m === grasses;
    // Draw foliage after solid walls, before the cliff and pine backdrop.
    if (m !== finish.pots) mesh.renderOrder = 1;
    if (item.canopy) {
      const { rim, metres, x, z } = item.canopy;
      distanceIndex(mesh, rim, metres, x, z);
    }
    if (item.density) {
      const { centre, cutoff, count } = item.density;
      const middle = new V(...centre);
      mesh.onBeforeRender = (_r, _s, eye, geometry) => {
        geometry.setDrawRange(0, eye.position.distanceToSquared(middle) > cutoff ? count : geometry.index!.count);
      };
    }
    root.add(mesh);
  }
  return () => {
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
  };
}

/** Run the same seeded survey in a worker or, when workers are disabled, here. */
export function drawTerraces(coarse: boolean): Garden {
  const beds: GardenSheet[] = [];
  const colliders: Collider[] = [];
  function mount(b: Pick<Bed, 'build'>, finish: Finish, name: string, shadow = true): GardenSheet {
    const g = b.build();
    if (!g.boundingSphere) g.computeBoundingSphere();
    const sheet: GardenSheet = {
      finish, name, shadow,
      vertices: Object.entries(g.attributes).map(([key, attr]) => [key, attr.array, attr.itemSize]),
      indices: g.index!.array,
      centre: g.boundingSphere!.center.toArray(),
      radius: g.boundingSphere!.radius,
    };
    g.dispose();
    beds.push(sheet);
    return sheet;
  }
  const rng = seeded(235344);
  const range = (a: number, b: number) => a + (b - a) * rng();
  const stone = new Bed(),
    banks = Array.from({ length: 4 }, () => new Bed()),
    pots = new Bed(),
    litter = new Bed();
  // Break up the distant rim so it can be culled in quarters.
  const bankAt = (x: number, z: number) => banks[(x > 0 ? 1 : 0) + (z > 3 ? 2 : 0)];
  function stem(points: THREE.Vector3[], radius: number, tip: number, color: THREE.Color, bed: Bed) {
    const sides = radius > 0.07 ? 12 : radius > 0.019 ? 7 : 4;
    // Ease the forks into one another and vary the cambium around thick limbs.
    if (radius > 0.022 && points.length >= 3) {
      const path = new THREE.CatmullRomCurve3(points);
      points = path.getPoints((points.length - 1) * 4);
      points.forEach((p, i) => {
        const offset = radius * 0.33 * Math.sin((i * Math.PI) / 4);
        p.x += offset * Math.sin(i * 1.03 + p.z);
        p.z += offset * Math.cos(i * 0.76 + p.x);
      });
    }
    const bark = !banks.includes(bed);
    const seam = bark && radius > 0.013 ? 1 : 0;
    const rings = sides + seam;
    const offset = points[0].x * 0.34 + points[0].z * 0.85;
    const repeats = Math.max(0.095, (tau * radius) / 0.77);
    let length = 0;
    let axis = new V(0, 0, 1);
    for (let j = 0; j < points.length; j++) {
      if (j && bark) length += points[j].distanceTo(points[j - 1]);
      const p = points[j],
        tangent = points[Math.min(j + 1, points.length - 1)]
          .clone()
          .sub(points[Math.max(j - 1, 0)])
          .normalize();
      const across = new V().crossVectors(tangent, axis).normalize();
      axis.crossVectors(across, tangent).normalize();
      const r =
        THREE.MathUtils.lerp(radius, tip, j / (points.length - 1)) *
        (radius > 0.07 ? (j === 0 ? 1.35 : 0.85 + 0.085 * Math.sin(j * 0.92)) : 1);
      const start = bed.positions.length / 3;
      for (let i = 0; i < rings; i++) {
        const a = (tau * i) / sides,
          fluted = r * (1 + 0.095 * Math.cos(5 * a + j * 0.33));
        const q = p
          .clone()
          .addScaledVector(across, Math.cos(a) * fluted)
          .addScaledVector(axis, Math.sin(a) * fluted);
        const k = bed.vertex(q, color, 0.74 + 0.22 * Math.cos(3 * a + j * 0.3));
        // UVs follow the actual arc length and transported frame of the branch.
        if (bark) bed.barkUV.push(offset + (repeats * i) / sides, offset + length * 0.98);
        if (j && i < sides) {
          const l = start + ((i + 1) % rings);
          bed.quad(k - rings, k, l, l - rings);
        }
      }
    }
  }

  // Five-lobed leaves. Each blade folds along a raised rib, so an edge-on
  // view through the crown still has a silhouette, including in the shadow map.
  function mapleLeaf(
    b: Bed,
    p: THREE.Vector3,
    angle: number,
    size: number,
    color: THREE.Color,
    fall: number,
  ) {
    const f = radial(angle, size, fall * size),
      w = radial(angle + Math.PI / 2, size, range(-0.47, 0.47) * size);
    const base = b.vertex(p, color, 0.63);
    if (!banks.includes(b)) b.leafUV.push(0, 0);
    let prev = 0;
    for (let i = 0; i <= 10; i++) {
      const a = (i - 5) * 0.37,
        r = i % 2 ? (i === 5 ? 1 : 0.82) : 0.34;
      const q = p
        .clone()
        .addScaledVector(f, Math.cos(a) * r + 0.19)
        .addScaledVector(w, Math.sin(a) * r);
      q.y -= (i % 2 ? 0.14 : 0.04) * size;
      const k = b.vertex(q, color, i % 2 ? 1.24 : 0.84);
      if (!banks.includes(b)) b.leafUV.push(Math.sin(a) * r, Math.cos(a) * r + 0.19);
      if (i) b.index.push(base, k, prev);
      prev = k;
    }
  }

  function maple(
    x: number,
    y: number,
    z: number,
    height: number,
    spread: number,
    lean: number,
    autumn: boolean,
    seed: number,
  ) {
    const random = seeded(seed),
      leaf = new Bed(),
      wood = new Bed();
    const twigs: THREE.Vector3[] = [];
    // Shape the branch skeleton in the planting bed, leaving room for the
    // entire blade and its wind excursion. Never slice a leaf at a wall.
    const side = Math.sign(x);
    const potted = y > 1;
    const byHall = !potted && z < -8;
    const byGallery = Math.abs(x) > 14;
    // Half-width of hall wall 6.24 m, lowest soffit 6.14 m. The return
    // roofs reach z=-7.91 m. The gate hips reach 3.14 m either side.
    const inner = potted ? 3.51 : byHall ? 6.58 : byGallery ? 14.09 : 3.41;
    const back = potted ? -7.75 : z > 0 ? (side < 0 ? 9.66 : 11.75) : -Infinity;
    function limit(v: number, edge: number, taper: number) {
      if (v <= edge - taper) return v;
      return edge - taper + taper * Math.tanh((v - edge + taper) / taper);
    }
    function train(v: THREE.Vector3, margin = 0.28) {
      const taper = potted ? 0.43 : 1.24;
      v.x = -side * limit(-side * v.x, -inner - margin, taper);
      v.z = -limit(-v.z, -back - margin, taper);
      if (byHall) {
        v.z = limit(v.z, -8.05 - margin, 1.23);
        v.y = limit(v.y, 5.85 - margin, 0.93);
      }
      if (potted) v.x = side * limit(side * v.x, 5.62 - margin, 0.48);
      return v;
    }
    const bark = new C('#604232'),
      base = new V(x, y - 0.07, z);
    const crown = base.clone().add(new V(lean, height * 0.52, 0.08));
    const trunk = [
      base,
      base.clone().add(new V(-lean * 0.08, height * 0.11, 0.03)),
      base.clone().add(new V(lean * 0.27, height * 0.29, -0.11)),
      base.clone().add(new V(lean * 0.93, height * 0.4, -0.08)),
      crown,
    ];
    stem(trunk, height * 0.042, height * 0.013, bark, wood);
    if (height > 2)
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4,
          r = height * 0.11;
        stem(
          [
            base.clone().add(new V(0, 0.083 * height, 0)),
            base.clone().add(radial(a, 0.37 * r, 0.033 * height)),
            base.clone().add(radial(a, 0.82 * r, 0.015 * height)),
            base.clone().add(radial(a + 0.19, r, -0.02)),
          ],
          height * 0.022,
          0.014,
          bark,
          wood,
        );
      }
    const palette = autumn
      ? ['#75241b', '#aa3018', '#da4b19', '#f88a28']
      : ['#42491b', '#647525', '#9a962c', '#d4b43c'];
    for (let i = 0; i < 10; i++) {
      const a = i * 2.4 + 0.3 * random(),
        h = i / 10;
      const start = trunk[i < 4 ? 2 : i < 8 ? 3 : 4],
        reach = spread * (1 - 0.49 * h) * (0.63 + 0.42 * random());
      const end = train(crown.clone().add(radial(a, reach, (0.025 + 0.39 * h) * height)));
      const mid = train(
        start
          .clone()
          .lerp(end, 0.48)
          .add(radial(a + 1.57, 0.19 * spread, -height * 0.042)),
      );
      stem(
        [
          start,
          mid,
          mid
            .clone()
            .lerp(end, 0.65)
            .add(new V(0, 0.057 * height, 0)),
          end,
        ],
        height * 0.015,
        0.01,
        bark,
        wood,
      );
      for (let j = 0; j < 6; j++) {
        const angle = a + (j % 2 ? -1 : 1) * (0.28 + random() * 1.47);
        const root = mid.clone().lerp(end, j / 6);
        const knot = train(
          root
            .clone()
            .add(radial(angle, spread * (0.21 + 0.29 * random()), height * (0.025 + random() * 0.14))),
        );
        const fork = root
          .clone()
          .lerp(knot, 0.46)
          .add(new V(0, 0.066 * height, 0));
        stem([root, fork, knot], height * 0.005, 0.003, bark, wood);
        const shade = Math.floor(random() * 2.65);
        for (let k = 0; k < 4; k++) {
          const phi = angle + (k - 1.5) * 0.96;
          const point = train(
            knot
              .clone()
              .add(radial(phi, spread * (0.1 + random() * 0.22), height * (random() * 0.094 - 0.038))),
            0.38,
          );
          const tip = k % 2 === 0 ? fork : knot;
          stem([tip, point], 0.008, 0.003, bark, wood);
          // Independent streams keep the branch skeleton the same on mobile.
          const center = new C(palette[shade]).lerp(new C(palette[shade + 1]), random());
          const count = potted ? (coarse ? 7 : 13) : coarse ? 10 : 20;
          for (let n = 0; n < count; n++) {
            const az = n * 2.4,
              t = Math.sqrt((n + 0.5) / count);
            const p = train(
              point
                .clone()
                .add(radial(az, spread * 0.158 * t, spread * (range(-0.05, 0.064) - 0.047 * t * t))),
              coarse ? 0.31 : 0.25,
            );
            if (!coarse && n % 3 === 1) twigs.push(point, p);
            const tint = center.clone().multiplyScalar(range(0.58, 1.45) * (1.09 - 0.31 * t));
            mapleLeaf(
              leaf,
              p,
              az + range(-0.9, 0.9),
              Math.min(0.142, spread * 0.097) * range(0.54, 1.14) * (coarse ? 1.31 : 1),
              tint,
              range(-0.7, 0.51),
            );
          }
        }
      }
    }
    const crownSheet = mount(leaf, 'foliage', 'Maple canopy ' + seed);
    // At bridge distance a maple blade is only a few pixels across.
    // Keep every leaf, its midrib and the two lateral lobes instead of
    // removing whole branches. The close view retains all five lobes.
    const silhouette:number[]=[];
    for(let i=0;i<leaf.positions.length/3;i+=12){
      // Keep the two re-entrant folds (3,9). A hull through just the tips
      // would nearly double each blade's area and brighten the distant tree.
      silhouette.push(i,i+3,i+2,i,i+6,i+3,i,i+9,i+6,i,i+10,i+9);
    }
    crownSheet.canopy = { rim: new Uint32Array(silhouette), metres: 17 + spread, x, z };
    // Cull each tree with its own bounds. The last indices are sub-pixel
    // petioles beyond the crown. The silhouette, forks and leaves stay intact.
    const limbs = wood.index.length;
    for (let j = 0; j < twigs.length; j += 2) stem([twigs[j], twigs[j + 1]], 0.0032, 0.0015, bark, wood);
    const tree = mount(wood, 'mapleWood', 'Maple branches ' + seed);
    const full = wood.index.length;
    const cutoff = (spread * 1.5 + 6.5) ** 2;
    if (full > limbs) tree.density = { centre: crown.toArray(), cutoff, count: limbs };
  }

  // The spur crosses two old planting strips. Keep the discarded plants'
  // seeded draws so clearing this path never rearranges the rest of the garden.
  function clearWalk(bed: Bed, x: number, z: number, rx: number, rz = rx) {
    const overlaps = CHESS_PATH.some(({ x0, x1, z0, z1 }) =>
      x + rx > x0 - .02 && x - rx < x1 + .02 && z + rz > z0 - .02 && z - rz < z1 + .02);
    return overlaps ? new Bed() : bed;
  }
  function boulder(x: number, y: number, z: number, w: number, h: number, d: number) {
    if (touchesTeaFloor(x, z, w * 1.48, d * 1.14)) return;
    const rock = clearWalk(stone, x, z, w * 1.48, d * 1.14);
    const n = 9,
      tilt = range(-0.3, 0.3),
      phase = range(0, tau),
      color = new C('#786e58').lerp(new C('#98948c'), rng());
    const light = [0.28, 0.48, 0.8, 1, 0.9];
    for (let j = 0; j < 5; j++) {
      const r = [0.67, 0.95, 1, 0.76, 0.27][j],
        dy = [-0.87, -0.12, 0.51, 0.84, 1][j];
      const first = rock.positions.length / 3;
      for (let i = 0; i < n; i++) {
        const a = (tau * i) / n + phase,
          t = r * range(0.83, 1.1);
        const q = new V(
          x + w * (t * Math.cos(a) + tilt * dy),
          y + h * (dy + range(-0.095, 0.095)),
          z + d * t * Math.sin(a),
        );
        const c = j > 2 ? color.clone().lerp(new C('#768137'), rng() * 0.76) : color;
        const k = rock.vertex(q, c, light[j] * range(0.79, 1.08)),
          next = first + ((i + 1) % n);
        if (j) rock.quad(k - n, k, next, next - n);
        if (j === 4 && i > 1) rock.index.push(first, k, k - 1);
      }
    }
  }

  const shadeGrass = new C('#65834a'),
    dryGrass = new C('#d7ab60');
  function tuft(x: number, y: number, z: number, h: number, flowers = false) {
    if (touchesTeaFloor(x, z, h * 0.89 + 0.084)) return;
    const bank = clearWalk(bankAt(x, z), x, z, h * 0.89 + 0.084);
    const shade = 0.5 + 0.5 * Math.sin(x * 3.72 + Math.cos(z * 2.3));
    const dark = new C('#315a40').lerp(new C('#64662c'), shade),
      pale = new C('#a6bb65').lerp(new C('#d9b669'), shade);
    const pine = Math.abs(x) > 4.4 && Math.abs(x) < 5.8 && z > 9.46 && z < 11.83;
    const detailed = pine || (z > 9.65 && z < 12 && Math.abs(x) > 6.55 && Math.abs(x) < 10.55);
    const density = coarse ? 6 : 10;
    for (let i = 0; i < density; i++) {
      const a = i * 2.399,
        lift = h * range(0.47, 1.01),
        r = h * range(0.19, 0.83),
        breadth = range(0.004, 0.014);
      const base = new V(x, y - 0.031, z).add(radial(a, Math.min(h * 0.139, 0.036), 0));
      const color = dark.clone().lerp(pale, rng() * 0.78);
      // Under the pines the player can look almost straight down onto
      // the blades. Follow one bowed, tapering strip all the way to its tip.
      if (detailed) {
        const dry = Math.sin(z * 11 + x * 3 + i * 0.904);
        const arc = coarse ? 4 : 7;
        const length = r * (pine ? 0.87 : 1);
        if (pine && touchesScholarStone(base.x, base.z, length + breadth)) continue;
        const rise = lift * (pine ? 0.88 : 1);
        const phi = a + 2.4 * dry;
        const waist = breadth * (0.62 + 0.16 * dry);
        const w = radial(phi + Math.PI / 2, waist, waist * dry);
        const p = new V();
        const tint = color.clone().lerp(shadeGrass, 0.32);
        const faded = tint.clone().lerp(dryGrass, 0.41 + 0.36 * dry);
        for (let j = 0; j <= arc; j++) {
          const t = j / arc;
          const m = base
            .clone()
            .add(
              radial(
                phi + dry * t * 0.38,
                length * (0.21 * t + 0.79 * t * t),
                rise * Math.sin(1.85 * t) - 0.49 * length * t ** 3,
              ),
            );
          color.copy(tint).lerp(faded, t * t * t);
          for (let u = -1; u <= 1; u++) {
            p.copy(m).addScaledVector(w, u * (1 - 0.98 * t * t));
            p.y += waist * (0.44 * u * u + 0.63 * u * t) * (1 - t);
            if (pine) {
              p.x = Math.sign(x) * THREE.MathUtils.clamp(Math.abs(p.x), 4.46, 5.735);
              p.z = THREE.MathUtils.clamp(p.z, 9.49, 11.785);
            }
            const k = bank.vertex(p, color, (0.44 + 0.82 * t) * (1 + 0.17 * u));
            if (j && u > -1) bank.quad(k - 4, k - 3, k, k - 1);
          }
        }
        continue;
      }
      const w = radial(a + 1.57, breadth, breadth * 0.44);
      const mid = base.clone().add(radial(a, r * 0.37, lift * 0.74)),
        end = base.clone().add(radial(a, r, lift - r * 0.44));
      const k = bank.vertex(base, color, 0.36);
      const bend = mid.clone().lerp(end, 0.52);
      bend.y += h * 0.061;
      bank.vertex(mid.clone().sub(w), color, 0.77);
      bank.vertex(mid.clone().add(w), color, 1.08);
      bank.vertex(bend.clone().addScaledVector(w, -0.57), color, 0.93);
      bank.vertex(bend.clone().addScaledVector(w, 0.57), color, 1.15);
      bank.vertex(end, color, 1.31);
      bank.index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 3, k + 4, k + 2, k + 3, k + 5, k + 4);
    }
    if (flowers && h > 0.28) {
      const p = new V(x, y - 0.03, z),
        a = range(0, tau),
        t = p.clone().add(radial(a, h * 0.27, h * 1.18));
      const w = radial(a + 1.57, 0.006, 0),
        tip = t.clone().add(radial(a, 0.07, 0.068));
      const k = bank.vertex(p, dark, 0.52);
      const gold = new C('#e4be7d');
      bank.vertex(t.clone().sub(w), pale, 1);
      bank.vertex(t.clone().add(w), gold, 1.15);
      bank.vertex(tip, gold, 1.46);
      bank.index.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
    }
  }

  // Follow the surveyed cliff, leaving the bridge abutments and spring lip clear.
  for (let i = 0; i < COURT_OUTLINE.length; i++) {
    const [ax, az] = COURT_OUTLINE[i],
      [bx, bz] = COURT_OUTLINE[(i + 1) % COURT_OUTLINE.length];
    const length = Math.hypot(bx - ax, bz - az),
      nx = (bz - az) / length,
      nz = (ax - bx) / length;
    for (let along = 0.13; along < length; along += range(0.41, 0.86)) {
      const x = ax - nz * along,
        z = az + nx * along;
      if ((x < -12 && z > 3.25 && z < 7.25) || (z > 12 && x > -4.7 && x < 2.4) || (x > 12 && z > 3 && z < 7) || (z < -11 && Math.abs(x) < 7.8))
        continue;
      const w = range(0.32, 0.83),
        h = range(0.38, 1.39);
      boulder(x + nx * 0.19, 0.27 - h * 0.68, z + nz * 0.19, w, h, w * 0.89);
      for (let j = 0; j < 5; j++)
        tuft(
          x - nx * rng() * 0.31 + range(-0.19, 0.19),
          0.29,
          z - nz * rng() * 0.31 + range(-0.19, 0.19),
          range(0.26, 0.67),
          j === 1 && rng() < 0.37,
        );
      if (rng() < 0.76 && !touchesTeaFloor(x, z, w + 0.4)) {
        const bank = bankAt(x, z);
        const v = new V(x + nx * w, 0.28, z + nz * w);
        const count = 10 + Math.floor(rng() * 21);
        const path = [new V(x, 0.28, z)];
        for (let j = 0; j < count; j++) {
          v.add(new V(range(-0.049, 0.049), -0.083, range(-0.045, 0.045)));
          path.push(v.clone());
          const size = range(0.09, 0.19) * (1 - (0.52 * j) / count);
          mapleLeaf(bank, v, j * 2.37, size, new C('#587127').lerp(new C('#b7ac43'), rng()), -0.48);
        }
        stem(path, 0.012, 0.002, new C('#59502e'), bank);
      }
    }
  }
  for (const s of [-1, 1]) {
    const patch = gardenBorder(s, coarse);
    const meadow = mount(
      { build: () => patch.geometry },
      'grove',
      'Autumn border ' + (s < 0 ? 'west' : 'east'),
      !coarse,
    );
    if (!coarse) meadow.density = { centre: [s * 5.65, 0.68, 10.64], cutoff: 105, count: patch.distanceCount };
    for (let i = 0; i < 67; i++) {
      const x = s * range(4.54, 5.65),
        z = range(9.56, 11.74);
      if (Math.hypot(Math.abs(x) - 5.1, z - 10.645) < 0.29) continue;
      tuft(x, 0.35, z, range(0.21, 0.43));
    }
    for (const [x, z] of [
      [5.25, 9.74],
      [5.43, 11.38],
      [4.69, 10.63],
      [5.01, 11.51],
    ])
      boulder(s * x, 0.33, z, 0.145, range(0.08, 0.21), 0.165);
    for (let i = 0; i < 84; i++) {
      const x = s * range(6.68, s > 0 ? 8.72 : 10.47),
        z = range(9.83, 11.95);
      if (i % 7 === 0) boulder(x, 0.23, z, 0.43, range(0.23, 0.51), 0.39);
      tuft(x, 0.29, z, range(0.23, 0.62), i % 8 === 1);
    }
    // Wheel-thrown jars stand on the level porch, outboard of the stair cheeks.
    const x = s * 4.44,
      z = -7.04;
    // Turn the foot, shoulder and rolled lip separately. Flutes die away
    // before the neck, so the rim stays circular even under grazing light.
    const rings = [
      [0, 0.211],
      [0.007, 0.232],
      [0.024, 0.234],
      [0.033, 0.23],
      [0.043, 0.215],
      [0.061, 0.221],
      [0.08, 0.249],
      [0.139, 0.302],
      [0.221, 0.348],
      [0.295, 0.371],
      [0.363, 0.375],
      [0.425, 0.365],
      [0.49, 0.337],
      [0.539, 0.295],
      [0.56, 0.265],
      [0.579, 0.248],
      [0.59, 0.245],
      [0.596, 0.251],
      [0.604, 0.252],
      [0.61, 0.246],
      [0.629, 0.25],
      [0.642, 0.274],
      [0.647, 0.284],
      [0.658, 0.289],
      [0.674, 0.287],
      [0.683, 0.274],
      [0.685, 0.259],
      [0.681, 0.246],
      [0.673, 0.24],
      [0.653, 0.236],
      [0.625, 0.228],
      [0.605, 0.226],
      [0.605, 0],
    ];
    const angular = coarse ? 60 : 100;
    const celadon = new C('#375e59'),
      lip = new C('#9cb0a2'),
      foot = new C('#846045'),
      soil = new C('#251a11');
    for (let j = 0; j < rings.length; j++) {
      const [y, r] = rings[j],
        first = pots.positions.length / 3;
      const color = j < 3 ? foot : j >= 31 ? soil : j === 17 || j === 25 || j === 26 ? lip : celadon;
      const depth = 0.009 * Math.sin(Math.PI * THREE.MathUtils.clamp((y - 0.06) / 0.51, 0, 1));
      for (let i = 0; i < angular; i++) {
        const a = (tau * i) / angular;
        const flute = Math.cos(20 * a);
        const radius = r + depth * flute;
        const k = pots.vertex(
          new V(x + Math.cos(a) * radius, 0.94 + y, z + Math.sin(a) * radius),
          color,
          (0.94 + 9 * depth * flute) * (0.56 + 0.44 * THREE.MathUtils.smoothstep(y, 0, 0.22)),
        );
        const next = first + ((i + 1) % angular);
        if (j) pots.quad(k - angular, k, next, next - angular);
      }
    }
    colliders.push({ x, z, halfX: 0.34, halfZ: 0.34 });
    for (let j = 0; j < 13; j++)
      tuft(x + range(-0.11, 0.11), 1.559, z + range(-0.11, 0.11), range(0.27, 0.48), j % 2 === 0);
    maple(x, 1.54, z, s < 0 ? 1.28 : 1.12, s < 0 ? 0.93 : 0.81, s * 0.17, s > 0, 15 + s);
  }
  for (const [x, z, height, spread, lean, seed] of [
    [-7.08, 12.65, 4.68, 3.01, 0.63, 31],
    [4.53, 14.04, 3.62, 2.25, 0.67, 54],
    [-8.63, -9.44, 5.28, 2.81, -0.24, 88],
    [8.52, -9.63, 5.02, 2.68, 0.26, 36],
    [-15.8, -1.04, 5.45, 2.84, 0.27, 12],
    [15.9, -4.51, 4.97, 2.38, -0.24, 17],
  ]) {
    // This old plot is inside the west bamboo grove. Keep only its random
    // draws, so removing the tree does not move any of the nearby planting.
    if (seed === 12) {
      for (let i = 0; i < 32; i++) range(0.19, 0.77);
      continue;
    }
    colliders.push({ x, z, halfX: 0.24, halfZ: 0.24 });
    maple(x, 0.28, z, height, spread, lean, seed !== 54, seed);
    for (let i = 0; i < 32; i++) {
      const angle = i * 2.4,
        r = range(0.19, 0.77);
      const u = x + Math.cos(angle) * r,
        v = z + Math.sin(angle) * r;
      if (v > 14.27 || (z < 0 && v > -8.2)) continue;
      tuft(u, 0.295, v, range(0.15, 0.46), i % 8 === 2);
      if (i % 7 === 3) boulder(u, 0.235, v, 0.26, 0.23, 0.25);
    }
  }
  // Leave the tea paving clear while keeping a strip of low ground cover
  // on the narrow ledge outside it. Its root positions follow the cliff.
  for (let i = 0; i < 105; i++) {
    const x = range(6.46, 10.7);
    const edge = 12 + (10.7 - x) * 0.462;
    const z = range(Math.min(11.14, edge - 0.15), edge - 0.095);
    tuft(x, 0.296, z, range(0.1, 0.36), i % 8 === 0);
    if (i % 9 === 1) boulder(x, 0.233, z, 0.14, range(0.085, 0.218), 0.145);
  }
  // The litter collects beside thresholds and along the leeward rail.
  // Use a flattened blade here, resting on the actual wearing course.
  const scarlet = new C('#9a3615'),
    honey = new C('#d19a32');
  const scatter = seeded(4790);
  for (const [x, z, rx, rz, count, y] of [
    [-3.5, 11.6, 2.25, 1.12, 54, 0.304],
    [3.74, 12.51, 1.63, 0.52, 43, 0.304],
    [-1.26, 19.3, 0.22, 3.35, 22, 0.305],
    [1.24, 17.83, 0.22, 1.96, 17, 0.305],
    [-5.25, -4.42, 1.68, 1.08, 33, 0.304],
    [5.47, -3.83, 1.36, 1.39, 27, 0.304],
    [-3.78, 2.91, 1.04, 1.83, 18, 0.304],
    [4.13, 5.73, 1.59, 2.42, 25, 0.304],
  ])
    for (let j = 0; j < count; j++) {
      const a = scatter() * tau,
        r = scatter(),
        px = x + rx * r * Math.sin(a),
        pz = z + rz * r * Math.cos(a);
      if (Math.abs(px) > 4.22 && pz > 9.2 && pz < 12.02) continue;
      const base = new V(px, y + 0.002 + scatter() * 0.002, pz),
        start = litter.positions.length;
      const direction = scatter() * tau;
      mapleLeaf(
        litter,
        base,
        direction,
        0.041 + scatter() * 0.043,
        scarlet.clone().lerp(honey, scatter()),
        0.15,
      );
      for (let i = start + 1; i < litter.positions.length; i += 3)
        litter.positions[i] = base.y + Math.abs(litter.positions[i] - base.y) * 0.33;
      const stem = litter.vertex(base.clone().add(radial(direction + 1.57, 0.0017, 0)), scarlet, 0.65);
      litter.vertex(base.clone().add(radial(direction + 3.12, 0.03, 0.002)), honey, 0.53);
      litter.vertex(base.clone().add(radial(direction - 1.57, 0.0017, 0)), scarlet, 0.48);
      litter.index.push(stem, stem + 1, stem + 2);
      litter.leafUV.push(0.01, 0, 0, -0.25, -0.01, 0);
    }
  mount(litter, 'foliage', 'Windblown maple leaves on the paving', false);
  mount(stone, 'stone', 'Layered outcrops along the court rim');
  mount(pots, 'pots', 'Fluted porch jars');
  for (const [i, bank] of banks.entries())
    mount(bank, 'grasses', 'Flowering cliff banks and trailing vines ' + i, !coarse);
  return { coarse, beds, colliders };
}
