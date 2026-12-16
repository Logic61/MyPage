import * as THREE from 'three';
import { CHESS_PAVILION } from './hall-terrace';
import { batch, joinery, panelTexture } from './joinery';
import { letters, readTrays, tileChange } from './sliding-tiles';
import type { Furnishings, WorldUI } from './types';

const V=THREE.Vector3;
const table=CHESS_PAVILION;
const width=.204;
const rim=62/1024*width;
const step=(width-2*rim)/3;
// The 204 mm box fits between the board at 453 mm and the start
// of the bevel at 671 mm in both versions of the stone slab.
export const traySite={
  x:table.boardX+.563,z:table.boardZ-.047,base:.3+table.rise+.5865,
  width, step, approach:{x:table.boardX+1.36,z:table.boardZ-.51}
} as const;

export function putTray(furniture:Furnishings,root:HTMLElement,ui:WorldUI,base:string,
  signal:AbortSignal,slideSound:()=>void){
  const body=new THREE.Group();
  body.name='Eight letters in the Go pavilion';
  body.position.set(traySite.x,traySite.base,traySite.z);
  body.rotation.y=Math.PI/2;
  const casework=new THREE.Group();
  body.add(casework);
  const {block,dowel,put}=joinery(casework);

  // Until the visitor comes near, the box costs no downloads. If a plate
  // fails, the engraved alphabet is still legible at the side of the board.
  const night=panelTexture(512,512,c=>{
    c.fillStyle='#794320';c.fillRect(0,0,512,512);
    c.fillStyle='#1d3638';c.fillRect(31,31,450,450);
  });
  const day=panelTexture(450,450,c=>{
    c.fillStyle='#dfb575';c.fillRect(0,0,450,450);
    c.textAlign='center';c.textBaseline='middle';c.font='italic 92px Georgia,serif';
    [...letters].forEach((ch,i)=>{
      c.fillStyle=i<6?'#30271f':'#8c382a';
      c.fillText(ch,150*(i%3)+75,Math.floor(i/3)*150+73);
    });
  });
  let developed=false;
  function expose(texture:THREE.CanvasTexture,name:string){
    const image=new Image();
    image.decoding='async';
    image.onload=()=>{
      if(signal.aborted||disposed)return;
      const paper=texture.image as HTMLCanvasElement;
      paper.getContext('2d')?.drawImage(image,0,0,paper.width,paper.height);
      texture.needsUpdate=true;
    };
    image.src=base+'/world/sliding/'+name+'-small.webp';
  }
  const finish=(color:number,metalness=0)=>new THREE.MeshStandardMaterial({color,metalness,roughness:.55});
  const ink=(map:THREE.CanvasTexture)=>new THREE.MeshStandardMaterial({
    map,emissiveMap:map,emissive:0xffdead,emissiveIntensity:.29,roughness:.68,
  });
  const wood=finish(0x864224),brass=finish(0xd5aa63,.48),silk=finish(0xb73216),endGrain=finish(0xba793d);
  const bottom=ink(night),tops=ink(day);
  const half=width/2, inner=width-2*rim;
  const plate=(w:number,d:number)=>new THREE.PlaneGeometry(w,d).rotateX(-Math.PI/2);
  function print(x:number,y:number,z:number,w:number,d:number) {
    const plane=plate(w,d);
    const uv=plane.attributes.uv;
    for(let i=0;i<uv.count;i++){
      uv.setXY(i,.5+(x+(uv.getX(i)-.5)*w)/width,.5+(-z+(uv.getY(i)-.5)*d)/width);
    }
    put(bottom,plane,x,y,z);
  }
  block(wood,0,.005,0,width,.01,width,.0017);
  print(0,.0102,0,inner,inner);
  for(const k of [-1,1]){
    const edge=k*(half-rim/2);
    block(wood,0,.019,edge,width,.018,rim,.001);
    block(wood,edge,.019,0,rim,.018,inner,.001);
    print(0,.0282,edge,width,rim);
    print(edge,.0282,0,rim,inner);
    for(const j of [-1,1]){
      block(brass,k*(half-.008),.016,j*half,.016,.019,.0008);
      block(brass,k*half,.016,j*(half-.008),.0008,.019,.016);
    }
    // The silk loop is caught in the front joint and drapes over the stone.
    dowel(silk,new V(.009*k,.026,half),new V(.004*k,.005,half+.044),.0023);
    dowel(silk,new V(.004*k,.005,half+.044),new V(0,-.011,half+.05),.0023);
  }
  put(brass,new THREE.SphereGeometry(.0054,10,7),0,-.012,half+.05);
  put(silk,new THREE.CylinderGeometry(.002,.0055,.024,10),0,-.028,half+.05);
  batch(casework);

  // Baked contact in the narrow strip between the rim and the chamfer,
  // where an atlas-size shadow texel is wider than the whole lip.
  const occlusion=panelTexture(164,164,c=>{
    c.fillStyle='rgba(0,0,0,.108)';
    for(let i=0;i<10;i++)c.fillRect(i,i,164-2*i,164-2*i);
  });
  const shade=new THREE.MeshBasicMaterial({map:occlusion,transparent:true,depthWrite:false});
  const contact=new THREE.Mesh(plate(width+.014,width+.014),shade);
  contact.position.y=.00155;
  contact.name='Contact along the bottom rail';
  contact.userData.ignoreInteractionRay=true;
  body.add(contact);

  const slips=[...letters].map((ch,i)=>{
    const part=new THREE.Group();
    part.name='Letter '+ch;
    const make=joinery(part);
    make.block(endGrain,0,.02,0,step-.0016,.019,step-.0016,.0014);
    const face=plate(step-.0018,step-.0018),uv=face.attributes.uv;
    for(let j=0;j<uv.count;j++){
      uv.setXY(j,(i%3+.008+.984*uv.getX(j))/3,(2-Math.floor(i/3)+.008+.984*uv.getY(j))/3);
    }
    make.put(tops,face,0,.0296,0);
    body.add(part);
    return part;
  });
  function arrange(board:string){
    for(const [i,slip] of slips.entries()){
      const cell=board.indexOf(letters[i]);
      slip.position.set((cell%3-1)*step,0,(Math.floor(cell/3)-1)*step);
    }
    body.updateWorldMatrix(true,true);
  }
  let disposed=false;
  const initial=readTrays();
  arrange(root.querySelector<HTMLElement>('[data-tray-board]')?.dataset.position??initial.boards[initial.active]);
  root.addEventListener(tileChange,event=>{
    const {board,moved}=(event as CustomEvent<{board:string;moved:boolean}>).detail;
    arrange(board);
    if(moved)slideSound();
  },{signal});
  furniture.root.add(body);
  furniture.interactions.push({
    id:'tiles',kind:'print',label:'打开棋匣',labelEn:'Open the sliding puzzle',radius:2.18,
    position:new V(traySite.x,traySite.base+.028,traySite.z),
    approach:new V(traySite.approach.x,.3+table.rise,traySite.approach.z),
    meshes:[body],activate:()=>ui.openCabinet('study','tiles'),
  });
  return {
    update(eye:THREE.Vector3){
      const dx=eye.x-traySite.x,dz=eye.z-traySite.z;
      body.visible=dx*dx+dz*dz<196;
      if(body.visible&&!developed){
        developed=true;expose(night,'night');expose(day,'day');
      }
    },
    dispose(){
      disposed=true;body.removeFromParent();
      body.traverse(o=>{if(o instanceof THREE.Mesh)o.geometry.dispose();});
      for(const m of [wood,brass,silk,endGrain,bottom,tops])m.dispose();
      shade.dispose();occlusion.dispose();day.dispose();night.dispose();
    }
  };
}
