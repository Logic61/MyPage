import * as THREE from 'three';

type SiteMesh = THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
export interface FabricCourse {
  key: string;
  sources: SiteMesh[];
  material: THREE.Material;
}

// Identity comes from the surveyed members, not the editable replacement topology.
// Separate courses can still match if a neighbouring pavilion uses its fallback.
function courseKey(sources: SiteMesh[]) {
  let hash = 2166136261, check = 5381;
  function add(value: string) {
    for (let i = 0; i < value.length; i++) {
      hash = Math.imul(hash ^ value.charCodeAt(i), 16777619);
      check = (Math.imul(check, 33) ^ value.charCodeAt(i)) | 0;
    }
  }
  const first = sources[0];
  add([first.material.name, first.material.type, first.castShadow, first.receiveShadow].join('/'));
  for (const piece of sources) {
    const g = piece.geometry;
    add([piece.name, g.attributes.position.count, g.index?.count ?? 0, ...piece.matrixWorld.elements.map(n => Math.round(n*1000))].join(','));
  }
  return 'Course_' + (hash>>>0).toString(36) + '_' + (check>>>0).toString(36);
}

/** Remaining site masonry, joinery and fittings. Animated shader geometry keeps its own binding. */
export function surveySiteFabric(root: THREE.Group): FabricCourse[] {
  root.updateWorldMatrix(true, true);
  const families = new Map<THREE.Material, Map<string, SiteMesh[]>>();
  const center = new THREE.Vector3();
  root.traverseVisible(object => {
    if (!(object instanceof THREE.Mesh) || object instanceof THREE.InstancedMesh ||
        Array.isArray(object.material) || object.material.isShaderMaterial || object.material.transparent) return;
    const geometry = object.geometry as THREE.BufferGeometry;
    if (!geometry.attributes.normal || Object.keys(geometry.attributes).some(name =>
      !['position', 'normal', 'uv', 'uv1', 'color', 'tangent'].includes(name))) return;
    for (let parent: THREE.Object3D | null = object; parent; parent = parent.parent)
      if (parent.userData.dynamic || parent.userData.blenderMesh) return;
    const family = families.get(object.material) ?? new Map<string, SiteMesh[]>();
    families.set(object.material, family);
    const signature = [object.castShadow, object.receiveShadow, ...Object.keys(geometry.attributes).sort()].join(',');
    const list = family.get(signature) ?? [];
    list.push(object as SiteMesh);
    family.set(signature, list);
  });
  const courses: FabricCourse[] = [];
  for (const [material, family] of families) for (const sources of family.values()) {
    const triangles = sources.reduce((sum, m) => sum+(m.geometry.index?.count ?? m.geometry.attributes.position.count)/3, 0);
    const cells = new Map<string, SiteMesh[]>();
    for (const piece of sources) {
      let cell = 'common';
      if (triangles > 26000) {
        if (!piece.geometry.boundingSphere) piece.geometry.computeBoundingSphere();
        center.copy(piece.geometry.boundingSphere!.center).applyMatrix4(piece.matrixWorld);
        cell = Math.floor(center.x/10) + ',' + Math.floor(center.z/10);
      }
      const list = cells.get(cell) ?? [];
      list.push(piece);
      cells.set(cell, list);
    }
    for (const members of cells.values()) courses.push({ key: courseKey(members), sources: members, material });
  }
  return courses;
}

export function fitSiteFabric(root: THREE.Group, library: THREE.Group, courses: FabricCourse[]) {
  const installed = new THREE.Group();
  installed.name = 'Blender site masonry and timber';
  installed.userData.dynamic = true;
  installed.userData.authoredDomain = 'fabric';
  installed.userData.surveyedCourses = courses.length;
  installed.userData.matchedCourses = 0;
  installed.userData.sourceMembers = 0;
  library.updateWorldMatrix(true, true);
  const nodes = new Map<string, THREE.Object3D>();
  library.traverse(node => { if (node.name.startsWith('Course_')) nodes.set(node.name, node); });
  for (const { key, sources, material } of courses) {
    const replacement = nodes.get(key);
    if (!replacement) continue;
    let count = 0;
    replacement.traverse(part => {
      if (!(part instanceof THREE.Mesh)) return;
      const drawable = new THREE.Mesh(part.geometry, material);
      drawable.name = sources[0].name || material.name;
      drawable.userData.blenderMesh = true;
      drawable.castShadow = sources[0].castShadow;
      drawable.receiveShadow = sources[0].receiveShadow;
      drawable.matrixAutoUpdate = false;
      drawable.matrix.copy(part.matrixWorld);
      installed.add(drawable); count++;
    });
    if (count) {
      installed.userData.matchedCourses++;
      installed.userData.sourceMembers += sources.length;
      sources.forEach(piece => piece.removeFromParent());
    }
  }
  root.add(installed);
}
