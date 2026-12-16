import type {Plumage} from './crow';

// Keeping the approach in world space ensures that a visitor watching from
// the bridge sees the same arc as a visitor who remains on the cushion.
// Time in seconds, then x / eye-independent thorax height / z, in metres.
type Key=[number,number,number,number];
const inbound:Key[]=[
  [0,33,10,-30],[1.60,29,7.68,-13],[2.80,24.06,6.08,-1.1],
  [3.66,22.33,5.46,6.11],[4.18,20.12,4.39,9.65],
  [4.76,17.86,3.24,10.75],[5.16,16.47,2.71,10.01],
  [5.64,15.85,2.27,8.94],[6.05,14.94,1.908,8.50],
  [6.38,14.082,1.841,8.835],[6.61,13.69,1.817,9.13],
  [6.81,13.53,1.658,9.237],
];
const outbound:Key[]=[
  [0,13.53,1.58,9.237],[.19,13.392,1.879,8.912],[.42,13.506,2.36,8.465],
  [.87,14.883,2.941,7.6],[1.6,18.955,3.463,7.35],
  [2.48,24.43,4.786,9.97],[3.42,31.19,5.718,14.65],
  [4.98,43.18,6.04,25.78],[7.36,54,5.57,51.15],
];
export const arrivalTime=inbound[inbound.length-1][0];
export const departureTime=outbound[outbound.length-1][0];
const clamp=(t:number)=>t<0?0:t>1?1:t;
export const ease=(t:number)=>{const x=clamp(t);return x*x*(3-2*x)};
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;

export function flight(t:number,depart=false){
  const keys=depart?outbound:inbound;
  let index=0;
  while(index<keys.length-2&&keys[index+1][0]<t)index++;
  const a=keys[Math.max(0,index-1)],b=keys[index],c=keys[index+1],d=keys[Math.min(index+2,keys.length-1)];
  const dt=c[0]-b[0],u=clamp((t-b[0])/dt);
  function axis(k:number){
    const m=dt*(c[k]-a[k])/(c[0]-a[0]),n=dt*(d[k]-b[k])/(d[0]-b[0]);
    const h=3*(c[k]-b[k])-2*m-n,q=m+n+2*(b[k]-c[k]);
    return [b[k]+u*(m+u*(h+u*q)),(m+u*(2*h+3*q*u))/dt];
  }
  const [x,dx]=axis(1),[y,dy]=axis(2),[z,dz]=axis(3);
  const speed=Math.hypot(dx,dz);
  const yaw=Math.atan2(-dx,-dz);
  return {x,y,z,yaw,speed,rise:Math.atan2(dy,speed)};
}

export function folded():Plumage{
  return {pitch:.415,roll:0,open:0,flap:0,bend:0,glance:.63,nod:-.12,call:0,brake:0,reach:1};
}

/** Three increasingly shallow braking strokes. The feet drop before the
 * final upstroke. The wrist lags the elbow, especially on the recovery. */
export function flying(t:number,out:boolean,pose:Plumage) {
  const beat=2*Math.PI*(out?4.35*t-.194*t*t:3.08*t+.073*t*t);
  const moving=flight(t,out),remaining=arrivalTime-t;
  const brake=out?1-ease(t/.65):ease((1-remaining)/.86);
  const power=out?1-.68*ease((t-1.7)/1.75):
    (.9-.76*ease((t-1.67)/.85)+.65*ease((t-3.1)/.62));
  const turn=out?.43*Math.sin(Math.PI*clamp(t/1.42)):
    -.55*ease((t-3.47)/.98)+1.06*ease((t-5.08)/.65)-.51*ease((t-5.84)/.62);
  const stop=out?1-ease(t/.45):ease((.42-remaining)/.39);
  pose.roll=turn;
  pose.open=1;
  pose.flap=mix(power*.766*Math.sin(beat)+.04,out?.88:.69,stop);
  pose.bend=mix(-.27*Math.cos(beat)*power-.13,-.22,stop);
  pose.brake=brake;
  pose.glance=-.16*turn;
  pose.pitch=.036+.45*moving.rise*(1-brake)+.507*brake;
  pose.nod=.2*moving.rise-.08;
  pose.reach=out?1-ease(t/.31):ease((.49-remaining)/.31);
  pose.call=0;
  return moving;
}

// A lightly damped branch does not follow the bird back into the air.
export function spring(t:number){
  return t<=0?0:1-Math.exp(-4.68*t)*(Math.cos(16*t)+.2925*Math.sin(16*t));
}
export function listen(t:number,s:Plumage) {
  const close=ease(t/.44);
  const turn=(a:number,b:number)=>ease((t-a)/.25)-ease((t-b)/.24);
  const nod=turn(3.05,3.72)+turn(17.1,17.89);
  s.glance=.47-.35*turn(1.63,3.78)+.52*turn(6.21,9.04)-.64*turn(9.86,13.37)
    +.32*turn(15.7,17.62)-.21*turn(21.22,24.46)+.044*Math.sin(t*1.68);
  s.nod=-.106-.48*nod+.231*turn(6.66,8.24)+.021*Math.sin(t*2.84);
  s.pitch=.426+.092*(1-close)-.121*nod+.013*Math.sin(t*2.63);
  s.roll=0;s.open=1-close;s.flap=.69-.91*ease(t/.26);s.bend=-.22*(1-close);
  s.brake=1-close;s.reach=1;s.call=0;
}
