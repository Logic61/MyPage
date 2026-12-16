import type { Collider, Overhead, WalkArea } from './types';

export interface Point { x: number; z: number; }
export interface Vault { landing: Point; sillTop: number; }

/** Small static floor navigation. The rendered world remains fully three-dimensional. */
export function createNavigation(areas: WalkArea[], obstacles: Collider[], radius = 0.32, outline: number[][] = [], overheads: Overhead[] = []) {
  const windows = obstacles.filter(sill => sill.window);
  // Bin the immutable plan once. A step near the desk should not test the
  // post bases on both distant cliffs. These are broad-phase lookups only.
  const tile=(n:number)=>Math.floor(n/2.25);
  function index<T extends WalkArea>(items:T[],padded:number) {
    const map=new Map<number,T[]>();
    for(const item of items){
      const lastX=tile(item.x+item.halfX+padded),lastZ=tile(item.z+item.halfZ+padded);
      for(let i=tile(item.x-item.halfX-padded);i<=lastX;i++) for(let j=tile(item.z-item.halfZ-padded);j<=lastZ;j++){
        const key=i+4096*j, bucket=map.get(key);
        if(bucket)bucket.push(item);else map.set(key,[item]);
      }
    }
    const empty:T[]=[];
    return (x:number,z:number)=>map.get(tile(x)+4096*tile(z))??empty;
  }
  const localAreas=index(areas,0),localSolids=index(obstacles,radius),localBeams=index(overheads,.16);
  const rim=Float64Array.from(outline.flat());
  const probes=Array.from({length:8},(_,a)=>[Math.cos(a*Math.PI/4)*radius,Math.sin(a*Math.PI/4)*radius]);
  function inside(x: number, z: number) {
    for (const a of localAreas(x,z)){
      const dx = Math.abs(x - a.x), dz = Math.abs(z - a.z);
      if (dx > a.halfX || dz > a.halfZ) continue;
      if (a.shape !== 'ellipse' || (dx / a.halfX) ** 2 + (dz / a.halfZ) ** 2 <= 1) return true;
    }
    let enclosed = false;
    for (let i=0, j=rim.length-2; i<rim.length; j=i,i+=2) {
      const ax=rim[i],az=rim[i+1],bx=rim[j],bz=rim[j+1];
      if ((az>z) !== (bz>z) && x < ax+(z-az)*(bx-ax)/(bz-az)) enclosed = !enclosed;
    }
    return enclosed;
  }
  function canWalk(x: number, z: number) {
    if (!Number.isFinite(x + z) || !inside(x, z)) return false;
    if (!clearOfSolids(x,z)) return false;
    for (const p of probes) if (!inside(x + p[0], z + p[1])) return false;
    return true;
  }
  function clearOfSolids(x: number,z: number) {
    for(const o of localSolids(x,z)){
      const dx = Math.max(Math.abs(x - o.x) - o.halfX, 0);
      const dz = Math.max(Math.abs(z - o.z) - o.halfZ, 0);
      if(dx * dx + dz * dz < radius * radius)return false;
    }
    return true;
  }
  /** Test a straight, body-width crossing through the open centre of the visible joinery. */
  function findVault(start: Point, yaw: number): Vault | null {
    for (const sill of windows) {
      const opening = sill.window!, along = opening.axis;
      if (start[along] < opening.from + radius || start[along] > opening.to - radius) continue;
      const normal = along === 'x' ? 'z' : 'x';
      const half = normal === 'x' ? 'halfX' : 'halfZ';
      const side = Math.sign(start[normal] - sill[normal]);
      const facing = normal === 'x' ? -Math.sin(yaw) : -Math.cos(yaw);
      if (side * facing > -.60) continue;
      let low = sill[normal] - sill[half], high = sill[normal] + sill[half];
      if (opening.seat) {
        low = Math.min(low, opening.seat[normal] - opening.seat[half]);
        high = Math.max(high, opening.seat[normal] + opening.seat[half]);
      }
      const gap = side > 0 ? start[normal] - high : low - start[normal];
      if (gap < radius - .001 || gap > radius + .55) continue;
      const end = side > 0 ? low - radius - .19 : high + radius + .19;
      const target = { x: start.x, z: start.z };
      target[normal] = end;
      if (!canWalk(target.x, target.z)) continue;
      const near = Math.min(start[normal], end), far = Math.max(start[normal], end);
      const blocked = obstacles.some(o => {
        if (o === sill || o === opening.seat) return false;
        const across = Math.max(0, Math.abs(start[along] - o[along]) - o[along === 'x' ? 'halfX' : 'halfZ']);
        const forward = Math.max(0, near - (o[normal] + o[half]), o[normal] - o[half] - far);
        return across * across + forward * forward < radius * radius;
      });
      if (!blocked) return { landing: target, sillTop: opening.sillTop };
    }
    return null;
  }
  function ceilingAt(x: number, z: number) {
    let ceiling = Infinity;
    for (const beam of localBeams(x,z)) {
      if (Math.abs(x - beam.x) < beam.halfX + .16 && Math.abs(z - beam.z) < beam.halfZ + .16)
        ceiling = Math.min(ceiling, beam.bottom);
    }
    return ceiling;
  }
  function move(p: Point, dx: number, dz: number, allowDrop = false, crown = -Infinity): Point {
    const onPlan = allowDrop ? clearOfSolids : canWalk;
    const permitted = (x: number, z: number) => onPlan(x,z) && (crown === -Infinity || crown <= ceilingAt(x,z) + .0001);
    const count = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.12));
    let x = p.x, z = p.z;
    for (let i = 0; i < count; i++) {
      const sx = dx / count, sz = dz / count;
      if (permitted(x + sx, z + sz)) { x += sx; z += sz; }
      else {
        if (permitted(x + sx, z)) x += sx;
        if (permitted(x, z + sz)) z += sz;
      }
    }
    return { x, z };
  }
  const step = 0.45;
  const minX = Math.floor(Math.min(...areas.map(a => a.x - a.halfX), ...outline.map(p=>p[0])) / step) * step;
  const minZ = Math.floor(Math.min(...areas.map(a => a.z - a.halfZ), ...outline.map(p=>p[1])) / step) * step;
  const width = Math.ceil((Math.max(...areas.map(a => a.x + a.halfX), ...outline.map(p=>p[0])) - minX) / step) + 1;
  const height = Math.ceil((Math.max(...areas.map(a => a.z + a.halfZ), ...outline.map(p=>p[1])) - minZ) / step) + 1;
  const allowed = new Uint8Array(width * height);
  // Cache the body-width clearance of a grid edge in both directions. Each
  // route still evaluates its own ground preference, including at the pond.
  const edges = new Int8Array(allowed.length*9);
  const point = (id: number): Point => ({ x: minX + (id % width) * step, z: minZ + Math.floor(id / width) * step });
  for (let id = 0; id < allowed.length; id++) { const p = point(id); allowed[id] = +canWalk(p.x, p.z); }
  function nearest(p: Point, maxDistance = 2): Point | null {
    if (canWalk(p.x, p.z)) return { x: p.x, z: p.z };
    let best: Point | null = null, distance = maxDistance * maxDistance;
    for (let id = 0; id < allowed.length; id++) {
      if (!allowed[id]) continue;
      const q = point(id), d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2;
      if (d < distance) { distance = d; best = q; }
    }
    return best;
  }
  function nearestId(p: Point, visible: (a: Point, b: Point) => boolean) {
    // Check the closest grid neighbours first. A scan from the north-west
    // corner used to trace thousands of long, blocked rays before finding
    // any visible point when setting out from the landing.
    const column = Math.round((p.x - minX) / step), row = Math.round((p.z - minZ) / step);
    let best = -1, distance = Infinity;
    for (let ring = 0; ring <= Math.max(width, height); ring++) {
      for (let dz=-ring; dz<=ring; dz++) for (let dx=-ring; dx<=ring; dx++) {
        if (Math.max(Math.abs(dx),Math.abs(dz)) !== ring) continue;
        const x=column+dx, z=row+dz;
        if (x<0 || x>=width || z<0 || z>=height) continue;
        const id=z*width+x;
        if (!allowed[id]) continue;
        const q = point(id), d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2;
        if ((d < distance || (d === distance && id < best)) && visible(p,q)) { best=id; distance=d; }
      }
      if (distance < ((ring + .5) * step) ** 2) break;
    }
    return best;
  }
  function clearLine(a: Point, b: Point, allowedAt = canWalk) {
    const count = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.14));
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      if (!allowedAt(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) return false;
    }
    return true;
  }
  function findPath(start: Point, destination: Point, preferGround?: (x: number, z: number) => boolean): Point[] {
    const end = nearest(destination);
    if (!end) return [];
    // A guide starting and ending on the paving keeps to it. A wading visitor can still get home.
    const dry = preferGround && preferGround(start.x,start.z) && preferGround(end.x,end.z);
    const onPath = dry ? (x: number, z: number) => preferGround(x,z) && canWalk(x,z) : canWalk;
    const visible = (a: Point, b: Point) => clearLine(a,b,onPath);
    if (visible(start, end)) return [end];
    const first = nearestId(start,visible), last = nearestId(end,visible);
    if (first < 0 || last < 0) return dry ? findPath(start,end) : [];
    const previous = new Int32Array(allowed.length).fill(-1);
    const cost = new Float32Array(allowed.length).fill(Infinity);
    const closed = new Uint8Array(allowed.length);
    const open = new Set<number>([first]);
    cost[first] = 0;
    const goal = point(last);
    const distance=new Float64Array(allowed.length);
    const heuristic = (id: number) => {
      if(distance[id])return distance[id];
      const p = point(id);return distance[id]=Math.hypot(p.x - goal.x, p.z - goal.z) / step;
    };
    let reached = false;
    while (open.size) {
      let current = -1, lowest = Infinity;
      for (const id of open) { const f = cost[id] + heuristic(id); if (f < lowest) { lowest = f; current = id; } }
      if (current === last) { reached = true; break; }
      open.delete(current); closed[current] = 1;
      const x = current % width, z = Math.floor(current / width);
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if ((!dx && !dz) || x + dx < 0 || x + dx >= width || z + dz < 0 || z + dz >= height) continue;
        const id = current + dx + dz * width;
        if (!allowed[id] || closed[id]) continue;
        const next = cost[current] + (dx&&dz?Math.SQRT2:1);
        if(next>=cost[id])continue;
        const from=point(current),to=point(id),dir=dx+3*dz;
        const slot=current*9+4+dir;
        if(!edges[slot])edges[slot]=edges[id*9+4-dir]=clearLine(from,to)?1:-1;
        if(edges[slot]<0||(dry&&!clearLine(from,to,preferGround)))continue;
        previous[id] = current; cost[id] = next; open.add(id);
      }
    }
    if (!reached) return dry ? findPath(start,end) : [];
    const path: Point[] = [end];
    let current = last;
    while (current !== first && current >= 0) { path.push(point(current)); current = previous[current]; }
    path.push(point(first)); path.reverse();
    const smooth: Point[] = [];
    let anchor = start, index = 0;
    while (index < path.length) {
      let furthest = index;
      while (furthest + 1 < path.length && visible(anchor, path[furthest + 1])) furthest++;
      smooth.push(path[furthest]); anchor = path[furthest]; index = furthest + 1;
    }
    return smooth;
  }
  return { hasFloor: inside, canWalk, move, nearest, findPath, clearLine, findVault, ceilingAt };
}
