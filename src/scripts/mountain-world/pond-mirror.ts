import * as THREE from 'three';
import { COURTYARD_POOL as pool, POOL_WATER_Y } from './water-court';

/**
 * An off-axis frustum through the four edges of the pond. A reflected eye
 * looking straight up gives us a texture indexed by world XZ, independent of
 * where the player is looking. The near plane clips the submerged masonry.
 */
export function placeMirror(camera: THREE.PerspectiveCamera, eye: THREE.Vector3) {
  const near = eye.y - POOL_WATER_Y;
  if (near <= 0.035) return false;
  camera.position.set(eye.x, POOL_WATER_Y - near, eye.z);
  camera.rotation.set(Math.PI / 2, 0, 0);
  camera.updateMatrixWorld();
  camera.projectionMatrix.makePerspective(
    pool.x0 - eye.x,
    pool.x1 - eye.x,
    pool.z1 - eye.z,
    pool.z0 - eye.z,
    near,
    230,
  );
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  return true;
}

export function createPondMirror(scene: THREE.Scene, eye: THREE.PerspectiveCamera) {
  const water = scene.getObjectByName('Open reflecting pool');
  if (!(water instanceof THREE.Mesh)) return;
  const mirror = water.material.userData.reflection;
  if (!mirror) return;
  const virtual = new THREE.PerspectiveCamera();
  const screen = new THREE.Frustum(),
    matrix = new THREE.Matrix4();
  const bounds = new THREE.Box3(new THREE.Vector3(pool.x0, 0.22, pool.z0), new THREE.Vector3(pool.x1, 0.35, pool.z1));
  const previous = new THREE.Vector3(Infinity, 0, 0);
  let target: THREE.WebGLRenderTarget | undefined;
  let age = Infinity;
  return {
    update(renderer: THREE.WebGLRenderer, delta: number, detailed: boolean) {
      age += delta;
      mirror.enabled.value = 0;
      const distance = bounds.distanceToPoint(eye.position);
      if (!detailed || distance > 12) return;
      screen.setFromProjectionMatrix(matrix.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse));
      if (!screen.intersectsBox(bounds)) return;
      mirror.enabled.value = 1 - THREE.MathUtils.smoothstep(distance, 9, 12);
      // Re-use the projection during a pan. Refresh slowly for moving foliage.
      if (target && age < 0.45 && previous.distanceTo(eye.position) < 0.024 + distance * 0.006) return;
      if (!placeMirror(virtual, eye.position)) {
        mirror.enabled.value = 0;
        return;
      }
      target ??= new THREE.WebGLRenderTarget(512, 480, { type: THREE.HalfFloatType });
      const last = renderer.getRenderTarget(),
        visible = water.visible;
      try {
        water.visible = false;
        renderer.setRenderTarget(target);
        renderer.clear();
        renderer.render(scene, virtual);
        mirror.map.value = target.texture;
        previous.copy(eye.position);
        age = 0;
      } finally {
        renderer.setRenderTarget(last);
        water.visible = visible;
      }
    },
    dispose() {
      target?.dispose();
      mirror.map.value = null;
      mirror.enabled.value = 0;
    },
  };
}
