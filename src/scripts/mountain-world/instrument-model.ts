import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createSurfaceLibrary } from './materials';
import { TAU, SAMPLES, heightAt, type Spectrum } from './instrument-wave';

/**
 * The silhouette on this sheet is the same one edited in the experiment.
 * A glance at the instrument on a later visit should be enough to recognise it.
 */
function chartPaper() {
  const canvas = document.createElement('canvas');
  canvas.width = 640; canvas.height = 480;
  const ctx = canvas.getContext('2d')!;
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const material = new THREE.MeshStandardMaterial({ map, roughness: .88, emissiveMap: map, emissive: 0x514032 });
  function draw(ridge: Float32Array, plot: Spectrum) {
    const paper = ctx.createLinearGradient(0, 0, 0, 480);
    paper.addColorStop(0, '#ae8655'); paper.addColorStop(.1, '#eeddb6');
    paper.addColorStop(.8, '#e8d4ab'); paper.addColorStop(1, '#b2905b');
    ctx.fillStyle = paper; ctx.fillRect(0, 0, 640, 480);
    ctx.fillStyle = '#9b643334';
    for (let x = 40; x <= 600; x += 20) ctx.fillRect(x, 90, 1, 320);
    for (let y = 90; y <= 410; y += 20) ctx.fillRect(40, y, 560, 1);
    ctx.fillStyle = '#544131';
    ctx.font = '36px "Courtyard Entry", "Songti SC", SimSun, serif';
    ctx.fillText('听 山 仪', 42, 72);
    ctx.font = 'italic 26px Georgia, serif';
    ctx.fillText('n = ' + (plot.sine.length - 1), 495, 72);
    ctx.beginPath(); ctx.moveTo(40, 410);
    ridge.forEach((value, j) => ctx.lineTo(40 + j / SAMPLES * 560, 250 - value * 140));
    ctx.lineTo(600, 410);
    const wash = ctx.createLinearGradient(0, 110, 0, 410);
    wash.addColorStop(0, '#203934'); wash.addColorStop(1, '#67776d30');
    ctx.fillStyle = wash; ctx.fill();
    ctx.beginPath();
    for (let j = 0; j <= SAMPLES; j++) {
      ctx.lineTo(40 + j / SAMPLES * 560, 250 - heightAt(plot, j * TAU / SAMPLES) * 140);
    }
    ctx.lineWidth = 5; ctx.strokeStyle = '#ac4026'; ctx.stroke();
    // Small rusty tidemarks left by the roller.
    ctx.fillStyle = '#86432324';
    for (let i = 1; i < 75; i++) ctx.fillRect(21 + (i * 83) % 600, 413 + (i * 39) % 46, 1 + i % 5, 1 + i % 3);
    map.needsUpdate = true;
  }
  return { draw, material, dispose() { material.dispose(); map.dispose(); } };
}

/**
 * Tabletop interpretation of the tracing point on Kelvin's harmonic analyser.
 * The handwheel, sliding pen and music experiment are original to this scene.
 * https://collection.sciencemuseumgroup.org.uk/objects/co60669/kelvins-harmonic-analyser-harmonic-analyser
 */
export function makeRidgeInstrument() {
  const root = new THREE.Group(), rotor = new THREE.Group(), easel = new THREE.Group();
  const guide = new THREE.Group(), pen = new THREE.Group();
  const crank = new THREE.Group(), yoke = new THREE.Group();
  root.name = '听山仪 · Singing Ridges';
  root.add(rotor, easel, crank, yoke); easel.add(guide); guide.add(pen);
  rotor.position.set(-.181, .296, .032);
  crank.position.set(.174, .296, -.158);
  yoke.position.set(.174, .296, -.18);
  easel.position.set(.174, .29, -.037);
  easel.rotation.x = -.23;
  const library = createSurfaceLibrary(), paper = chartPaper();
  const walnut = library.material('wood', { color: 0xf3ba92, roughness: .72, worldScale: 4 });
  const metal = library.material('brass', { metalness: .63, roughness: .92 });
  const edge = new THREE.MeshStandardMaterial({ color: 0xeac078, metalness: .73, roughness: .29 });
  const enamel = new THREE.MeshStandardMaterial({ color: 0x244945, metalness: .3, roughness: .49 });
  const lacquer = new THREE.MeshStandardMaterial({ color: 0x8f2e1f, roughness: .38 });
  // Bake stationary pieces per material and batch moving parts by shaft.
  const batches = new Map<THREE.Group, Map<THREE.Material, THREE.BufferGeometry[]>>();
  function add(group: THREE.Group, m: THREE.Material, geo: THREE.BufferGeometry, x: number, y: number, z: number) {
    if (!batches.has(group)) batches.set(group, new Map());
    const materials = batches.get(group)!;
    if (!materials.has(m)) materials.set(m, []);
    const g = geo.index ? geo.toNonIndexed() : geo;
    materials.get(m)!.push(g.translate(x, y, z));
    if (geo !== g) geo.dispose();
  }
  const halfPi = Math.PI / 2;
  const board = (w: number, h: number, d: number, radius = .005) => new RoundedBoxGeometry(w, h, d, 1, radius);
  const pin = (r: number, length: number) => new THREE.CylinderGeometry(r, r, length, 16);
  const rim = (r: number, tube: number) => new THREE.TorusGeometry(r, tube, 8, 56);
  const dial = (r: number, length: number) => pin(r, length).rotateX(halfPi);
  const rod = (r: number, length: number) => pin(r, length).rotateZ(halfPi);
  // Brass shoes, a thin inlay between the two leaves, and a bevel on the worn lip.
  for (const x of [-.32, .32]) for (const z of [-.146, .146]) {
    add(root, enamel, pin(.036, .02), x, .01, z);
    add(root, metal, pin(.04, .009), x, .02, z);
  }
  add(root, walnut, board(.774, .041, .407, .012), 0, .045, 0);
  add(root, metal, board(.753, .005, .39, .002), 0, .066, 0);
  add(root, walnut, board(.76, .026, .395, .008), 0, .08, 0);
  for (const x of [-.332, -.03, .04, .31]) {
    add(root, metal, board(.04, .026, .092), x, .105, -.061);
    for (const z of [-.09, -.031]) add(root, edge, pin(.006, .004), x, .119, z);
  }

  // A two-legged bearing behind a free flywheel, with a turned handle and index marks.
  for (const side of [-1, 1]) {
    add(root, enamel, board(.019, .239, .035).rotateZ(side * .65), -.181 + side * .076, .202, -.061);
    add(root, metal, board(.012, .235, .004).rotateZ(side * .65), -.181 + side * .076, .202, -.042);
  }
  add(root, enamel, dial(.036, .068), -.181, .296, -.056);
  add(root, metal, dial(.019, .142), -.181, .296, -.021);
  add(root, edge, dial(.023, .012), -.181, .296, -.094);
  add(rotor, metal, rim(.158, .012), 0, 0, 0);
  add(rotor, edge, rim(.144, .0027), 0, 0, 0);
  add(rotor, enamel, rim(.092, .006), 0, 0, 0);
  add(rotor, metal, rim(.085, .002), 0, 0, 0);
  add(rotor, metal, dial(.033, .032), 0, 0, 0);
  add(rotor, enamel, dial(.023, .009), 0, 0, .019);
  add(rotor, edge, dial(.014, .009), 0, 0, .027);
  for (let j = 0; j < 48; j++) {
    const a = j * TAU / 48, u = Math.cos(a), v = Math.sin(a);
    add(rotor, j % 4 ? enamel : edge,
      new THREE.BoxGeometry(j % 4 ? .007 : .019, .0025, .0025).rotateZ(a), u * .158, v * .158, .012);
    if (j % 8) continue;
    add(rotor, metal, new THREE.CylinderGeometry(.004, .009, .128, 8).rotateZ(a - halfPi), u * .087, v * .087, 0);
    add(rotor, edge, dial(.01, .017), u * .092, v * .092, 0);
  }
  add(rotor, edge, dial(.007, .081), .158, 0, .045);
  add(rotor, lacquer, new THREE.CapsuleGeometry(.014, .054, 4, 12).rotateX(halfPi), .158, 0, .098);
  add(rotor, metal, dial(.01, .007), .158, 0, .139);

  // From the back the visitor can follow the entire linkage: two equal
  // pulleys turn the crank on the right. Its pin slides inside a Scotch
  // yoke, so the horizontal excursion of the pen is exactly r cos(angle).
  const throwRadius = .13125;
  for (const x of [-.181, .174]) {
    add(root, metal, dial(.011, .108), x, .296, -.101);
    add(root, metal, dial(.035, .013), x, .296, -.134);
    add(root, enamel, rim(.035, .003), x, .296, -.134);
  }
  for (const side of [-1, 1]) {
    add(root, enamel, rod(.003, .355), -.0035, .296 + side * .035, -.134);
    add(yoke, metal, pin(.004, .284), side * .0115, 0, 0);
    add(yoke, metal, rod(.006, .032), 0, side * .142, 0);
  }
  add(root, enamel, board(.286, .03, .027), .174, .296, -.063);
  add(root, edge, dial(.021, .023), .174, .296, -.084);
  add(crank, metal, rod(.007, throwRadius), throwRadius / 2, 0, 0);
  add(crank, metal, dial(.016, .012), 0, 0, -.002);
  add(crank, metal, dial(.007, .042), throwRadius, 0, -.016);
  add(crank, metal, dial(.016, .006), throwRadius, 0, -.033);
  // Clear both roller supports even at the two ends of the stroke.
  add(yoke, metal, pin(.005, .03), 0, .156, 0);
  add(yoke, metal, dial(.0045, .153), 0, .171, .074);
  add(yoke, metal, pin(.005, .046), 0, .15, .148);

  // The chart leans back towards its reader's line of sight. Roller end caps,
  // transom and stylus guide use its tilted local coordinate system.
  for (const side of [-1, 1]) {
    add(easel, enamel, board(.017, .367, .04), side * .135, -.009, -.024);
    add(easel, metal, rod(.021, .358), 0, side * .13, 0);
    add(easel, walnut, rod(.023, .29), 0, side * .13, 0);
    add(easel, edge, rod(.004, .326), 0, side * .13, .036);
    add(easel, edge, pin(.011, .009), side * .135, .176, -.024);
    for (const end of [-1, 1]) {
      add(easel, metal, dial(.009, .026), end * .161, side * .13, .028);
    }
  }
  add(easel, walnut, board(.308, .247, .018), 0, 0, 0);
  add(easel, paper.material, new THREE.PlaneGeometry(.30, .225), 0, 0, .0096);
  for (const side of [-1, 1]) add(guide, metal, rod(.009, .027), 0, side * .13, .036);
  add(guide, enamel, pin(.0027, .26), 0, 0, .036);
  add(pen, metal, pin(.009, .019), 0, 0, .036);
  add(pen, lacquer, dial(.0065, .04), 0, 0, .03);

  const meshes: THREE.Mesh[] = [];
  for (const [group, materials] of batches) for (const [material, parts] of materials) {
    const mesh = new THREE.Mesh(mergeGeometries(parts), material);
    parts.forEach(part => part.dispose());
    mesh.receiveShadow = true;
    mesh.castShadow = group === root || group === easel;
    group.add(mesh); meshes.push(mesh);
  }
  function pose(spectrum: Spectrum, angle: number) {
    rotor.rotation.z = crank.rotation.z = angle;
    const x = (1 + Math.cos(angle)) / 2;
    guide.position.x = (2 * x - 1) * throwRadius;
    yoke.position.x = crank.position.x + guide.position.x;
    pen.position.y = THREE.MathUtils.clamp((.225 / 480) * (140 * heightAt(spectrum, x * TAU) - 10), -.107, .107);
  }
  function dispose() {
    root.removeFromParent();
    meshes.forEach(mesh => mesh.geometry.dispose());
    library.dispose(); edge.dispose(); enamel.dispose(); lacquer.dispose(); paper.dispose();
  }
  return { root, draw: paper.draw, pose, dispose };
}
