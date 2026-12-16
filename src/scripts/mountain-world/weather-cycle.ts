import { CHESS_PAVILION as chess, GALLERY, LANTERN_HOUSE as east, LANTERN_FLOOR,
  NORTH_HALL_SETBACK, RIDGE, RIDGE_FLOOR, TEA_PAVILION as tea, WING } from './hall-terrace';

export type Sky = 'clear'|'rain'|'mist'|'snow';
export type Forecast = Sky|'auto';
export interface Air { overcast:number; fog:number; rain:number; snow:number }
export const skies:Record<Sky,Air>={
  clear: { overcast:0, fog:0, rain:0, snow:0 },
  rain:  { overcast:.86, fog:.015, rain:1, snow:0 },
  mist:  { overcast:.60, fog:.033, rain:0, snow:0 },
  snow:  { overcast:.75, fog:.022, rain:0, snow:1 },
};

export function forecast(value:string | undefined):Forecast {
  return value==='rain'||value==='mist'||value==='snow'||value==='clear'?value:'auto';
}

/** A fictional seasonal almanac. No location, tracking, network or random per reload. */
export function seasonAt(date: Date): Sky {
  const month=date.getMonth()+1;
  // Seeds and A Song of Snow share this date, four years apart.
  if(month===12&&date.getDate()===14)return 'snow';
  let stamp=(date.getFullYear()*13+month)*32+date.getDate();
  stamp=Math.imul(stamp^(stamp>>>16),0x7feb352d);
  stamp=Math.imul(stamp^(stamp>>>15),0x846ca68b);
  const roll=((stamp^(stamp>>>16))>>>0)/4294967296;
  if (roll<.58) return 'clear';
  if (roll<.76) return 'mist';
  if (month===12||month<=2) return roll>.81?'snow':'clear';
  if (month===3||month===11) return roll>.97?'snow':'rain';
  return month>=8 && month<=10 && roll<.88?'clear':'rain';
}

// x, z, eaves from the carpentry plans. Used for sound attenuation and dripping
// edges only. The weather shader measures the *built* roof, beam and leaf heights.
export const eaves:ReadonlyArray<readonly [number,number,number,number,number]>= [
  [0,-7.96-NORTH_HALL_SETBACK,8.02,4.02,5.69],
  [0,13.22,2.99,1.21,4.1],
  [tea.x,tea.z,tea.eaveHalfX,tea.eaveHalfZ,3.237],
  [RIDGE.x,RIDGE.z,3.47,3.26,RIDGE_FLOOR+3.335],
  [east.x,east.z,6.5,4.62,LANTERN_FLOOR+3.406],
  ...[-1,1].flatMap(side=>[
    [side*((WING.inner+WING.outer)/2+.1),-2.46,2.12,3.87,3.33] as const,
    [side*(GALLERY.innerPost+GALLERY.outerPost)/2,(GALLERY.north+GALLERY.south)/2,
      (GALLERY.outerPost-GALLERY.innerPost)/2+.31,(GALLERY.south-GALLERY.north)/2,3.23] as const,
  ]),
];

export function shelterAt(x:number,y:number,z:number) {
  const dx=Math.abs(x-chess.x), dz=Math.abs(z-chess.z);
  let margin=y>3.5?-2:chess.eaves*Math.sqrt(3)/2-Math.max(dx,.5*dx+Math.sqrt(3)/2*dz);
  for(let i=0;i<eaves.length;i++){
    const roof=eaves[i];
    if(y<roof[4]+.26) margin=Math.max(margin,Math.min(roof[2]-Math.abs(x-roof[0]),roof[3]-Math.abs(z-roof[1])));
  }
  const t=Math.min(1,Math.max(0,(margin+.46)/1.25));
  return t*t*(3-2*t);
}
