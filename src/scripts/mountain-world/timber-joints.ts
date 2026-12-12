import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { WING, NORTH_HALL_SETBACK, NORTH_HALL_RISE } from './hall-terrace';

// Small joins on the surveyed columns and shutters. Keep the same post centres,
// the clear door openings and the original 260 mm square bearing stones.
export function fitTimberJoints(root: THREE.Group) {
  const pieces: THREE.BufferGeometry[] = [];
  const shade = '#45291d',
    face = '#995331',
    edge = '#b3794c',
    dark = '#643521',
    heart = '#bc8755';
  function mount(g: THREE.BufferGeometry, x: number, y: number, z: number, tint: string) {
    if (g.index) g = g.toNonIndexed();
    const n = g.attributes.position.count;
    const color = new THREE.Color(tint);
    const rgb = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) color.toArray(rgb, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
    pieces.push(g.translate(x, y, z));
  }
  function shoulder(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tint: string,
    bevel = 0.003,
  ) {
    const a = w / 2 - bevel,
      b = d / 2 - bevel;
    const path = new THREE.Shape();
    path.moveTo(-a, -b);
    path.lineTo(a, -b);
    path.lineTo(a, b);
    path.lineTo(-a, b);
    path.closePath();
    const g = new THREE.ExtrudeGeometry(path, {
      depth: h - 2 * bevel,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 1,
    });
    mount(g.rotateX(-Math.PI / 2), x, y - h / 2 + bevel, z, tint);
  }
  function peg(x: number, y: number, z: number, r: number, onX: boolean) {
    const axis = onX ? 'rotateZ' : 'rotateX';
    // Dark lip of the bore, then the lighter end grain of the driven peg.
    mount(new THREE.CylinderGeometry(r * 1.16, r * 1.16, 0.005, 10)[axis](Math.PI / 2), x, y, z, shade);
    mount(new THREE.CylinderGeometry(r, r, 0.008, 10)[axis](Math.PI / 2), x, y, z, heart);
  }
  for (const side of [-1, 1]) {
    const x = side * WING.inner;
    for (const z of [-5.73, -4.22, 0.52]) {
      shoulder(x, 0.434, z, 0.237, 0.021, 0.237, shade);
      shoulder(x, 0.454, z, 0.224, 0.023, 0.224, face, 0.005);
      shoulder(x, 0.49, z, 0.196, 0.058, 0.196, dark, 0.006);
      shoulder(x, 0.525, z, 0.204, 0.016, 0.204, edge);
      shoulder(x, 0.541, z, 0.183, 0.019, 0.183, shade);
      shoulder(x, 2.814, z, 0.205, 0.023, 0.204, edge);
      shoulder(x, 2.857, z, 0.237, 0.067, 0.248, dark, 0.006);
      shoulder(x, 2.9, z, 0.266, 0.024, 0.274, face);
      // The free end of the tie projects just beyond the column. A wedge
      // holds it against the post on the courtyard side.
      const outer = x - side * 0.085;
      shoulder(outer - side * 0.014, 2.72, z, 0.036, 0.126, 0.092, shade);
      shoulder(outer - side * 0.024, 2.72, z, 0.034, 0.105, 0.079, face, 0.004);
      shoulder(outer - side * 0.044, 2.72, z, 0.016, 0.134, 0.019, edge, 0.003);
      for (const sign of [-1, 1]) {
        if ((z === 0.52 && sign === 1) || (z === -5.73 && sign === -1)) continue;
        // In section the lower edge springs out from the column, leaving
        // the full height of the walking lane clear beyond the shoe.
        const path = new THREE.Shape();
        path.moveTo(0, 0);
        path.lineTo(0.428, 0);
        path.lineTo(0.428, -0.047);
        path.lineTo(0.34, -0.047);
        path.lineTo(0.34, -0.071);
        path.bezierCurveTo(0.211, -0.078, 0.122, -0.121, 0.087, -0.237);
        path.lineTo(0.069, -0.237);
        path.lineTo(0.069, -0.286);
        path.lineTo(0, -0.286);
        path.closePath();
        const g = new THREE.ExtrudeGeometry(path, {
          depth: 0.086,
          bevelSize: 0.003,
          bevelThickness: 0.003,
          bevelSegments: 1,
        });
        g.translate(0, 0, -0.043).rotateY((-sign * Math.PI) / 2);
        mount(g, x, 2.837, z + sign * 0.081, dark);
        shoulder(x, 2.844, z + sign * 0.329, 0.129, 0.043, 0.499, face);
        peg(x - side * 0.046, 2.775, z + sign * 0.153, 0.012, true);
      }
    }
    // Shoulders of the three rails in the raised shutters. The end pegs
    // are set into the stiles, clear of the scanned decoration and paper.
    const sx = side * (1.71 + 1.29 / 2),
      z = -5.55 - NORTH_HALL_SETBACK;
    for (const level of [1.75, 3.54, 3.68]) {
      const y = level + NORTH_HALL_RISE;
      shoulder(sx, y - 0.044, z + 0.114, 1.125, 0.016, 0.028, shade);
      shoulder(sx, y + 0.04, z + 0.119, 1.125, 0.013, 0.027, edge);
      for (const end of [-1, 1]) {
        const x = sx + end * 0.601;
        shoulder(x, y, z + 0.117, 0.077, 0.081, 0.013, dark, 0.002);
        peg(x, y, z + 0.124, 0.0105, false);
      }
    }
    for (const end of [-1, 1]) {
      shoulder(sx + end * 0.555, 2.64 + NORTH_HALL_RISE, z + 0.107, 0.018, 1.68, 0.024, face);
    }
  }
  const wood = new THREE.MeshStandardMaterial({
    name: 'Waxed timber shoulders and end grain',
    roughness: 0.58,
    vertexColors: true,
  });
  const joints = new THREE.Mesh(mergeGeometries(pieces), wood);
  joints.name = 'Rebated shoes, pegged brackets and wedged ties';
  joints.castShadow = joints.receiveShadow = true;
  joints.userData.ignoreInteractionRay = true;
  root.add(joints);
  return () => {
    joints.removeFromParent();
    joints.geometry.dispose();
    wood.dispose();
  };
}
