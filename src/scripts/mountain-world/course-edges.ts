import * as THREE from 'three';

/**
 * Each board/flag in the surveyed floors is a separate indexed fan with
 * a bevel. Recover its extents after batching, in metres. The four signed
 * distances interpolate linearly inside each triangle. UVs remain untouched.
 */
export function markCourseEdges(mesh: THREE.Mesh) {
  const g = mesh.geometry;
  if (g.hasAttribute('courseEdge')) return;
  const attr = g.getAttribute('position'),
    n = attr.count;
  const edges = new Float32Array(n * 4).fill(1);
  g.setAttribute('courseEdge', new THREE.BufferAttribute(edges, 4));
  const triangles = g.index;
  if (!triangles) return;
  const first = Uint32Array.from({ length: n }, (_, i) => i);
  function root(i: number) {
    while (i !== first[i]) {
      first[i] = first[first[i]];
      i = first[i];
    }
    return i;
  }
  for (let k = 0; k < triangles.count; k += 3) {
    const a = root(triangles.getX(k));
    first[root(triangles.getX(k + 1))] = a;
    first[root(triangles.getX(k + 2))] = a;
  }
  mesh.updateWorldMatrix(true, false);
  const x = new Float32Array(n),
    z = new Float32Array(n);
  const bounds = new Map<number, THREE.Box2>();
  const point = new THREE.Vector3(),
    q = new THREE.Vector2();
  for (let i = 0; i < n; i++) {
    const id = root(i);
    let box = bounds.get(id);
    if (!box) bounds.set(id, (box = new THREE.Box2()));
    point.fromBufferAttribute(attr, i).applyMatrix4(mesh.matrixWorld);
    x[i] = point.x;
    z[i] = point.z;
    box.expandByPoint(q.set(point.x, point.z));
  }
  for (let i = 0; i < n; i++) {
    const { min, max } = bounds.get(first[i])!;
    // Leave isolated bevel faces and unusually broad replacement floors alone.
    if (max.x - min.x < 0.04 || max.y - min.y < 0.04 || max.x - min.x > 6.6 || max.y - min.y > 6.6) continue;
    edges[4 * i] = x[i] - min.x;
    edges[4 * i + 1] = max.x - x[i];
    edges[4 * i + 2] = z[i] - min.y;
    edges[4 * i + 3] = max.y - z[i];
  }
}
