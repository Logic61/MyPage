export const NORTH_HALL_SETBACK = 2.54;
export const NORTH_HALL_FRONT = -5.8 - NORTH_HALL_SETBACK;
// The deep porch has one axial flight in front and short side flights beside the window seats.
export const HALL_STEPS = { halfWidth: 6.48, stairHalf: 2.28, cheek: .20, rear: -10.19 - NORTH_HALL_SETBACK, front: -6.52, tread: .36, riser: .16, count: 4 } as const;
export const NORTH_HALL_RISE = HALL_STEPS.riser * HALL_STEPS.count;
export const SUN_DAIS = { x:26, z:5, steps:[{radius:3.06,top:.370},{radius:2.77,top:.431},{radius:2.43,top:.481}] } as const;
export const EAST_BRIDGE = { landing: 12.94, start: 13.5, end: 24, z: SUN_DAIS.z, width: 3.12 } as const;
// The gallery shoulders recede to the old timber landings before reaching either pavilion.
export const VERANDA_RIM = {
  inner:7.36, outer:15.02, rail:14.84, north:-8.10, shoulderZ:2.02, pavilionEdge:EAST_BRIDGE.landing,
  joinZ:EAST_BRIDGE.z-EAST_BRIDGE.width/2, south:8.29,
} as const;
// Top of the main crag, shared by the ground mesh, cliff face, walking outline and visitor map.
export const COURT_OUTLINE: [number,number][] = [
  [-15.14,-11.57],[-7.8,-14.2],[.2,-13.2],[8.7,-12.4],[15.73,-8.72],
  [16.50,-5.22],[16.80,-1.2],[16.66,1.70],[14.69,3.6],[14.1,8.3],[10.7,12],
  [5.5,14.4],[3.6,17.1],[-1.1,17.9],[-5.1,15.1],[-11.4,12],[-14.9,6.1],
  [-14.78,3.72],[-16.72,1.54],[-17.13,-.8],[-16.63,-6.52],
];
// Keep the two inhabited wings outside the view to the north hall's outer column feet.
export const WING = { offset:4, inner:7.20, outer:10.10, north:-5.8, south:.6 } as const;
// The solid south wall returns beside the cabinet. Its inner bay opens towards the pond walk.
export const LIBRARY_ENTRY = { west:-WING.outer, jamb:-WING.outer+.67, east:-WING.inner, front:WING.south, returnEnd:.05 } as const;
// Leave the west bridge on its original axis. A dogleg between the two pines
// leads off the south end of the landing, into the open east bay of the pavilion.
const spur = { x:-16.55, z:12.85, radius:4.02, halfWidth:1.03 } as const;
export const CHESS_PATH = [
  {x0:-11.24, x1:-9.48, z0:VERANDA_RIM.south, z1:spur.z-spur.halfWidth},
  {x0:spur.x+spur.radius-.62, x1:-9.48, z0:spur.z-spur.halfWidth, z1:spur.z+spur.halfWidth},
] as const;
export const CHESS_PAVILION = {
  ...spur, orientation:Math.PI/6, posts:2.20, eaves:2.71,
  paving:2.58, step:2.78, rise:.134, beamY:3.09, boardX:spur.x-.23, boardZ:spur.z+.11,
} as const;
// The long ridge follows the bench. The northern eave ends south of the full bridge approach.
export const TEA_PAVILION = {
  x:10.73, z:8.91, postHalfX:1.38, postHalfZ:1.49, eaveHalfX:1.86, eaveHalfZ:1.99,
  beamY:3.08, apron:{x0:8.85,x1:12.76,z0:6.76,z1:10.82},
  benchX:10.14, benchZ:8.86, benchYaw:-1.33,
} as const;

export function chessRiseAt(x:number,z:number) {
  const p=CHESS_PAVILION, dx=Math.abs(x-p.x), dz=Math.abs(z-p.z);
  const distance=Math.max(dx,.5*dx+Math.sqrt(3)/2*dz), apothem=Math.sqrt(3)/2;
  // The eye follows the two nosings through the length of a stride.
  const tread=(radius:number)=>Math.min(1,Math.max(0,(radius*apothem+.095-distance)/.19));
  return .060*tread(p.step)+(p.rise-.060)*tread(p.paving);
}

// Centers of the paired eave columns and their four transverse beams.
// The stone court meets the inner gallery at the front corner of each wing.
export const GALLERY = {
  wall:WING.outer, innerPost:WING.outer+.09, outerPost:WING.outer+3.28, outerFloor:WING.outer+3.54,
  north: -7.75, south: 1.65, bents: [-7.32, -4.55, -1.80, 1.24],
  door: { from: -5.62, to: -3.40, bottom: .30, top: 2.89 },
} as const;

export function hallRiseAt(x: number, z: number) {
  const { halfWidth, stairHalf, cheek, rear, front, tread, riser, count } = HALL_STEPS;
  const across = Math.abs(x);
  if (z < rear || (z > front && across > stairHalf + cheek)) return 0;
  const outward = across <= stairHalf + cheek ? z - front : across - halfWidth;
  // Interpolate through the tread centres. Beyond the toe, the wing doors stay level.
  return Math.max(0, Math.min(NORTH_HALL_RISE, (count - .5 - outward / tread) * riser));
}

// Two runs of the outer cliff stair. The sight line eases across each physical riser.
export const RIDGE = { x:-23, z:-7.9, half:3.72, bridgeZ:5.47, start:-12.94, halfWidth:.87,
  riser:.15, tread:.38, flights:[{ toe:3.80, count:5 }, { toe:.42, count:8 }] } as const;
export const RIDGE_FLOOR = .30 + RIDGE.riser * RIDGE.flights.reduce((sum, flight)=>sum+flight.count,0);

export function ridgeRiseAt(z:number) {
  let height=0;
  for(const {toe,count} of RIDGE.flights) {
    height += RIDGE.riser * Math.min(count,Math.max(0,(toe-z)/RIDGE.tread+.5));
  }
  return height;
}

// The new north stair begins on the rim of the east island, below the last
// concentric step. Its bottom landing and the gallery are a single threshold.
export const LANTERN_HOUSE = {
  x:26, z:-12.15, halfX:6.18, halfZ:4.35, landing:1.26, halfWidth:1.12,
  riser:.15, tread:.36, flights:[{ edge:0, count:6 },{ edge:-3.60, count:6 }],
} as const;
export const LANTERN_FLOOR = .30 - LANTERN_HOUSE.riser * LANTERN_HOUSE.flights.reduce((a,b) => a + b.count, 0);
export function galleryRiseAt(z:number) {
  const { flights, riser, tread } = LANTERN_HOUSE;
  return -flights.reduce((drop,{edge,count}) => drop + riser*Math.min(count, Math.max(0,(edge-z)/tread + .5)), 0);
}

export function walkRiseAt(x:number,z:number) {
  if (x > 18 && z < LANTERN_HOUSE.landing) return galleryRiseAt(z);
  if(x < -19 && z <= RIDGE.bridgeZ+RIDGE.halfWidth) return ridgeRiseAt(z);
  const distance=Math.hypot(x-SUN_DAIS.x,z-SUN_DAIS.z);
  if(distance>SUN_DAIS.steps[0].radius+.15) return Math.max(hallRiseAt(x,z),chessRiseAt(x,z));
  let previous=.3,rise=0;
  for(const {radius,top} of SUN_DAIS.steps) {
    const fraction=Math.min(1,Math.max(0,(radius+.15-distance)/.3));
    rise+=(top-previous)*fraction; previous=top;
  }
  return rise;
}
