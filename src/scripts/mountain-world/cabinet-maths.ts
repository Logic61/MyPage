export const NORMAL_ID='概统/多元正态分布从线性变换到联合密度再到实际计算';
export const COVARIANCE_ID='概统/多维随机变量从联合行为到协方差几何';
export const SPERNER_ID='离散/哈斯图超立方体与sperner定理';
export type Pair=readonly [number,number];
export function standardPairs(seed:number,count=800):Pair[] {
  let state=seed>>>0;
  const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)+.5)/4294967296;
  return Array.from({length:count},()=>{
    const r=Math.sqrt(-2*Math.log(random())),a=random()*2*Math.PI;
    return [r*Math.cos(a),r*Math.sin(a)] as const;
  });
}
export function sliceAt(rho:number,x:number){
  const variance=Math.max(0,1-rho*rho);
  return {mean:rho*x,variance,sigma:Math.sqrt(variance)};
}
export function correlated(points:Pair[],rho:number):Pair[]{
  const {sigma}=sliceAt(rho,0);
  return points.map(([x,v])=>[x,rho*x+sigma*v]);
}
export function correlation(points:Pair[]){
  let a=0,b=0,aa=0,bb=0,ab=0;
  for(const [u,v] of points){a+=u;b+=v;aa+=u*u;bb+=v*v;ab+=u*v;}
  const n=points.length;
  return (n*ab-a*b)/Math.sqrt((n*aa-a*a)*(n*bb-b*b));
}
export function rank(set:number) {
  let size=0;
  for(let bits=set;bits;bits&=bits-1)size++;
  return size;
}
export function levels(n:number){
  const rows=Array.from({length:n+1},():number[]=>[]);
  for(let mask=0;mask<(1<<n);mask++)rows[rank(mask)].push(mask);
  return rows;
}
export const comparable=(a:number,b:number)=>(a&b)===a||(a&b)===b;
export function exchange(family:number[],set:number) {
  if(family.includes(set))return family.filter(item=>item!==set);
  return [...family.filter(item=>!comparable(item,set)),set];
}
export function members(mask:number,n:number){
  return Array.from({length:n},(_,i)=>mask&(1<<i)?String(i+1):'').filter(Boolean);
}
export const plateKey='cloud-court:workshop-v1';
export type Experiment='normal'|'sperner';
export interface Study { page:Experiment;seed:number;rho:number;probe:number;n:number;family:number[] }
export function readStudy():Study {
  const settings:Study={page:'normal',rho:.7,probe:1.1,seed:1119,n:4,family:[3,5,9]};
  try{
    const memory=JSON.parse(localStorage.getItem(plateKey)||'null');
    if(memory?.page==='sperner')settings.page=memory.page;
    if(Number.isFinite(memory?.rho)&&Math.abs(memory.rho)<=1)settings.rho=memory.rho;
    if(Number.isFinite(memory?.probe)&&Math.abs(memory.probe)<=2.6)settings.probe=memory.probe;
    if(Number.isInteger(memory?.seed))settings.seed=memory.seed>>>0;
    if(memory?.n===3||memory?.n===4)settings.n=memory.n;
    if(Array.isArray(memory?.family))settings.family=memory.family.slice(0,16)
      .filter((x:number)=>Number.isInteger(x)&&x>=0&&x<(1<<settings.n)).reduce(exchange,[]);
  }catch{ /* no marks if this visitor prefers not to keep them */ }
  return settings;
}
