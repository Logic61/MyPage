import type { Point } from './navigation';

// The illustrated map compresses world z; the line plan is orthographic.
export function mapGroundAt(svg: SVGSVGElement, clientX: number, clientY: number): Point | null {
  const zScale = Number(svg.dataset.mapPlane);
  if (!Number.isFinite(zScale) || zScale <= 0 || !Number.isFinite(clientX + clientY)) return null;
  const matrix = svg.getScreenCTM();
  if (!matrix) return null;
  let pt: DOMPoint;
  try {
    const cursor = svg.createSVGPoint();
    cursor.x = clientX; cursor.y = clientY;
    pt = cursor.matrixTransform(matrix.inverse());
  } catch { return null; }
  const box = svg.viewBox.baseVal;
  // preserveAspectRatio can leave letterbox space in the SVG element.
  if (!Number.isFinite(pt.x + pt.y) || pt.x < box.x || pt.x > box.x + box.width ||
    pt.y < box.y || pt.y > box.y + box.height) return null;
  return { x: pt.x, z: pt.y / zScale };
}

export function teleportableGround(p: Point, floor: number,
  navigation: Pick<ReturnType<typeof import('./navigation').createNavigation>, 'canWalk' | 'hasFloor' | 'ceilingAt'>,
  wet: boolean, eyeHeight: number): boolean {
  return Number.isFinite(p.x + p.z + floor) && !wet &&
    navigation.hasFloor(p.x,p.z) && navigation.canWalk(p.x,p.z) &&
    navigation.ceilingAt(p.x,p.z) >= floor + eyeHeight + .07;
}
