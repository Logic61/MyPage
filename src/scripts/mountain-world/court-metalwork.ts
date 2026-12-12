import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Castings fit the eave and rail profiles in hall_roofs.py and architecture.py.
 * Batch by finish, including the small turned parts and the underside of each bell. */
export function fitMetalwork(root: THREE.Group, clock: { value: number }, architecture: boolean, hall: boolean) {
  const bronze = new THREE.MeshStandardMaterial({
    name: 'Bronze bell and lotus frets',
    metalness: 0.73,
    roughness: 0.39,
    vertexColors: true,
  });
  const silk = new THREE.MeshStandardMaterial({ name: 'Cinnabar silk knots', roughness: 0.74, vertexColors: true });
  const metal: THREE.BufferGeometry[] = [],
    cords: THREE.BufferGeometry[] = [];
  const gold = new THREE.Color('#e5b369'),
    patina = new THREE.Color('#47736b'),
    dark = new THREE.Color('#613d23');
  const red = new THREE.Color('#b21e10');
  let pivot = 0;
  // UV rectangles address the scan in pack-yunlei.mjs. Plain bronze samples
  // the blank margin. All fittings still share the existing metal draw.
  type Print = 'disc' | 'cloud' | { bottom: number; top: number; repeats: number };
  function add(
    g: THREE.BufferGeometry,
    c: THREE.Color,
    x: number,
    y: number,
    z: number,
    fabric = false,
    print?: Print,
  ) {
    const uv = g.getAttribute('uv');
    if (!fabric)
      for (let i = 0; i < uv.count; i++) {
        const u = uv.getX(i),
          v = uv.getY(i);
        if (print === 'disc') uv.setXY(i, u, ((1 - v) * 2) / 3);
        else if (print === 'cloud') uv.setXY(i, u, (6 - v) / 6);
        else if (print) {
          const t = THREE.MathUtils.clamp(
            (g.attributes.position.getY(i) - print.bottom) / (print.top - print.bottom),
            0,
            1,
          );
          uv.setXY(i, u * print.repeats, (5 - t) / 6);
        } else uv.setXY(i, 0, 0);
      }
    g.translate(x, y, z);
    // PolyhedronGeometry is an unindexed triangle soup, unlike the lathed parts.
    if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i));
    const rgb = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < rgb.length; i += 3) c.toArray(rgb, i);
    g.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
    if (fabric) {
      const positions = g.attributes.position,
        bends = new Float32Array(positions.count);
      for (let i = 0; i < bends.length; i++) bends[i] = Math.max(0, pivot - positions.getY(i)) ** 2 * 6;
      g.setAttribute('pendant', new THREE.BufferAttribute(bends, 1));
    }
    (fabric ? cords : metal).push(g);
  }
  function lathe(
    x: number,
    y: number,
    z: number,
    s: number,
    profile: number[][],
    c: THREE.Color,
    fabric = false,
    print?: Print,
  ) {
    if (profile[0][1] > profile[profile.length - 1][1]) profile.reverse();
    add(
      new THREE.LatheGeometry(
        profile.map(([r, h]) => new THREE.Vector2(s * r, h * s)),
        24,
      ),
      c,
      x,
      y,
      z,
      fabric,
      print,
    );
  }
  function bell(x: number, y: number, z: number, s: number) {
    pivot = y - 0.77 * s;
    // Chain, flaring skirt, rolled lip, clapper and the pendulous scarlet knot.
    for (let k = 0; k < 5; k++) {
      const link = new THREE.TorusGeometry(s * 0.027, s * 0.006, 5, 12).scale(0.71, 1.35, 1);
      link.rotateY(k % 2 ? 1.34 : 0.06);
      add(link, gold, x, y - k * 0.05 * s, z);
    }
    lathe(
      x,
      y,
      z,
      s,
      [
        [0.01, -0.225],
        [0.032, -0.23],
        [0.054, -0.263],
        [0.102, -0.286],
        [0.105, -0.33],
        [0.114, -0.414],
        [0.143, -0.462],
        [0.143, -0.48],
        [0.125, -0.48],
        [0.089, -0.378],
        [0.078, -0.324],
        [0.01, -0.283],
      ],
      patina,
      false,
      { bottom: -0.416 * s, top: -0.306 * s, repeats: 2 },
    );
    for (const [r, h] of [
      [0.053, -0.262],
      [0.105, -0.31],
      [0.116, -0.415],
      [0.145, -0.475],
    ]) {
      add(new THREE.TorusGeometry(r * s, 0.007 * s, 6, 24).rotateX(Math.PI / 2), gold, x, y + h * s, z);
    }
    lathe(
      x,
      y,
      z,
      s,
      [
        [0.012, -0.265],
        [0.012, -0.47],
        [0.033, -0.49],
        [0.033, -0.53],
        [0.009, -0.54],
        [0.009, -0.68],
      ],
      dark,
    );
    add(new THREE.TorusGeometry(0.055 * s, 0.012 * s, 6, 16).scale(0.78, 1.39, 1), gold, x, y - 0.602 * s, z);
    lathe(
      x,
      y,
      z,
      s,
      [
        [0.01, -0.67],
        [0.039, -0.7],
        [0.027, -0.748],
        [0.009, -0.77],
        [0.013, -0.81],
        [0.046, -1.05],
        [0.002, -1.05],
      ],
      red,
      true,
    );
    lathe(
      x,
      y,
      z,
      s,
      [
        [0.016, -0.773],
        [0.022, -0.82],
      ],
      gold,
    );
    for (let i = 0; i < 7; i++) {
      const angle = i * 2.4;
      add(
        new THREE.CylinderGeometry(0.004 * s, 0.006 * s, (0.3 + 0.021 * Math.sin(i)) * s, 4)
          .rotateX(0.09 * Math.cos(angle))
          .rotateZ(-0.09 * Math.sin(angle)),
        red.clone().multiplyScalar(1.15 + 0.54 * Math.cos(i)),
        x + 0.025 * s * Math.sin(angle),
        y - 0.96 * s,
        z + 0.025 * s * Math.cos(angle),
        true,
      );
    }
  }
  function collar(x: number, y: number, z: number, r: number) {
    lathe(
      x,
      y,
      z,
      1,
      [
        [r - 0.009, 0],
        [r + 0.012, 0.008],
        [r + 0.016, 0.024],
        [r + 0.009, 0.038],
        [r + 0.009, 0.116],
        [r + 0.019, 0.123],
        [r + 0.019, 0.14],
        [r - 0.009, 0.144],
      ],
      patina,
      false,
      { bottom: 0.028, top: 0.122, repeats: r > 0.25 ? 5 : 4 },
    );
    for (const h of [0.017, 0.128])
      add(new THREE.TorusGeometry(r + 0.016, 0.009, 5, 32).rotateX(Math.PI / 2), gold, x, y + h, z);
  }
  function lanternFoot(x: number, y: number, z: number, s: number) {
    // Keep the original hanging cord and give the silk a rolled bottom lip.
    lathe(
      x,
      y,
      z,
      s,
      [
        [0.047, -0.769],
        [0.065, -0.757],
        [0.064, -0.742],
        [0.05, -0.73],
      ],
      gold,
    );
    lathe(
      x,
      y,
      z,
      s,
      [
        [0.146, -0.655],
        [0.18, -0.647],
        [0.186, -0.627],
        [0.176, -0.617],
      ],
      patina,
    );
    for (const h of [0.642, 0.62])
      add(new THREE.TorusGeometry(0.18 * s, 0.0065 * s, 5, 24).rotateX(Math.PI / 2), gold, x, y - h * s, z);
    pivot = y - 0.78 * s;
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      const strand = new THREE.CylinderGeometry(0.005 * s, 0.008 * s, (0.34 + 0.026 * Math.cos(7 * a)) * s, 5);
      strand.rotateZ(0.1 * Math.sin(a)).rotateX(-0.1 * Math.cos(a));
      add(
        strand,
        red.clone().multiplyScalar(0.75 + 0.34 * Math.sin(a * 4)),
        x + s * 0.037 * Math.sin(a),
        y - 0.94 * s,
        z + s * 0.037 * Math.cos(a),
        true,
      );
    }
  }
  function shutter(sign: number) {
    // Fit above the existing timber boss. The recess, ring and pivot have
    // different depths and remain inside the shutter bay, clear of the path.
    const x = sign * 2.355,
      y = 1.93,
      panel = -7.994;
    const cylinder = (r: number, depth: number, c: THREE.Color, z: number) =>
      add(new THREE.CylinderGeometry(r, r, depth, 48).rotateX(Math.PI / 2), c, x, y, z);
    // A narrow strip inside the stile covers the cut edges of the recessed panel.
    const edge = new THREE.Color('#824629');
    for (const s of [-1, 1]) {
      add(new THREE.BoxGeometry(1.114, 0.035, 0.026), edge, x, y + s * 0.32, panel + 0.008);
      add(new THREE.BoxGeometry(0.035, 0.615, 0.026), edge, x + s * 0.54, y, panel + 0.008);
      add(new THREE.BoxGeometry(1.065, 0.004, 0.006), gold, x, y + s * 0.305, panel + 0.022);
      add(new THREE.BoxGeometry(0.004, 0.612, 0.006), gold, x + s * 0.531, y, panel + 0.022);
    }
    cylinder(0.206, 0.042, dark, panel + 0.02);
    cylinder(0.196, 0.014, patina, panel + 0.044);
    add(new THREE.CircleGeometry(0.19, 48), patina, x, y, panel + 0.052, false, 'disc');
    for (const r of [0.066, 0.195]) add(new THREE.TorusGeometry(r, 0.0055, 6, 48), gold, x, y, panel + 0.052);
    cylinder(0.047, 0.025, dark, panel + 0.064);
    add(new THREE.TorusGeometry(0.029, 0.012, 8, 24).rotateY(Math.PI / 2), gold, x, y, panel + 0.089);
    add(new THREE.TorusGeometry(0.094, 0.01, 8, 40).rotateX(-0.09), gold, x, y - 0.11, panel + 0.093);
    for (const s of [-1, 1])
      for (const t of [-1, 1])
        add(new THREE.SphereGeometry(0.009, 8, 5), gold, x + s * 0.085, y + t * 0.085, panel + 0.054);
    for (const s of [-1, 1]) {
      const plume = new THREE.PlaneGeometry(0.327, 0.142);
      if (s < 0) {
        const uv = plume.getAttribute('uv');
        for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
      }
      add(plume, gold, x + s * 0.372, y, panel + 0.0025, false, 'cloud');
    }
    // Small round-headed pins secure the bronze pull to the stile.
    for (const h of [2.205, 2.355]) add(new THREE.SphereGeometry(0.011, 10, 6), dark, x - sign * 0.43, h, -7.954);
  }
  for (const sign of [-1, 1]) {
    if (architecture) {
      lanternFoot(sign * 2.1, 3.94, 14.14, 0.58);
      for (const z of [12.19, 14.25]) bell(sign * 2.79, 4.16, z, 0.91);
      for (const z of [12.79, 13.65]) collar(sign * 2.1, 3.32, z, 0.277);
      for (let i = 0; i <= 8; i++) {
        const x = sign * 1.54,
          z = 15.9 + (15.95 * i) / 8;
        // The central panel is pierced. Keep both sides of the rail open.
        for (const h of [0.977, 1.045]) add(new THREE.BoxGeometry(0.279, 0.008, 0.279), dark, x, h, z);
        const blossomY = 1.147;
        for (let j = 0; j < 10; j++) {
          const a = (j * Math.PI) / 5;
          const petal = new THREE.SphereGeometry(1, 6, 5).scale(0.021, 0.042, 0.01).rotateX(0.51).rotateY(a);
          add(petal, gold, x + Math.sin(a) * 0.09, blossomY, z + Math.cos(a) * 0.09);
        }
        lathe(
          x,
          1.082,
          z,
          1,
          [
            [0.091, 0.018],
            [0.098, 0.022],
            [0.105, 0.033],
            [0.098, 0.043],
          ],
          patina,
        );
      }
    }
    if (hall) {
      shutter(sign);
      lanternFoot(sign * 2.37, 5.39, -7.6, 0.98);
      for (const [x, y, z, s] of [
        [7.81, 6.86, -6.63, 1.19],
        [6.35, 9.33, -7.71, 1.06],
        [6.78, 3.53, 1.28, 0.71],
        [10.71, 3.53, 1.28, 0.71],
      ]) {
        bell(x * sign, y, z, s);
      }
      for (const x of [3.2, 6.03]) {
        collar(sign * x, 5.21, -8.34, 0.201);
        collar(sign * x, 1.352, -8.34, 0.211);
      }
    }
  }
  silk.onBeforeCompile = (shader) => {
    shader.uniforms.bellWind = clock;
    shader.vertexShader =
      'attribute float pendant; uniform float bellWind;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      float sway=sin(bellWind*2.5+position.x)*.015+.008*sin(4.1*bellWind+position.z);
      transformed.x+=sway*pendant;
    `,
      );
  };
  const batches: THREE.Mesh[] = [];
  for (const [parts, material] of [
    [metal, bronze],
    [cords, silk],
  ] as const) {
    if (parts.length) {
      const mesh = new THREE.Mesh(mergeGeometries(parts), material);
      mesh.name = material.name;
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.userData.ignoreInteractionRay = true;
      batches.push(mesh);
      root.add(mesh);
    }
  }
  return () => {
    for (const mesh of batches) mesh.geometry.dispose();
    bronze.dispose();
    silk.dispose();
  };
}
