import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import type { ModelName, requestModelFiles } from './model-downloads';

export type CourtyardModels = Partial<Record<ModelName, THREE.Group>>;

function release(model: THREE.Group) {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  model.removeFromParent();
  model.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    geometries.add(object.geometry);
    for (const material of (Array.isArray(object.material) ? object.material : [object.material])) {
      materials.add(material);
      for (const value of Object.values(material)) {
        if (value instanceof THREE.Texture) textures.add(value);
      }
    }
  });
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) material.dispose();
  for (const texture of textures) {
    texture.dispose();
    if (typeof ImageBitmap !== 'undefined' && texture.image instanceof ImageBitmap) texture.image.close();
  }
}

/** Freeze the set before constructing the court. Missing parts use their built-in geometry. */
export function prepareCourtyardModels({ folder, requests, controller }: ReturnType<typeof requestModelFiles>) {
  const parts: CourtyardModels = {};
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const ready = Promise.all(requests.map(async request => {
    const { name, data } = await request;
    if (!data || controller.signal.aborted) return;
    try {
      const { scene } = await loader.parseAsync(data, folder);
      if (controller.signal.aborted) { release(scene); return; }
      scene.userData.dynamic = true; // The imported mesh is already batched by material.
      scene.userData.authoredDomain = name;
      scene.traverse(object => {
        if (!(object instanceof THREE.Mesh)) return;
        object.castShadow = object.receiveShadow = true;
        object.userData.blenderMesh = true;
        object.userData.authoredDomain = name;
      });
      parts[name] = scene;
    } catch (error) {
      if (!controller.signal.aborted) console.warn('Courtyard model could not be read', name, error);
    }
  }));
  return {
    parts, ready,
    finishLoading() { controller.abort(); },
    dispose() {
      controller.abort();
      for (const key of Object.keys(parts) as (keyof CourtyardModels)[]) {
        release(parts[key]!);
        delete parts[key];
      }
    },
  };
}
