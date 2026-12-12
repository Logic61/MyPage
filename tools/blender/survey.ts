import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createEnvironment } from '../../src/scripts/mountain-world/environment';
import { prepareCourtyardModels } from '../../src/scripts/mountain-world/blender-assets';
import { requestModelFiles } from '../../src/scripts/mountain-world/model-downloads';
import type { FabricCourse } from '../../src/scripts/mountain-world/site-fabric';

function bake(course: FabricCourse) {
  const copies = course.sources.map(source => {
    const geo = source.geometry.index ? source.geometry.toNonIndexed() : source.geometry.clone();
    geo.applyMatrix4(source.matrixWorld);
    if (source.matrixWorld.determinant() < 0) {
      for (const attr of Object.values(geo.attributes) as THREE.BufferAttribute[]) {
        const data = attr.array, stride = attr.itemSize;
        for (let vertex = 0; vertex < attr.count; vertex += 3)
          for (let k = 0; k < stride; k++) {
            const a = (vertex+1)*stride+k, b = (vertex+2)*stride+k;
            [data[a], data[b]] = [data[b], data[a]];
          }
      }
    }
    return geo;
  });
  const merged = mergeGeometries(copies);
  copies.forEach(g => g.dispose());
  if (!merged) throw new Error('Cannot join site members of ' + course.key);
  const original = course.material as THREE.MeshStandardMaterial;
  const clay = new THREE.MeshStandardMaterial({ color: original.color ?? '#bcb3a5', vertexColors: Boolean(merged.attributes.color),
    roughness: original.roughness ?? .8, metalness: original.metalness ?? 0 });
  clay.name = original.name || course.sources[0].name || 'Undecorated surface';
  const result = new THREE.Mesh(merged, clay);
  result.name = course.key;
  result.userData.members = [...new Set(course.sources.map(part => part.name).filter(Boolean))].slice(0,18).join(', ');
  result.userData.memberCount = course.sources.length;
  return result;
}

export async function capture() {
  const requests = requestModelFiles('');
  const models = prepareCourtyardModels(requests);
  await models.ready;
  const parts = models.parts;
  for (const name of ['hall', 'go', 'architecture', 'garden', 'interiors', 'lotus'] as const)
    if (!parts[name]) throw new Error('Build the primary Blender model first: ' + name);
  const output = new THREE.Scene();
  const environment = createEnvironment(new THREE.Scene(), undefined, false, {...parts, fabric:undefined}, courses => {
    for (const course of courses) output.add(bake(course));
  });
  try {
    const glb = await new GLTFExporter().parseAsync(output, {binary:true}) as ArrayBuffer;
    const response = await fetch('/survey-result', {method:'POST', body:glb});
    if (!response.ok) throw new Error('Writing survey failed');
    return {courses:output.children.length, bytes:glb.byteLength};
  } finally {
    environment.dispose(); models.dispose();
  }
}
