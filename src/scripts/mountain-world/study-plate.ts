import { standardPairs, correlated, sliceAt, rank, levels, members, comparable, type Pair, type Study } from './cabinet-maths';

const TAU=2*Math.PI,ink='#214543',oxide='#a94128',bronze='#a47738';
const lerp=(a:number,b:number,t:number)=>a+t*(b-a);
function path(ctx:CanvasRenderingContext2D,points:Pair[],colour:string,weight=1){
  ctx.beginPath();
  for(const [i,[x,y]] of points.entries()){
    if(i===0)ctx.moveTo(x,y);
    else ctx.lineTo(x,y);
  }
  ctx.lineWidth=weight;ctx.strokeStyle=colour;ctx.stroke();
}
function dot(ctx:CanvasRenderingContext2D,x:number,y:number,r:number,colour:string){
  ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fillStyle=colour;ctx.fill();
}

/** Draw at a fixed internal scale in both the reader and the in-world plate.
 * A vertical cut through the cloud carries the conditional density with it. */
export function gaussianPlate(ctx:CanvasRenderingContext2D,study:Study,points:Pair[],small=false){
  const {probe,rho}=study,{sigma,mean}=sliceAt(rho,probe);
  const centre=320,scale=80,L=42,R=598;
  const px=(x:number)=>centre+x*scale,py=(y:number)=>centre-y*scale;
  ctx.save();
  ctx.font='21px Georgia,serif';ctx.textAlign='center';ctx.textBaseline='middle';
  for(let i=-3;i<=3;i++){
    path(ctx,[[px(i),L],[px(i),R]],i?'#80683e31':'#80683e98',i?1:1.5);
    path(ctx,[[L,py(i)],[R,py(i)]],i?'#80683e31':'#80683e98',i?1:1.5);
    if(!small){
      ctx.fillStyle='#6a5e47';
      ctx.fillText(i.toString(),px(i),R+20);
      ctx.fillText(i.toString(),L-18,py(i));
    }
  }
  ctx.strokeStyle='#80683e7c';ctx.lineWidth=1.5;ctx.strokeRect(L,L,R-L,R-L);
  if(!small){ctx.fillStyle=ink;ctx.font='italic 26px Georgia,serif';ctx.fillText('x',R+21,centre);ctx.fillText('y',centre,L-24);}
  ctx.beginPath();ctx.rect(L,L,R-L,R-L);ctx.clip();
  const transform=(u:number,v:number):Pair=>[px(u),py(rho*u+sigma*v)];
  for(const r of [3,2,1]){
    const ring=Array.from({length:151},(_,i)=>transform(r*Math.cos(TAU*i/150),r*Math.sin(TAU*i/150)));
    path(ctx,ring,r===1?'#1e605bb3':'#3069618c',small?3.7:1.55);
    ctx.fillStyle=r===1?'#4b89762d':'#50897a14';ctx.fill();
  }
  for(const [x,y] of points)dot(ctx,px(x),py(y),small?3.44:2.69,small?'#153132b4':'#143c3b87');
  path(ctx,[[L,py(rho*((L-centre)/scale))],[R,py(rho*((R-centre)/scale))]],bronze,small?3.3:1.81);
  const x=px(probe),y=py(mean);
  if(sigma>.0001){
    // Height is normalised for preview. The area and horizontal position of
    // this drawn profile are not used to estimate a probability.
    const orientation=probe>1.92?-1:1;
    const curve=Array.from({length:141},(_,i):Pair=>{
      const v=lerp(-4.5,4.5,i/140);
      return [x+orientation*96*Math.exp(-v*v/2),py(mean+v*sigma)];
    });
    path(ctx,curve,oxide,small?3:2.21);ctx.fillStyle='#be4a2a2a';ctx.fill();
    for(const dir of [-1,1])path(ctx,[[x-9,py(mean+dir*sigma)],[x+9,py(mean+dir*sigma)]],oxide,3.2);
  }
  path(ctx,[[x,L],[x,R]],oxide,small?3.52:2.24);
  dot(ctx,x,y,10,'#ffefcd');dot(ctx,x,y,7,oxide);
  ctx.restore();
}

export function lattice(n:number){
  const rows=levels(n);
  const positions=new Map<number,Pair>();
  for(const [size,group] of rows.entries()){
    for(const [i,node] of group.entries()){
      positions.set(node,[320+(i-(group.length-1)/2)*(group.length>4?104:125),552-464*size/n]);
    }
  }
  return positions;
}
export function hassePlate(ctx:CanvasRenderingContext2D,study:Study,small=false){
  const {family,n}=study;
  const positions=lattice(n);
  ctx.save();
  for(const [a,start] of positions)for(const [b,end] of positions){
    if(rank(a)+1!==rank(b)||!comparable(a,b))continue;
    const picked=family.includes(a)||family.includes(b);
    path(ctx,[start,end],picked?'#987039bd':'#88653655',small?3.1:picked?2.1:1.3);
  }
  for(const [node,[x,y]] of positions){
    const picked=family.includes(node);
    const conflict=family.some(a=>comparable(a,node));
    ctx.strokeStyle=picked?ink:conflict?'#ad9678':bronze;
    ctx.lineWidth=small?3.5:2;
    dot(ctx,x,y,small?37:39,picked?ink:'#f1e9d4');
    ctx.stroke();
    ctx.textAlign='center';ctx.textBaseline='middle';
    const label=members(node,n).join('')||'∅';
    ctx.font=(label.length>3?27:32)+'px Georgia,serif';
    ctx.fillStyle=picked?'#ffebb7':conflict?'#786753':ink;
    ctx.fillText(label,x,y+1.2);
  }
  ctx.restore();
}

/** Leave a record on the slanted board after the reader has used an
 * experiment. Until then the original ink star chart remains untouched. */
export function drawPlate(ctx:CanvasRenderingContext2D,state:Study,en:boolean){
  const {width:w,height:h}=ctx.canvas;
  ctx.save();ctx.scale(w/768,h/552);
  ctx.fillStyle='#e5d3ae';ctx.fillRect(0,0,768,552);
  ctx.lineWidth=2;ctx.strokeStyle='#805e38';ctx.strokeRect(19,17,730,518);
  ctx.save();ctx.translate(7,3);ctx.scale(.85,.85);
  if(state.page==='normal')gaussianPlate(ctx,state,correlated(standardPairs(state.seed,440),state.rho),true);
  else hassePlate(ctx,state,true);
  ctx.restore();
  const normal=state.page==='normal';
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=ink;ctx.font='33px "Cloudrest Inscription",KaiTi,serif';
  ctx.fillText(normal?(en?'Normal pair':'联合正态'):(en?'Antichain':'反链'),629,152,186);
  ctx.font='italic 24px Georgia,serif';
  ctx.fillText(normal?'ρ = '+state.rho.toFixed(2):'n = '+state.n,629,252);
  ctx.fillText(normal?'x = '+state.probe.toFixed(2):'|A| = '+state.family.length,629,294);
  path(ctx,[[552,212],[709,212]],bronze,1.4);
  ctx.fillStyle=oxide;ctx.fillRect(604,377,52,52);
  ctx.fillStyle='#f2e6c5';ctx.font='32px "Cloudrest Inscription",KaiTi,serif';ctx.fillText(en?'A':'验',630,405);
  ctx.restore();
}
